import http from 'http';
import { app } from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/database.js';
import { sessionReconciliationService } from './services/sessionReconciliation.service.js';
import { seedQuestionBank } from './seeds/questionBank.seed.js';

let server: http.Server | null = null;
let reconciliationInterval: NodeJS.Timeout | null = null;

async function startServer(): Promise<void> {
  try {
    // 1. Establish MongoDB Connection
    console.log(`[Server] Connecting to MongoDB at ${env.MONGODB_URI}...`);
    await connectDB({ uri: env.MONGODB_URI });
    console.log(`[Server] MongoDB connected successfully.`);

    // 1.1 Idempotently seed question bank
    try {
      const seedResult = await seedQuestionBank();
      if (seedResult.inserted > 0 || seedResult.updated > 0) {
        console.log(`[QuestionBank] Seeded question bank: ${seedResult.inserted} inserted, ${seedResult.updated} verified/updated.`);
      }
    } catch (seedErr) {
      console.warn(`[QuestionBank] Question bank seed notice:`, seedErr);
    }

    // 2. Perform Initial Crash Reconciliation Sweep
    sessionReconciliationService
      .reconcileExpiredReservations()
      .then((res) => {
        if (res.reconciledCount > 0) {
          console.log(`[Reconciliation] Reconciled ${res.reconciledCount} expired reservations on boot.`);
        }
      })
      .catch((err) => console.warn(`[Reconciliation] Non-fatal error during boot sweep:`, err));

    // Schedule 5-minute periodic sweep
    reconciliationInterval = setInterval(() => {
      sessionReconciliationService.reconcileExpiredReservations().catch((err) => {
        console.warn(`[Reconciliation] Non-fatal error during periodic sweep:`, err);
      });
    }, 5 * 60 * 1000);

    // 3. Start Express HTTP Server
    server = app.listen(env.PORT, env.HOST, () => {
      console.log(`=======================================================`);
      console.log(`  AI Interview Platform Backend REST Server           `);
      console.log(`  Environment: ${env.NODE_ENV}                         `);
      console.log(`  Listening on: http://${env.HOST}:${env.PORT}        `);
      console.log(`  Health Live:  http://${env.HOST}:${env.PORT}/api/v1/health/live `);
      console.log(`  Health Ready: http://${env.HOST}:${env.PORT}/api/v1/health/ready`);
      console.log(`=======================================================`);
    });
  } catch (error) {
    console.error(`[Server] Failed to initialize server:`, error);
    process.exit(1);
  }
}

async function gracefulShutdown(signal: string): Promise<void> {
  console.log(`\n[Server] Received ${signal}. Starting graceful shutdown...`);

  if (reconciliationInterval) {
    clearInterval(reconciliationInterval);
  }

  if (server) {
    server.close(async () => {
      console.log(`[Server] HTTP server closed.`);
      try {
        await disconnectDB();
        console.log(`[Server] Graceful shutdown completed.`);
        process.exit(0);
      } catch (err) {
        console.error(`[Server] Error during database disconnect:`, err);
        process.exit(1);
      }
    });

    // Enforce shutdown timeout if connections linger
    setTimeout(() => {
      console.error(`[Server] Graceful shutdown timed out. Forcing exit.`);
      process.exit(1);
    }, 10000).unref();
  } else {
    process.exit(0);
  }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Uncaught exceptions and unhandled rejections
process.on('uncaughtException', (error) => {
  console.error(`[Server] Uncaught Exception:`, error);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error(`[Server] Unhandled Rejection:`, reason);
  process.exit(1);
});

// Launch server
startServer();

