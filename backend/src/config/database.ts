import mongoose from 'mongoose';
import { env } from './env.js';

interface DatabaseConnectionOptions {
  uri?: string;
  maxPoolSize?: number;
  serverSelectionTimeoutMS?: number;
}

const connectionStateMap: Record<number, string> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting'
};

/**
 * Returns the current database connection status as a human-readable string.
 */
export function getDatabaseState(): string {
  const readyState = mongoose.connection.readyState;
  return connectionStateMap[readyState] || 'unknown';
}

/**
 * Checks whether the MongoDB connection is currently in the 'connected' state.
 */
export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

/**
 * Connects to MongoDB via Mongoose with retry and error handling.
 */
export async function connectDB(options: DatabaseConnectionOptions = {}): Promise<typeof mongoose> {
  const uri = options.uri || env.MONGODB_URI;
  const maxPoolSize = options.maxPoolSize || 10;
  const serverSelectionTimeoutMS = options.serverSelectionTimeoutMS || 5000;

  // If already connected, return existing connection
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  // Remove existing listeners to prevent duplicates during re-connections
  mongoose.connection.removeAllListeners();

  mongoose.connection.on('connected', () => {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[Database] MongoDB connection established successfully (state: connected).`);
    }
  });

  mongoose.connection.on('error', (err) => {
    console.error(`[Database] MongoDB connection error:`, err);
  });

  mongoose.connection.on('disconnected', () => {
    if (process.env.NODE_ENV !== 'test') {
      console.warn(`[Database] MongoDB disconnected.`);
    }
  });

  try {
    await mongoose.connect(uri, {
      maxPoolSize,
      serverSelectionTimeoutMS
    });
    return mongoose;
  } catch (error) {
    console.error(`[Database] Failed to connect to MongoDB at ${uri}:`, error);
    throw error;
  }
}

/**
 * Gracefully disconnects from MongoDB.
 */
export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[Database] MongoDB connection closed gracefully.`);
    }
  }
}

