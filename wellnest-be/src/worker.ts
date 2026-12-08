import 'reflect-metadata';
import { Worker } from 'bullmq';
import { getLogger } from './common/logger/pino-logger';
import { loadEnv } from './config/env';

const QUEUE_NAMES = {
  NOTIFICATIONS: 'wellnest-notifications',
  QUESTION_SLA: 'wellnest-question-sla',
  DOCUMENT_SCAN: 'wellnest-document-scan',
} as const;

async function startWorker() {
  const env = loadEnv();
  const logger = getLogger();

  const connection = { url: env.REDIS_URL };

  const notificationWorker = new Worker(
    QUEUE_NAMES.NOTIFICATIONS,
    async (job) => {
      logger.info({ jobId: job.id, queue: QUEUE_NAMES.NOTIFICATIONS }, 'Processed safe notification job');
    },
    { connection },
  );

  const slaWorker = new Worker(
    QUEUE_NAMES.QUESTION_SLA,
    async (job) => {
      logger.info({ jobId: job.id, queue: QUEUE_NAMES.QUESTION_SLA }, 'Evaluated question SLA timer');
    },
    { connection },
  );

  const shutdown = async () => {
    logger.info('Shutting down Wellnest workers');
    await Promise.all([notificationWorker.close(), slaWorker.close()]);
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());

  logger.info('Wellnest BullMQ background worker started');
}

void startWorker();
