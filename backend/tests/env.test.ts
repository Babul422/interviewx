import { describe, it, expect } from 'vitest';
import { validateEnv } from '../src/config/env.js';

describe('Environment Configuration Validation (Zod)', () => {
  it('should successfully validate a fully valid configuration with defaults', () => {
    const config = validateEnv({
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://localhost:27017/test_db',
      PORT: '5001'
    });

    expect(config.NODE_ENV).toBe('test');
    expect(config.PORT).toBe(5001);
    expect(config.MONGODB_URI).toBe('mongodb://localhost:27017/test_db');
    expect(config.HOST).toBe('0.0.0.0');
    expect(config.CORS_ORIGIN).toBe('http://localhost:5173');
  });

  it('should accept mongodb+srv:// connection URIs', () => {
    const config = validateEnv({
      MONGODB_URI: 'mongodb+srv://cluster.example.com/db'
    });

    expect(config.MONGODB_URI).toBe('mongodb+srv://cluster.example.com/db');
  });

  it('should throw an error when MONGODB_URI is missing or empty', () => {
    expect(() => {
      validateEnv({
        NODE_ENV: 'development',
        MONGODB_URI: ''
      });
    }).toThrow(/MONGODB_URI is required/);
  });

  it('should reject MONGODB_URI that does not start with mongodb:// or mongodb+srv://', () => {
    expect(() => {
      validateEnv({
        MONGODB_URI: 'postgresql://localhost:5432/mydb'
      });
    }).toThrow(/MONGODB_URI must start with mongodb:\/\/ or mongodb\+srv:\/\//);
  });

  it('should reject invalid PORT values', () => {
    expect(() => {
      validateEnv({
        MONGODB_URI: 'mongodb://localhost:27017/db',
        PORT: '-10'
      });
    }).toThrow(/Environment validation failed/);

    expect(() => {
      validateEnv({
        MONGODB_URI: 'mongodb://localhost:27017/db',
        PORT: 'not-a-number'
      });
    }).toThrow(/Environment validation failed/);
  });

  it('should reject invalid NODE_ENV value', () => {
    expect(() => {
      validateEnv({
        MONGODB_URI: 'mongodb://localhost:27017/db',
        NODE_ENV: 'staging'
      });
    }).toThrow(/Environment validation failed/);
  });

  it('should reject short COOKIE_SECRET (< 16 chars)', () => {
    expect(() => {
      validateEnv({
        MONGODB_URI: 'mongodb://localhost:27017/db',
        COOKIE_SECRET: 'short'
      });
    }).toThrow(/COOKIE_SECRET must be at least 16 characters/);
  });
});

