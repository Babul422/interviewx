import { describe, it, expect, afterEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  connectDB,
  disconnectDB,
  isDatabaseConnected,
  getDatabaseState
} from '../src/config/database.js';

describe('Database Connection Lifecycle & Failure Handling', () => {
  let mongoServer: MongoMemoryServer | null = null;

  afterEach(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
      mongoServer = null;
    }
  });

  it('should accurately report disconnected state before any connection', () => {
    expect(isDatabaseConnected()).toBe(false);
    expect(getDatabaseState()).toBe('disconnected');
  });

  it('should successfully connect to MongoDB and update state to connected', async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();

    await connectDB({ uri });

    expect(isDatabaseConnected()).toBe(true);
    expect(getDatabaseState()).toBe('connected');

    await disconnectDB();
    expect(isDatabaseConnected()).toBe(false);
    expect(getDatabaseState()).toBe('disconnected');
  });

  it('should handle database connection failure gracefully when given an invalid endpoint', async () => {
    // Attempting to connect to an unreachable port with short timeout should throw cleanly
    const invalidUri = 'mongodb://127.0.0.1:54321/nonexistent_test_db';

    await expect(
      connectDB({
        uri: invalidUri,
        serverSelectionTimeoutMS: 500
      })
    ).rejects.toThrow();

    expect(isDatabaseConnected()).toBe(false);
    expect(getDatabaseState()).toBe('disconnected');
  });
});

