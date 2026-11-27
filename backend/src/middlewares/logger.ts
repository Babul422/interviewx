import { Request, Response, NextFunction } from 'express';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    // Suppress logs during unit/integration tests to keep output clean unless debugging
    if (process.env.NODE_ENV === 'test') {
      return;
    }

    const end = process.hrtime.bigint();
    const durationMs = Number(end - start) / 1_000_000;
    const reqId = req.id || '-';
    const status = res.statusCode;
    const method = req.method;
    const url = req.originalUrl || req.url;

    const logLine = `[${new Date().toISOString()}] [${reqId}] ${method} ${url} ${status} - ${durationMs.toFixed(2)}ms`;

    if (status >= 500) {
      console.error(logLine);
    } else if (status >= 400) {
      console.warn(logLine);
    } else {
      console.log(logLine);
    }
  });

  next();
}

