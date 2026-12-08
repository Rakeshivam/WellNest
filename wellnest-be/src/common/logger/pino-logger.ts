import pino from 'pino';
import { loadEnv } from '../../config/env';

const PHI_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.body.phone',
  'req.body.email',
  'req.body.dob',
  'req.body.abhaId',
  'req.body.rawSourceText',
  'req.body.message',
  'req.body.approvedText',
  '*.password',
  '*.token',
  '*.refreshToken',
  '*.otp',
];

let loggerInstance: pino.Logger | null = null;

export function getLogger(): pino.Logger {
  if (loggerInstance) return loggerInstance;
  const env = loadEnv();
  loggerInstance = pino({
    level: env.LOG_LEVEL,
    base: { service: 'wellnest-be', env: env.NODE_ENV },
    redact: {
      paths: PHI_REDACT_PATHS,
      censor: '[REDACTED]',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
  return loggerInstance;
}
