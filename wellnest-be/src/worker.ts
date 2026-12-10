import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Queue, Worker } from 'bullmq';
import { AppModule } from './app.module';
import { getLogger } from './common/logger/pino-logger';
import { loadEnv } from './config/env';
import {
  DocumentsService,
  type DocumentScanJobData,
} from './modules/documents/documents.service';
import {
  type NotificationQueueJobData,
  NotificationsService,
} from './modules/notifications/notifications.service';
import { QuestionSlaService } from './modules/tasks-questions/question-sla.service';

export const WORKER_QUEUE_NAMES = {
  NOTIFICATIONS: 'wellnest-notifications',
  QUESTION_SLA: 'wellnest-question-sla',
  DOCUMENT_SCAN: 'wellnest-document-scan',
} as const;

async function startWorker() {
  const env = loadEnv();
  const logger = getLogger();
  const connection = { url: env.REDIS_URL };

  const appCtx = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
  });

  const notifications = appCtx.get(NotificationsService);
  const slaService = appCtx.get(QuestionSlaService);
  const documents = appCtx.get(DocumentsService);

  const slaQueue = new Queue(WORKER_QUEUE_NAMES.QUESTION_SLA, { connection });
  await slaQueue
    .add(
      'sweep-overdue-questions',
      {},
      {
        jobId: 'repeat-question-sla-sweep',
        repeat: { every: 60_000 },
        removeOnComplete: 50,
        removeOnFail: 100,
      },
    )
    .catch((err: unknown) => {
      logger.warn(
        { errName: err instanceof Error ? err.name : 'QueueError' },
        'Could not schedule repeatable question SLA sweep',
      );
    });

  const notificationWorker = new Worker<NotificationQueueJobData>(
    WORKER_QUEUE_NAMES.NOTIFICATIONS,
    async (job) => {
      const result = await notifications.deliverSafeNotificationJob(job.data);
      logger.info(
        {
          jobId: job.id,
          queue: WORKER_QUEUE_NAMES.NOTIFICATIONS,
          templateKey: job.data.templateKey,
          status: result.status,
          deliveredCount: result.deliveredCount,
        },
        'Processed safe notification job',
      );
    },
    { connection },
  );

  const slaWorker = new Worker(
    WORKER_QUEUE_NAMES.QUESTION_SLA,
    async (job) => {
      const summary = await slaService.escalateOverdueQuestions();
      logger.info(
        {
          jobId: job.id,
          queue: WORKER_QUEUE_NAMES.QUESTION_SLA,
          facilitiesChecked: summary.facilitiesChecked,
          escalatedCount: summary.escalatedCount,
        },
        'Evaluated question SLA timer',
      );
    },
    { connection },
  );

  const documentScanWorker = new Worker<DocumentScanJobData>(
    WORKER_QUEUE_NAMES.DOCUMENT_SCAN,
    async (job) => {
      const scanResult = await documents.processDocumentScanJob(job.data);
      logger.info(
        {
          jobId: job.id,
          queue: WORKER_QUEUE_NAMES.DOCUMENT_SCAN,
          documentId: job.data.documentId,
          scanResult,
        },
        'Processed discharge document security scan',
      );
    },
    { connection },
  );

  const shutdown = async () => {
    logger.info('Shutting down Wellnest background workers');
    await Promise.all([
      notificationWorker.close(),
      slaWorker.close(),
      documentScanWorker.close(),
      slaQueue.close(),
    ]);
    await appCtx.close();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());

  logger.info('Wellnest BullMQ background workers started across all 3 queues');
}

void startWorker();
