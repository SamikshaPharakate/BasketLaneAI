import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { env } from './config/env.js';
import apiRouter from './routes/index.js';
import { globalLimiter } from './middleware/rateLimiter.js';
import { notFoundHandler, errorHandler } from './utils/errors.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(','),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan(env.NODE_ENV === 'test' ? 'tiny' : 'dev'));
  app.use(globalLimiter);

  const healthPayload = () => ({
    success: true,
    status: 'ok',
    service: 'Basket Lane AI API',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
    docs: {
      health: '/api/health',
      auth: '/api/auth/login',
    },
  });

  app.get('/', (_req, res) => {
    res.json(healthPayload());
  });

  app.get(['/health', '/api/health'], (_req, res) => {
    res.json(healthPayload());
  });

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
