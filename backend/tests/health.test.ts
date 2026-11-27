import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';

describe('Health Endpoints (/api/v1/health)', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    // Ensure disconnected before first test
    await disconnectDB();
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('GET /api/v1/health/live should return 200 with process status and request ID header', async () => {
    const res = await request(app).get('/api/v1/health/live');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'live');
    expect(res.body).toHaveProperty('uptime');
    expect(typeof res.body.uptime).toBe('number');
    expect(res.body).toHaveProperty('timestamp');
    expect(res.headers['x-request-id']).toBeDefined();
  });

  it('GET /api/v1/health/ready should return 503 when MongoDB is disconnected', async () => {
    await disconnectDB();

    const res = await request(app).get('/api/v1/health/ready');

    expect(res.status).toBe(503);
    expect(res.body).toHaveProperty('status', 'unhealthy');
    expect(res.body.checks.database.status).toBe('down');
    expect(res.body.checks.database.state).toBe('disconnected');
  });

  it('GET /api/v1/health/ready should return 200 when MongoDB is connected', async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await connectDB({ uri });

    const res = await request(app).get('/api/v1/health/ready');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'ready');
    expect(res.body.checks.database.status).toBe('up');
    expect(res.body.checks.database.state).toBe('connected');
  });

  it('GET /api/v1/health should return 200 with composite status when connected', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.live).toBe(true);
    expect(res.body.ready).toBe(true);
    expect(res.body.database).toBe('connected');
  });

  it('GET /api/v1/health should return 503 with degraded status when database is disconnected', async () => {
    await disconnectDB();

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.live).toBe(true);
    expect(res.body.ready).toBe(false);
  });
});

