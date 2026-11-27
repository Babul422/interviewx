import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { requestIdMiddleware } from './middlewares/requestId.js';
import { requestLogger } from './middlewares/logger.js';
import { notFoundHandler } from './middlewares/notFoundHandler.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { apiV1Router } from './routes/index.js';
import { webhookController } from './controllers/webhook.controller.js';

export function createApp(): Express {
  const app = express();

  // 1. Security Headers
  app.use(
    helmet({
      contentSecurityPolicy: false, // Managed at Caddy edge proxy or relaxed for API
      crossOriginEmbedderPolicy: false
    })
  );

  // 2. Strict CORS Configuration (Never allows wildcard with credentials)
  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0 && origin !== '*');

  // In development, automatically permit local dev loopback origins
  if (env.NODE_ENV !== 'production') {
    if (!allowedOrigins.includes('http://localhost:5173')) allowedOrigins.push('http://localhost:5173');
    if (!allowedOrigins.includes('http://127.0.0.1:5173')) allowedOrigins.push('http://127.0.0.1:5173');
  }

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. server-to-server, curl)
        if (!origin) {
          return callback(null, true);
        }
        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS policy does not allow origin: ${origin}`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Request-Id',
        'X-CSRF-Token',
        'X-Internal-Secret',
        'X-Internal-Timestamp',
        'X-Internal-Nonce'
      ],
      exposedHeaders: ['X-Request-Id']
    })
  );

  // 3. Raw Body Webhook Route (Preserves byte-for-byte exact payload for LiveKit signature verification)
  app.post(
    '/api/v1/webhooks/livekit',
    express.raw({ type: '*/*', limit: '2mb' }),
    webhookController.handleLiveKitWebhook
  );

  // 4. Standard Request Parsers
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser(env.COOKIE_SECRET));

  // 4. Observability & Tracing Middlewares
  app.use(requestIdMiddleware);
  app.use(requestLogger);

  // 5. Versioned API Routes
  app.use('/api/v1', apiV1Router);

  // 6. 404 Not Found Handler
  app.use(notFoundHandler);

  // 7. Centralized Error Handler (RFC 7807)
  app.use(errorHandler);

  return app;
}

export const app = createApp();
