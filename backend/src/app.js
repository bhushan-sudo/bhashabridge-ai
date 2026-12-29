import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { allowedOrigins } from './config/env.js';
import { apiRouter } from './routes/index.js';
import { requestContext } from './middleware/requestContext.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

/**
 * Builds the Express application without starting it, so tests can mount it
 * on an ephemeral port.
 *
 * Middleware order: security headers → CORS → JSON body → request id →
 * rate limit → routes → 404 → centralized error handler.
 */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: allowedOrigins, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(requestContext);

  app.use('/api/v1', apiLimiter, apiRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
