import { InterviewSession } from '../models/InterviewSession.js';
import { User } from '../models/User.js';

export class SessionReconciliationService {
  /**
   * Performs a safe, session-authoritative crash reconciliation sweep.
   * Finds expired reservations and releases held entitlements without risking double-refunds.
   */
  public async reconcileExpiredReservations(): Promise<{ reconciledCount: number }> {
    const now = new Date();
    let reconciledCount = 0;

    // 1. Find sessions with an expired reservation that were never settled
    const expiredSessions = await InterviewSession.find({
      entitlementStatus: 'reserved',
      reservationExpiresAt: { $lt: now },
      status: { $in: ['created', 'abandoned', 'failed'] }
    });

    for (const session of expiredSessions) {
      // Step A: Atomically transition session entitlementStatus from 'reserved' to 'released'
      const transitioned = await InterviewSession.findOneAndUpdate(
        {
          _id: session._id,
          entitlementStatus: 'reserved', // Strict precondition
          reservationExpiresAt: { $lt: now }
        },
        {
          $set: {
            entitlementStatus: 'released',
            status: 'abandoned',
            completedAt: now
          }
        },
        { new: true }
      );

      // If transition succeeded, idempotently restore user entitlement
      if (transitioned) {
        if (session.entitlementType === 'free_trial') {
          await User.updateOne(
            { _id: session.userId, activeSessionId: session._id },
            {
              $set: { freeInterviewStatus: 'available' },
              $unset: { activeSessionId: 1, reservationExpiresAt: 1 }
            }
          );
        } else if (session.entitlementType === 'credit') {
          await User.updateOne(
            { _id: session.userId, activeSessionId: session._id },
            {
              $inc: { credits: 1, reservedCredits: -1 },
              $unset: { activeSessionId: 1, reservationExpiresAt: 1 }
            }
          );
        }
        reconciledCount++;
      }
    }

    // 2. Secondary sweep: Self-heal users whose activeSessionId points to an already released session
    const orphanedUsers = await User.find({
      activeSessionId: { $exists: true, $ne: null },
      reservationExpiresAt: { $lt: now }
    });

    for (const u of orphanedUsers) {
      const referencedSession = await InterviewSession.findById(u.activeSessionId);
      if (!referencedSession || referencedSession.entitlementStatus === 'released' || referencedSession.status === 'completed') {
        if (u.freeInterviewStatus === 'reserved') {
          await User.updateOne(
            { _id: u._id },
            {
              $set: { freeInterviewStatus: 'available' },
              $unset: { activeSessionId: 1, reservationExpiresAt: 1 }
            }
          );
        } else if (u.reservedCredits > 0) {
          await User.updateOne(
            { _id: u._id },
            {
              $inc: { credits: u.reservedCredits, reservedCredits: -u.reservedCredits },
              $unset: { activeSessionId: 1, reservationExpiresAt: 1 }
            }
          );
        } else {
          await User.updateOne(
            { _id: u._id },
            { $unset: { activeSessionId: 1, reservationExpiresAt: 1 } }
          );
        }
      }
    }

    return { reconciledCount };
  }
}

export const sessionReconciliationService = new SessionReconciliationService();

