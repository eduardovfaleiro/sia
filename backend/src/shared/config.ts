import { requiredEnv, requiredPositiveNumber } from './env.ts';

export const config = {
  databaseUrl: requiredEnv('DATABASE_URL'),
  ingestIntervalMinutes: process.env.INGEST_INTERVAL_MINUTES ? requiredPositiveNumber('INGEST_INTERVAL_MINUTES') : 60,
};
