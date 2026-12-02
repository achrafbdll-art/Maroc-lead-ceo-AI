import 'dotenv/config';
import cors from 'cors';
import express, { type Express } from 'express';
import { seedDatabaseIfEmpty } from '../db/seed.ts';
import { createSimpleRateLimiter } from './middleware/security.ts';
import { apiRouter } from './routes/api.ts';

let initialized = false;

export function ensureInitialized(): void {
  if (!initialized) {
    seedDatabaseIfEmpty();
    initialized = true;
  }
}

export function createApp(): Express {
  ensureInitialized();

  const app = express();
  app.set('trust proxy', 1);

  const staticAllowedOrigins = new Set<string>(['http://localhost:3000', 'http://127.0.0.1:3000']);
  if (process.env.APP_URL) staticAllowedOrigins.add(process.env.APP_URL);
  if (process.env.VERCEL_URL) staticAllowedOrigins.add(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_BRANCH_URL) staticAllowedOrigins.add(`https://${process.env.VERCEL_BRANCH_URL}`);
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    staticAllowedOrigins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        callback(null, { origin: true });
        return;
      }

      const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString();
      const proto = (req.headers['x-forwarded-proto'] || 'https').toString().split(',')[0].trim();
      const sameOrigin = host ? `${proto}://${host}` : '';

      if (staticAllowedOrigins.has(origin) || (sameOrigin && origin === sameOrigin)) {
        callback(null, { origin: true });
        return;
      }

      callback(null, { origin: false });
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use('/api', createSimpleRateLimiter(60_000, 180));
  app.use('/api', apiRouter);

  return app;
}
