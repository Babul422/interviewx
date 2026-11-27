import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express, { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { app } from '../src/app.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';
import { BadRequestError, UnauthorizedError, ForbiddenError } from '../src/errors/AppError.js';
import { User } from '../src/models/User.js';

describe('Centralized Error Handling & RFC 7807 Problem Details', () => {
  it('should return 404 RFC 7807 problem details for non-existent routes', async () => {
    const res = await request(app).get('/api/v1/non-existent-endpoint');

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      status: 404,
      error: 'NOT_FOUND',
      path: '/api/v1/non-existent-endpoint'
    });
    expect(res.body.timestamp).toBeDefined();
    expect(res.body.message).toContain('does not exist');
  });

  it('should handle custom AppError instances with correct status and error code', async () => {
    const testApp = express();
    testApp.use(express.json());

    testApp.get('/test-bad-request', () => {
      throw new BadRequestError('Invalid query filters', [
        { path: ['limit'], message: 'Must be positive' }
      ]);
    });

    testApp.get('/test-unauthorized', () => {
      throw new UnauthorizedError('Invalid session credentials');
    });

    testApp.get('/test-forbidden', () => {
      throw new ForbiddenError('Admin privileges required');
    });

    testApp.use(errorHandler);

    const res1 = await request(testApp).get('/test-bad-request');
    expect(res1.status).toBe(400);
    expect(res1.body.error).toBe('BAD_REQUEST');
    expect(res1.body.message).toBe('Invalid query filters');
    expect(res1.body.issues).toEqual([{ path: ['limit'], message: 'Must be positive' }]);

    const res2 = await request(testApp).get('/test-unauthorized');
    expect(res2.status).toBe(401);
    expect(res2.body.error).toBe('UNAUTHORIZED');

    const res3 = await request(testApp).get('/test-forbidden');
    expect(res3.status).toBe(403);
    expect(res3.body.error).toBe('FORBIDDEN');
  });

  it('should format Zod validation errors as 400 VALIDATION_ERROR with structured issues', async () => {
    const testApp = express();
    testApp.use(express.json());

    const testSchema = z.object({
      email: z.string().email(),
      age: z.number().min(18)
    });

    testApp.post('/test-zod', (req: Request, _res: Response, next: NextFunction) => {
      try {
        testSchema.parse(req.body);
        _res.status(200).json({ ok: true });
      } catch (err) {
        next(err);
      }
    });

    testApp.use(errorHandler);

    const res = await request(testApp)
      .post('/test-zod')
      .send({ email: 'not-an-email', age: 15 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_ERROR');
    expect(res.body.issues).toHaveLength(2);
    expect(res.body.issues[0].path).toContain('email');
    expect(res.body.issues[1].path).toContain('age');
  });

  it('should format Mongoose validation errors as 400 VALIDATION_ERROR', async () => {
    const testApp = express();
    testApp.use(express.json());

    testApp.post('/test-mongoose-validation', async (_req: Request, _res: Response, next: NextFunction) => {
      try {
        // Instantiate invalid User without required fields
        const invalidUser = new User({
          points: -100 // Violates min 0 constraint & missing required email, fullName
        });
        await invalidUser.validate();
        _res.status(200).json({ ok: true });
      } catch (err) {
        next(err);
      }
    });

    testApp.use(errorHandler);

    const res = await request(testApp).post('/test-mongoose-validation');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_ERROR');
    expect(res.body.issues).toBeDefined();
    expect(res.body.issues.length).toBeGreaterThan(0);
  });

  it('should format unexpected runtime errors as 500 INTERNAL_SERVER_ERROR', async () => {
    const testApp = express();

    testApp.get('/test-crash', () => {
      throw new Error('Simulated database network timeout crash');
    });

    testApp.use(errorHandler);

    const res = await request(testApp).get('/test-crash');

    expect(res.status).toBe(500);
    expect(res.body.error).toBe('INTERNAL_SERVER_ERROR');
    expect(res.body.timestamp).toBeDefined();
  });
});
