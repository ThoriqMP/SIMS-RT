import express from 'express';
import cors from 'cors';
import { getDb } from './db/database';
import { initSchema } from './db/schema';
import { seedDatabase } from './db/seed';
import { getUploadsDir } from './middleware/upload';
import { securityResponseHeaders, validateRequestHeaders } from './middleware/security';
import authRoutes from './routes/auth';
import kependudukanRoutes from './routes/kependudukan';
import suratRoutes from './routes/surat';
import keuanganRoutes from './routes/keuangan';
import inventarisRoutes from './routes/inventaris';
import pengaduanRoutes from './routes/pengaduan';
import laporanRoutes from './routes/laporan';
import verifikasiRoutes from './routes/verifikasi';
import publicRoutes from './routes/public';
import galeriRoutes from './routes/galeri';

export function createApp() {
  let initPromise: Promise<void> | null = null;

  const ensureDbReady = () => {
    if (!initPromise) {
      initPromise = (async () => {
        const db = getDb();
        await initSchema(db);
        await seedDatabase(db);
      })().catch((err) => {
        initPromise = null;
        throw err;
      });
    }
    return initPromise;
  };

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(securityResponseHeaders);
  app.use(
    cors({
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Requested-With',
        'X-SIMRT-Client',
        'X-Request-Id',
      ],
    })
  );
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/uploads', express.static(getUploadsDir()));

  app.use('/api', validateRequestHeaders);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'SIM-RT API', version: '1.1.0' });
  });

  app.use('/api', async (_req, _res, next) => {
    try {
      await ensureDbReady();
      next();
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/kependudukan', kependudukanRoutes);
  app.use('/api/surat', suratRoutes);
  app.use('/api/keuangan', keuanganRoutes);
  app.use('/api/inventaris', inventarisRoutes);
  app.use('/api/pengaduan', pengaduanRoutes);
  app.use('/api/laporan', laporanRoutes);
  app.use('/api/verifikasi', verifikasiRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/galeri', galeriRoutes);

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[API Error]', err);
    res.status(err.status || 500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
  });

  return app;
}
