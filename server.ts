import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApp } from './server/app.ts';
import { logger } from './server/services/logger.ts';

async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT || 3000);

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
