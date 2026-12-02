import crypto from 'node:crypto';
import pino from 'pino';
import { db } from '../../db/index.ts';
import { jobLogs } from '../../db/schema.ts';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  redact: ['apiKey', 'GEMINI_API_KEY', 'GOOGLE_MAPS_API_KEY', 'PAGESPEED_API_KEY'],
});

export function logJobEvent(
  jobId: string,
  agentName: string,
  message: string,
  level: 'info' | 'warn' | 'error' = 'info',
  durationMs: number | null = null
): void {
  const now = new Date().toISOString();
  logger[level]({ jobId, agentName, durationMs }, message);

  try {
    db.insert(jobLogs)
      .values({
        id: crypto.randomUUID(),
        jobId,
        level,
        agentName,
        message,
        durationMs,
        createdAt: now,
      })
      .run();
  } catch (err) {
    logger.error({ err }, 'Impossible de persister le log dans job_logs');
  }
}
