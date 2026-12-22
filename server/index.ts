import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { CONFIG } from './config.js';
import { createAdminRouter } from './routes/admin.js';
import { createAuthRouter } from './routes/auth.js';
import { createCatalogRouter } from './routes/catalog.js';
import { createLoansRouter } from './routes/loans.js';
import { JsonDatabase } from './store/jsonDb.js';
import { createSeedDatabase } from './store/seed.js';

export function createApp(dbFilePath: string = CONFIG.DB_FILE) {
  const db = new JsonDatabase(dbFilePath, createSeedDatabase);
  const app = express();

  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  if (!fs.existsSync(CONFIG.UPLOADS_DIR)) {
    fs.mkdirSync(CONFIG.UPLOADS_DIR, { recursive: true });
  }
  app.use('/uploads', express.static(CONFIG.UPLOADS_DIR));

  app.get('/api/health', async (_req, res) => {
    const data = await db.read();
    res.json({
      status: 'ok',
      genres: data.genres.length,
      books: data.books.length,
      updatedAt: data.meta.updatedAt,
    });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api', createCatalogRouter(db));
  app.use('/api/loans', createLoansRouter(db));
  app.use('/api/admin', createAdminRouter(db));

  if (fs.existsSync(CONFIG.DIST_DIR)) {
    app.use(express.static(CONFIG.DIST_DIR));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        next();
        return;
      }
      res.sendFile(path.join(CONFIG.DIST_DIR, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[api-error]', err);
    res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
  });

  return { app, db };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const { app } = createApp();
  app.listen(CONFIG.PORT, () => {
    console.log(`PustakaShelf API aktif di http://localhost:${CONFIG.PORT}`);
    console.log(`Database JSON: ${CONFIG.DB_FILE}`);
  });
}
