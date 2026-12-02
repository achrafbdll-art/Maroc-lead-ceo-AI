import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { seedDatabaseIfEmpty } from './db/seed.ts';
import { createSimpleRateLimiter } from './server/middleware/security.ts';
import { apiRouter } from './server/routes/api.ts';
import { logger } from './server/services/logger.ts';

async function startServer() {
  seedDatabaseIfEmpty();

  const app = express();
  const port = Number(process.env.PORT || 3000);

  const allowedOrigins = process.env.APP_URL ? [process.env.APP_URL, 'http://localhost:3000'] : true;
  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', createSimpleRateLimiter(60_000, 180));
  app.use('/api', apiRouter);

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build introuvable. Exécutez npm run build.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    logger.info({ port }, 'Maroc Lead & Local SEO AI server started');
  });
}

startServer().catch((err) => {
  logger.error({ err }, 'Server startup failed');
  process.exit(1);
});
