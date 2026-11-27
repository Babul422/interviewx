import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import mongoose from 'mongoose';
import { AppError, ValidationErrorIssue } from '../errors/AppError.js';

export interface ProblemDetailsResponse {
  status: number;
  error: string;
  message: string;
  timestamp: string;
  path: string;
  requestId?: string;
  issues?: ValidationErrorIssue[];
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void {
  let statusCode = 500;
  let errorCode = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected internal server error occurred';
  let issues: ValidationErrorIssue[] | undefined;

  // 1. Handled AppError instances
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    errorCode = err.errorCode;
    message = err.message;
    issues = err.issues;
  }
  // 2. Zod validation errors
  else if (err instanceof ZodError) {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
    message = 'Request validation failed';
    issues = err.issues.map((e) => ({
      path: e.path,
      message: e.message
    }));
  }
  // 3. Mongoose validation errors
  else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
    message = 'Database validation failed';
    issues = Object.values(err.errors).map((e) => ({
      path: [e.path],
      message: e.message
    }));
  }
  // 4. Mongoose CastError (e.g. invalid ObjectId)
  else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    errorCode = 'INVALID_IDENTIFIER';
    message = `Invalid value '${err.value}' for field '${err.path}'`;
    issues = [{ path: [err.path], message: `Expected valid ${err.kind}` }];
  }
  // 5. MongoDB duplicate key error (code 11000)
  else if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: unknown }).code === 11000) {
    statusCode = 409;
    errorCode = 'DUPLICATE_RESOURCE';
    message = 'A resource with this identifier already exists';
  }
  // 6. JSON body parsing syntax error
  else if (err instanceof SyntaxError && 'status' in err && (err as { status: unknown }).status === 400) {
    statusCode = 400;
    errorCode = 'MALFORMED_JSON';
    message = 'Malformed JSON in request body';
  }
  // 7. Generic unexpected runtime error
  else if (err instanceof Error) {
    if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
      message = err.message;
    }
  }

  // Log unexpected 500 errors
  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error(`[UnhandledError] [${req.id || 'no-id'}]`, err);
  }

  const responseBody: ProblemDetailsResponse = {
    status: statusCode,
    error: errorCode,
    message,
    timestamp: new Date().toISOString(),
    path: req.originalUrl || req.url,
    ...(req.id ? { requestId: req.id } : {}),
    ...(issues ? { issues } : {})
  };

  res.status(statusCode).json(responseBody);
}

