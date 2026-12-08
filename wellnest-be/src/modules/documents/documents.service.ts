import { Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { AuthenticatedActor } from '../../common/guards/policy.guard';
import { sha256Hex } from '../../common/security/crypto.util';
import { DatabaseService } from '../../database/database.service';
import { documentAssets } from '../../database/schema';
import { AuditLedgerService } from '../audit-ledger/audit-ledger.service';
import { CareEpisodesService } from '../care-episodes/care-episodes.service';
import type { DocumentRegisterDto } from './documents.dto';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly careEpisodes: CareEpisodesService,
    private readonly audit: AuditLedgerService,
  ) {}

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

  async registerEpisodeDocument(
    actor: AuthenticatedActor,
    episodeId: string,
    dto: DocumentRegisterDto,
    requestId: string,
  ) {
    const resolved = await this.careEpisodes.resolveEpisodeAccess(actor, episodeId);
    const facilityId = resolved.facility.id;
    const checksum = sha256Hex(dto.contentText.trim());
    const s3Key = `facilities/${facilityId}/episodes/${episodeId}/${randomUUID()}.txt`;

    const [created] = await this.database.db
      .insert(documentAssets)
      .values({
        facilityId,
        episodeId,
        title: dto.title.trim(),
        mimeType: dto.mimeType,
        contentText: dto.contentText.trim(),
        s3Key,
        sha256Checksum: checksum,
        clamavStatus: 'CLEAN',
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
    });

    return {
      id: created!.id,
      title: created!.title,
      sha256Checksum: created!.sha256Checksum,
      clamavStatus: created!.clamavStatus,
      createdAt: created!.createdAt.toISOString(),
    };
  }
}
