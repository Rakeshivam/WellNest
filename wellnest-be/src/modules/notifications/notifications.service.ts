import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { and, eq, inArray } from 'drizzle-orm';
import { getLogger } from '../../common/logger/pino-logger';
import { loadEnv } from '../../config/env';
import { DatabaseService } from '../../database/database.service';
import {
  careEpisodes,
  devicePushTokens,
  notificationDeliveries,
  patientLinks,
  users,
} from '../../database/schema';
import { MailTransportService } from './mail-transport.service';
import {
  buildPrivacySafePushPayload,
  type NotificationTemplateKey,
  type SafePushPayload,
} from './notification-sanitizer';
import type { PushTokenDeactivateDto, PushTokenRegisterDto } from './notifications.dto';

export interface NotificationQueueJobData {
  readonly deliveryId?: string | null;
  readonly templateKey: NotificationTemplateKey;
  readonly episodeId: string;
  readonly facilityId?: string | null;
  readonly recipientUserId?: string | null;
  readonly channel?: 'PUSH' | 'EMAIL';
  readonly title: string;
  readonly body: string;
  readonly data: SafePushPayload['data'];
}

@Injectable()
export class NotificationsService implements OnModuleDestroy {
  private readonly logger = getLogger();
  private queue: Queue | null = null;

  constructor(
    private readonly database: DatabaseService,
    private readonly mailTransport: MailTransportService,
  ) {}

  private getQueue(): Queue | null {
    if (this.queue) return this.queue;
    try {
      const env = loadEnv();
      this.queue = new Queue('wellnest-notifications', {
        connection: { url: env.REDIS_URL, maxRetriesPerRequest: 1, lazyConnect: true },
      });
      return this.queue;
    } catch {
      return null;
    }
  }

  async registerPushToken(userId: string, dto: PushTokenRegisterDto) {
    const token = dto.expoPushToken.trim();
    const now = new Date();
    await this.database.runInUserTransaction(userId, async (tx) => {
      await tx
        .insert(devicePushTokens)
        .values({
          userId,
          platform: dto.platform,
          expoPushToken: token,
          deviceLabel: dto.deviceLabel.trim(),
          active: true,
          lastSeenAt: now,
        })
        .onConflictDoUpdate({
          target: devicePushTokens.expoPushToken,
          set: {
            userId,
            platform: dto.platform,
            deviceLabel: dto.deviceLabel.trim(),
            active: true,
            lastSeenAt: now,
          },
        });
    });

    return {
      registered: true,
      platform: dto.platform,
    };
  }

  async deactivatePushToken(userId: string, dto: PushTokenDeactivateDto) {
    const token = dto.expoPushToken.trim();
    await this.database.runInUserTransaction(userId, async (tx) => {
      await tx
        .update(devicePushTokens)
        .set({ active: false })
        .where(
          and(
            eq(devicePushTokens.userId, userId),
            eq(devicePushTokens.expoPushToken, token),
          ),
        );
    });

    return { deactivated: true };
  }

  async scheduleSafeReminder(params: {
    readonly templateKey: NotificationTemplateKey;
    readonly referenceId: string;
    readonly facilityId?: string | null;
    readonly recipientUserId?: string | null;
    readonly channel?: 'PUSH' | 'EMAIL';
    readonly delayMs?: number;
  }): Promise<void> {
    const payload = buildPrivacySafePushPayload({
      templateKey: params.templateKey,
      episodeId: params.referenceId,
    });

    let deliveryId: string | null = null;
    try {
      const [inserted] = await this.database.db
        .insert(notificationDeliveries)
        .values({
          facilityId: params.facilityId ?? null,
          episodeId: params.referenceId,
          recipientUserId: params.recipientUserId ?? null,
          channel: params.channel ?? 'PUSH',
          templateKey: params.templateKey,
          status: 'QUEUED',
        })
        .returning({ id: notificationDeliveries.id });
      deliveryId = inserted?.id ?? null;
    } catch {
      deliveryId = null;
    }

    const queue = this.getQueue();
    if (!queue) return;

    const jobData: NotificationQueueJobData = {
      deliveryId,
      templateKey: params.templateKey,
      episodeId: params.referenceId,
      facilityId: params.facilityId ?? null,
      recipientUserId: params.recipientUserId ?? null,
      channel: params.channel ?? 'PUSH',
      title: payload.title,
      body: payload.body,
      data: payload.data,
    };

    await queue
      .add('safe-notification', jobData, {
        delay: params.delayMs ?? 0,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 200,
        removeOnFail: 500,
      })
      .catch((err: unknown) => {
        this.logger.warn(
          { errName: err instanceof Error ? err.name : 'QueueError' },
          'Skipped notification enqueue while queue unavailable',
        );
      });
  }

  /**
   * Executes safe zero-PHI push/email delivery for a queued worker job and
   * updates the notification delivery audit table.
   */
  async deliverSafeNotificationJob(jobData: NotificationQueueJobData): Promise<{
    readonly deliveredCount: number;
    readonly status: 'DELIVERED' | 'NO_RECIPIENT' | 'FAILED';
  }> {
    const env = loadEnv();
    const userIds = new Set<string>();
    if (jobData.recipientUserId) {
      userIds.add(jobData.recipientUserId);
    }

    if (userIds.size === 0 && jobData.episodeId) {
      const [epLink] = await this.database.db
        .select({ userId: patientLinks.userId })
        .from(careEpisodes)
        .innerJoin(patientLinks, eq(careEpisodes.patientLinkId, patientLinks.id))
        .where(eq(careEpisodes.id, jobData.episodeId))
        .limit(1);
      if (epLink?.userId) {
        userIds.add(epLink.userId);
      }
    }

    if (userIds.size === 0) {
      if (jobData.deliveryId) {
        await this.database.db
          .update(notificationDeliveries)
          .set({ status: 'SKIPPED_NO_RECIPIENT' })
          .where(eq(notificationDeliveries.id, jobData.deliveryId));
      }
      return { deliveredCount: 0, status: 'NO_RECIPIENT' };
    }

    const recipientList = Array.from(userIds);
    const activeTokens = await this.database.db
      .select({ expoPushToken: devicePushTokens.expoPushToken })
      .from(devicePushTokens)
      .where(
        and(inArray(devicePushTokens.userId, recipientList), eq(devicePushTokens.active, true)),
      );

    let deliveredCount = 0;
    let lastProviderId: string | null = null;
    let lastError: string | null = null;

    if (activeTokens.length > 0) {
      try {
        const pushMessages = activeTokens.map((t) => ({
          to: t.expoPushToken,
          title: jobData.title,
          body: jobData.body,
          data: jobData.data,
          sound: 'default',
        }));
        const res = await fetch(env.EXPO_PUSH_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pushMessages),
        });
        if (res.ok) {
          deliveredCount += pushMessages.length;
          lastProviderId = `expo-batch-${pushMessages.length}`;
        } else {
          lastError = `ExpoPushHTTP-${res.status}`;
        }
      } catch (err) {
        lastError = err instanceof Error ? err.name : 'PushTransportError';
      }
    }

    const userRows = await this.database.db
      .select({ email: users.email })
      .from(users)
      .where(inArray(users.id, recipientList));

    for (const u of userRows) {
      if (!u.email) continue;
      const mailRes = await this.mailTransport.sendZeroPhiNotificationEmail({
        toEmail: u.email,
        title: jobData.title,
        body: jobData.body,
      });
      if (mailRes.delivered) {
        deliveredCount += 1;
        lastProviderId = mailRes.messageId ?? lastProviderId ?? 'smtp-delivered';
      } else if (mailRes.error) {
        lastError = mailRes.error;
      }
    }

    const finalStatus = deliveredCount > 0 ? 'DELIVERED' : 'FAILED';
    if (jobData.deliveryId) {
      await this.database.db
        .update(notificationDeliveries)
        .set({
          status: finalStatus,
          providerMessageId: lastProviderId,
          errorMessage: finalStatus === 'FAILED' ? lastError : null,
          deliveredAt: finalStatus === 'DELIVERED' ? new Date() : null,
        })
        .where(eq(notificationDeliveries.id, jobData.deliveryId));
    }

    return {
      deliveredCount,
      status: finalStatus,
    };
  }

  async onModuleDestroy(): Promise<void> {
    if (this.queue) {
      await this.queue.close().catch(() => undefined);
    }
  }
}
