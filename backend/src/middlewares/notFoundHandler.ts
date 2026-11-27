import { Request, Response, NextFunction } from 'express';
import { NotFoundError } from '../errors/AppError.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  const error = new NotFoundError(`Endpoint '${req.method} ${req.originalUrl}' does not exist on this server.`);
  next(error);
}

