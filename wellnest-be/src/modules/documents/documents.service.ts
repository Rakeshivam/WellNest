import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
} from '@nestjs/common';
import { Queue } from 'bullmq';
import { and, desc, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { sha256Hex } from '../../common/security/crypto.util';
import { loadEnv } from '../../config/env';
import { DatabaseService } from '../../database/database.service';
import { documentAssets } from '../../database/schema';
import { AuditLedgerService } from '../audit-ledger/audit-ledger.service';
import { CareEpisodesService } from '../care-episodes/care-episodes.service';
import type { DocumentRegisterDto } from './documents.dto';
import { ObjectStorageService } from './object-storage.service';

export interface DocumentScanJobData {
  readonly documentId: string;
  readonly facilityId: string;
  readonly episodeId: string;
}

@Injectable()
export class DocumentsService implements OnModuleDestroy {
  private scanQueue: Queue | null = null;

  constructor(
    private readonly database: DatabaseService,
    private readonly careEpisodes: CareEpisodesService,
    private readonly audit: AuditLedgerService,
    private readonly objectStorage: ObjectStorageService,
  ) {}

  private getScanQueue(): Queue | null {
    if (this.scanQueue) return this.scanQueue;
    try {
      const env = loadEnv();
      this.scanQueue = new Queue('wellnest-document-scan', {
        connection: { url: env.REDIS_URL, maxRetriesPerRequest: 1, lazyConnect: true },
      });
      return this.scanQueue;
    } catch {
      return null;
    }
  }

  async listEpisodeDocuments(actor: AuthenticatedActor, episodeId: string) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId, 'VIEW_PLAN');
    const rows = await this.database.db
      .select()
      .from(documentAssets)
      .where(
        and(
          eq(documentAssets.facilityId, resolved.facility.id),
          eq(documentAssets.episodeId, episodeId),
        ),
      )
      .orderBy(desc(documentAssets.createdAt));

    return {
      documents: rows.map((d) => ({
        id: d.id,
        title: d.title,
        mimeType: d.mimeType,
        sha256Checksum: d.sha256Checksum,
        clamavStatus: d.clamavStatus,
        createdAt: d.createdAt.toISOString(),
      })),
    };
  }

  async getDocumentContent(
    actor: AuthenticatedActor,
    episodeId: string,
    docId: string,
    requestId: string,
  ) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId, 'VIEW_PLAN');
    const [doc] = await this.database.db
      .select()
      .from(documentAssets)
      .where(
        and(
          eq(documentAssets.id, docId),
          eq(documentAssets.episodeId, episodeId),
          eq(documentAssets.facilityId, resolved.facility.id),
        ),
      )
      .limit(1);

    if (!doc) {
      throw new NotFoundException('Discharge document not found.');
    }

    await this.audit.record({
      facilityId: resolved.facility.id,
      actorId: actor.id,
      actorRole: resolved.accessMode,
      resourceType: 'DOCUMENT_ASSET',
      resourceId: doc.id,
      action: 'VIEW_DOCUMENT',
      requestId,
    });

    return {
      id: doc.id,
      title: doc.title,
      mimeType: doc.mimeType,
      sha256Checksum: doc.sha256Checksum,
      clamavStatus: doc.clamavStatus,
      contentText: doc.contentText ?? '',
      createdAt: doc.createdAt.toISOString(),
    };
  }

  async downloadEpisodeDocument(
    actor: AuthenticatedActor,
    episodeId: string,
    docId: string,
    requestId: string,
  ): Promise<{ buffer: Buffer; mimeType: string; fileName: string }> {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId, 'VIEW_PLAN');
    const [doc] = await this.database.db
      .select()
      .from(documentAssets)
      .where(
        and(
          eq(documentAssets.id, docId),
          eq(documentAssets.episodeId, episodeId),
          eq(documentAssets.facilityId, resolved.facility.id),
        ),
      )
      .limit(1);

    if (!doc) {
      throw new NotFoundException('Discharge document not found.');
    }
    if (doc.clamavStatus === 'QUARANTINED') {
      throw new ForbiddenException('This document failed security scan checks and was quarantined.');
    }
    if (doc.clamavStatus !== 'CLEAN') {
      throw new BadRequestException('Document security scan is still in progress.');
    }

    let buffer: Buffer;
    try {
      buffer = await this.objectStorage.getObject(doc.s3Key);
    } catch {
      if (doc.contentText) {
        buffer = Buffer.from(doc.contentText, 'utf8');
      } else {
        throw new NotFoundException('Stored document bytes were not found.');
      }
    }

    await this.audit.record({
      facilityId: resolved.facility.id,
      actorId: actor.id,
      actorRole: resolved.accessMode,
      resourceType: 'DOCUMENT_ASSET',
      resourceId: doc.id,
      action: 'DOWNLOAD_DISCHARGE_DOCUMENT',
      requestId,
    });

    const slugTitle = doc.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'discharge-document';
    const ext = doc.mimeType === 'application/pdf' ? 'pdf' : 'txt';

    return {
      buffer,
      mimeType: doc.mimeType,
      fileName: `${slugTitle}.${ext}`,
    };
  }

  async registerEpisodeDocument(
    actor: AuthenticatedActor,
    episodeId: string,
    dto: DocumentRegisterDto,
    requestId: string,
  ) {
    if (!dto.contentBase64 && !dto.contentText) {
      throw new BadRequestException('Provide either contentText or contentBase64.');
    }

    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId);
    const facilityId = resolved.facility.id;

    const rawBuffer = dto.contentBase64
      ? Buffer.from(dto.contentBase64, 'base64')
      : Buffer.from(dto.contentText!.trim(), 'utf8');

    if (rawBuffer.length === 0) {
      throw new BadRequestException('Uploaded document payload cannot be empty.');
    }

    const checksum = sha256Hex(rawBuffer);
    const ext = dto.mimeType === 'application/pdf' ? 'pdf' : 'txt';
    const s3Key = `facilities/${facilityId}/episodes/${episodeId}/${randomUUID()}.${ext}`;

    await this.objectStorage.putObject(s3Key, rawBuffer, dto.mimeType);

    const scanStatus = await this.objectStorage.scanBuffer({
      buffer: rawBuffer,
      declaredMimeType: dto.mimeType,
      expectedChecksum: checksum,
    });

    const [created] = await this.database.db
      .insert(documentAssets)
      .values({
        facilityId,
        episodeId,
        title: dto.title.trim(),
        mimeType: dto.mimeType,
        contentText: dto.contentText?.trim() ?? null,
        s3Key,
        sha256Checksum: checksum,
        clamavStatus: scanStatus,
        uploadedBy: actor.id,
        retentionExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      })
      .returning();

    await this.audit.record({
      facilityId,
      actorId: actor.id,
      actorRole: actor.staffRole ?? 'STAFF',
      resourceType: 'DOCUMENT_ASSET',
      resourceId: created!.id,
      action: 'UPLOAD_DISCHARGE_DOCUMENT',
      requestId,
      metadata: { clamavStatus: scanStatus, mimeType: dto.mimeType },
    });

    const scanQueue = this.getScanQueue();
    if (scanQueue) {
      await scanQueue
        .add(
          'scan-document',
          { documentId: created!.id, facilityId, episodeId } satisfies DocumentScanJobData,
          { removeOnComplete: 200, removeOnFail: 200 },
        )
        .catch(() => undefined);
    }

    return {
      id: created!.id,
      title: created!.title,
      sha256Checksum: created!.sha256Checksum,
      clamavStatus: created!.clamavStatus,
      createdAt: created!.createdAt.toISOString(),
    };
  }

  async processDocumentScanJob(jobData: DocumentScanJobData): Promise<'CLEAN' | 'QUARANTINED' | 'MISSING'> {
    const [doc] = await this.database.db
      .select()
      .from(documentAssets)
      .where(
        and(
          eq(documentAssets.id, jobData.documentId),
          eq(documentAssets.facilityId, jobData.facilityId),
        ),
      )
      .limit(1);
    if (!doc) return 'MISSING';

    let bytes: Buffer;
    try {
      bytes = await this.objectStorage.getObject(doc.s3Key);
    } catch {
      return 'MISSING';
    }

    const nextStatus = await this.objectStorage.scanBuffer({
      buffer: bytes,
      declaredMimeType: doc.mimeType,
      expectedChecksum: doc.sha256Checksum,
    });

    await this.database.db
      .update(documentAssets)
      .set({ clamavStatus: nextStatus })
      .where(eq(documentAssets.id, doc.id));

    await this.audit.record({
      facilityId: doc.facilityId,
      actorId: doc.uploadedBy,
      actorRole: 'SYSTEM',
      resourceType: 'DOCUMENT_ASSET',
      resourceId: doc.id,
      action: 'SCAN_DISCHARGE_DOCUMENT',
      requestId: `worker-scan-${doc.id}`,
      metadata: { clamavStatus: nextStatus },
    });

    return nextStatus;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.scanQueue) {
      await this.scanQueue.close().catch(() => undefined);
    }
  }
}
