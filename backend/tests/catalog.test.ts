import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';

describe('Public Interview Catalog API (GET /api/v1/catalog)', () => {
  it('should return 200 with complete catalog structure', async () => {
    const res = await request(app).get('/api/v1/catalog');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('companies');
    expect(res.body).toHaveProperty('rounds');
    expect(res.body).toHaveProperty('difficulties');
    expect(res.body).toHaveProperty('languages');

    expect(Array.isArray(res.body.companies)).toBe(true);
    expect(res.body.companies.length).toBeGreaterThanOrEqual(4);
    expect(res.body.companies[0]).toHaveProperty('id');
    expect(res.body.companies[0]).toHaveProperty('name');

    expect(Array.isArray(res.body.rounds)).toBe(true);
    expect(res.body.rounds.find((r: { id: string }) => r.id === 'dsa')).toBeDefined();
    expect(res.body.rounds.find((r: { id: string }) => r.id === 'resume')).toBeDefined();

    expect(Array.isArray(res.body.difficulties)).toBe(true);
    expect(res.body.languages).toEqual(['python', 'cpp', 'java', 'javascript']);
  });
});

