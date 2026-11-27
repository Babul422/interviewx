import { Router, Request, Response } from 'express';
import { isDatabaseConnected, getDatabaseState } from '../config/database.js';

export const healthRouter = Router();

/**
 * Liveness Probe: Verifies process is alive and responsive.
 * GET /api/v1/health/live
 */
healthRouter.get('/live', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'live',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

/**
 * Readiness Probe: Verifies dependencies (MongoDB) are connected and ready to serve traffic.
 * GET /api/v1/health/ready
 */
healthRouter.get('/ready', (_req: Request, res: Response) => {
  const dbConnected = isDatabaseConnected();
  const dbState = getDatabaseState();

  const responseBody = {
    status: dbConnected ? 'ready' : 'unhealthy',
    timestamp: new Date().toISOString(),
    checks: {
      database: {
        status: dbConnected ? 'up' : 'down',
        state: dbState
      }
    }
  };

  if (!dbConnected) {
    res.status(503).json(responseBody);
    return;
  }

  res.status(200).json(responseBody);
});

/**
 * Composite Health Check: Root alias for convenience.
 * GET /api/v1/health
 */
healthRouter.get('/', (_req: Request, res: Response) => {
  const dbConnected = isDatabaseConnected();
  const dbState = getDatabaseState();

  const statusCode = dbConnected ? 200 : 503;
  res.status(statusCode).json({
    status: dbConnected ? 'ok' : 'degraded',
    live: true,
    ready: dbConnected,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    database: dbState
  });
});

