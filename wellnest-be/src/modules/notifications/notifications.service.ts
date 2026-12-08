import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { getLogger } from '../../common/logger/pino-logger';
import { loadEnv } from '../../config/env';
import {
  buildPrivacySafePushPayload,
  type NotificationTemplateKey,
} from './notification-sanitizer';

@Injectable()
export class NotificationsService implements OnModuleDestroy {
  private readonly logger = getLogger();
  private queue: Queue | null = null;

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

  async scheduleSafeReminder(params: {
    readonly templateKey: NotificationTemplateKey;
    readonly referenceId: string;
    readonly delayMs?: number;
  }): Promise<void> {
    const payload = buildPrivacySafePushPayload({
      templateKey: params.templateKey,
      episodeId: params.referenceId,
    });

    const queue = this.getQueue();
    if (!queue) return;

    await queue
      .add('safe-notification', payload, {
        delay: params.delayMs ?? 0,
        removeOnComplete: 100,
        removeOnFail: 500,
      })
      .catch((err: unknown) => {
        this.logger.warn(
          { errName: err instanceof Error ? err.name : 'QueueError' },
          'Skipped notification enqueue while queue unavailable',
        );
      });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.queue) {
      await this.queue.close().catch(() => undefined);
    }
  }
}
