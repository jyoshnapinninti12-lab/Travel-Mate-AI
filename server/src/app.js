import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import authRoutes from './routes/authRoutes.js';
import tripRoutes from './routes/tripRoutes.js';
import packingRoutes from './routes/packingRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (config.corsOrigins.includes(origin) || !config.isProd) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not permitted by CORS`));
      },
      credentials: true,
      exposedHeaders: ['Content-Disposition'],
    })
  );

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: config.isProd ? 300 : 2000,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too Many Requests',
      message: 'Rate limit exceeded. Please wait a moment and try again.',
    },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: config.isProd ? 30 : 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too Many Requests',
      message: 'Too many authentication attempts. Please wait and try again.',
    },
  });

  app.use('/api', apiLimiter);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'travelmate-ai-api',
      auth_mode: config.authMode,
      storage_mode: config.storageMode,
      ai_mode: config.aiMode,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/config', (_req, res) => {
    res.json({
      auth_mode: config.authMode,
      storage_mode: config.storageMode,
      ai_mode: config.aiMode,
    });
  });

  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/trips', tripRoutes);
  app.use('/api/packing', packingRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
