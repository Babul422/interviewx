import { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { InterviewSession } from '../models/InterviewSession.js';
import { TranscriptTurn } from '../models/TranscriptTurn.js';
import { User } from '../models/User.js';
import { Profile } from '../models/Profile.js';
import { NotFoundError, ConflictError, ForbiddenError } from '../errors/AppError.js';
import { TranscriptTurnInput } from '../schemas/internal.schema.js';

export class InternalController {
  /**
   * GET /api/v1/internal/sessions/:id/context
   * Returns sanitized, grounded candidate context to the AI Agent worker.
   * STRICT SECURITY: Zero candidate PII (email, phone, auth tokens, database user ID).
   * CONSENT TRANSPARENCY: Explicitly returns actual persisted consent status and timestamp.
   */
  public async getSessionContext(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const sessionId = new Types.ObjectId(req.params.id);

      const session = await InterviewSession.findById(sessionId);
      if (!session) {
        throw new NotFoundError(`Interview session ${req.params.id} not found.`);
      }

      if (session.status === 'completed' || session.status === 'abandoned' || session.status === 'failed') {
        throw new ConflictError(`Interview session ${req.params.id} has already concluded (status: ${session.status}).`);
      }

      // Fetch user profile to extract verified skills and roles
      const user = await User.findById(session.userId);
      const profile = await Profile.findOne({ userId: session.userId });

      // Build sanitized context strictly bounded to verified resume skills
      res.status(200).json({
        sessionId: session._id.toString(),
        companyId: session.companyId,
        roundType: session.roundType,
        difficulty: session.difficulty,
        language: session.language,
        interviewerPersona: session.interviewerPersona,
        candidate: {
          givenName: user?.givenName || user?.fullName?.split(' ')[0] || 'Candidate',
          targetRoles: profile?.targetRoles || [],
          // Skill provenance separation:
          // 1. Raw resume-extracted skills
          resumeExtractedSkills: profile?.resume?.extractedSkills || [],
          // 2. Candidate-confirmed/declared skills
          declaredSkills: profile?.skills || [],
          // 3. Independently evaluated/verified skills (tested with passing score)
          independentlyVerifiedSkills: (profile?.skillsProgress || [])
            .filter((sp) => sp.score >= 80 || sp.tier === 'verified')
            .map((sp) => sp.name),
          // Backward-compatible alias for agent runner
          verifiedSkills: profile?.skills?.length ? profile.skills : profile?.resume?.extractedSkills || []
        },
        transcriptConsent: session.transcriptConsent === true,
        transcriptConsentAt: session.transcriptConsentAt ? session.transcriptConsentAt.toISOString() : null
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/internal/sessions/:id/transcript
   * Persists finalized conversational turns from the AI Agent worker into the dedicated TranscriptTurn collection.
   *
   * STRICT CONSENT ENFORCEMENT:
   * - If candidate transcript consent is absent/false, rejects immediately with 403 Forbidden without storing content.
   *
   * STRICT IDEMPOTENCY & SEQUENCE INTEGRITY:
   * - Same turnId and identical payload: return 200 with 'duplicate_ignored'.
   * - Same sequence and identical existing turn: return 200 with 'duplicate_ignored'.
   * - Same sequence but different turnId or different content: return 409 Conflict.
   * - Same turnId with conflicting payload: return 409 Conflict.
   * - Backed by unique MongoDB compound indexes ({ sessionId, turnId } & { sessionId, seq }) for atomic concurrency defense.
   */
  public async recordTranscriptTurn(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const sessionId = new Types.ObjectId(req.params.id);
      const turnInput = req.body as TranscriptTurnInput;

      const session = await InterviewSession.findById(sessionId);
      if (!session) {
        throw new NotFoundError(`Interview session ${req.params.id} not found.`);
      }

      if (session.status === 'completed' || session.status === 'abandoned' || session.status === 'failed') {
        throw new ConflictError(`Cannot record transcript for concluded session (status: ${session.status}).`);
      }

      // 1. Strict Consent Verification: Reject persistence if consent was not explicitly granted
      if (!session.transcriptConsent) {
        throw new ForbiddenError(
          'Candidate has not granted transcript recording consent for this session.'
        );
      }

      // 2. Application-Level Pre-Checks for Idempotency and Conflict Detection

      // Check for existing document by turnId
      const existingByTurnId = await TranscriptTurn.findOne({
        sessionId: session._id,
        turnId: turnInput.turnId
      });

      if (existingByTurnId) {
        const isIdentical =
          existingByTurnId.seq === turnInput.seq &&
          existingByTurnId.speaker === turnInput.speaker &&
          existingByTurnId.text === turnInput.text;

        if (isIdentical) {
          res.status(200).json({
            status: 'duplicate_ignored',
            sessionId: session._id.toString(),
            turnId: turnInput.turnId,
            seq: turnInput.seq,
            message: 'Turn has already been recorded'
          });
          return;
        }

        throw new ConflictError(
          `Conflicting payload for turnId ${turnInput.turnId}: sequence, speaker, or content mismatch.`
        );
      }

      // Check for existing document by sequence
      const existingBySeq = await TranscriptTurn.findOne({
        sessionId: session._id,
        seq: turnInput.seq
      });

      if (existingBySeq) {
        const isIdentical =
          existingBySeq.turnId === turnInput.turnId &&
          existingBySeq.speaker === turnInput.speaker &&
          existingBySeq.text === turnInput.text;

        if (isIdentical) {
          res.status(200).json({
            status: 'duplicate_ignored',
            sessionId: session._id.toString(),
            turnId: turnInput.turnId,
            seq: turnInput.seq,
            message: 'Turn has already been recorded'
          });
          return;
        }

        throw new ConflictError(
          `Conflicting transcript turn for sequence ${turnInput.seq}: turnId, speaker, or content mismatch.`
        );
      }

      // 3. Atomic Database Insertion with 30-Day TTL Index on the TranscriptTurn Document
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30-day TTL for transcript turns
      const parsedTimestamp = turnInput.timestamp ? new Date(turnInput.timestamp) : new Date();

      try {
        await TranscriptTurn.create({
          sessionId: session._id,
          turnId: turnInput.turnId,
          seq: turnInput.seq,
          speaker: turnInput.speaker,
          text: turnInput.text,
          timestamp: parsedTimestamp,
          latencyMs: turnInput.latencyMs,
          expiresAt
        });
      } catch (dbErr: any) {
        // Handle race conditions where a concurrent request collided with unique compound indexes
        if (dbErr.code === 11000) {
          const conflictTurn = await TranscriptTurn.findOne({
            sessionId: session._id,
            $or: [{ turnId: turnInput.turnId }, { seq: turnInput.seq }]
          });

          if (conflictTurn) {
            const isIdentical =
              conflictTurn.turnId === turnInput.turnId &&
              conflictTurn.seq === turnInput.seq &&
              conflictTurn.speaker === turnInput.speaker &&
              conflictTurn.text === turnInput.text;

            if (isIdentical) {
              res.status(200).json({
                status: 'duplicate_ignored',
                sessionId: session._id.toString(),
                turnId: turnInput.turnId,
                seq: turnInput.seq,
                message: 'Turn has already been recorded'
              });
              return;
            }
          }

          throw new ConflictError(
            `Concurrent transcript turn conflict detected for session ${session._id} at sequence ${turnInput.seq}.`
          );
        }
        throw dbErr;
      }

      // 4. Update session operational state (does NOT touch transcript turns or risk session TTL deletion)
      await InterviewSession.updateOne(
        { _id: session._id },
        {
          $set: {
            status: session.status === 'created' ? 'active' : session.status,
            agentDispatchStatus:
              session.agentDispatchStatus === 'dispatched' || session.agentDispatchStatus === 'pending'
                ? 'joined'
                : session.agentDispatchStatus,
            ...(session.status === 'created' ? { startedAt: session.startedAt || new Date() } : {})
          },
          $inc: { turnsCount: 1 }
        }
      );

      res.status(201).json({
        status: 'recorded',
        sessionId: session._id.toString(),
        turnId: turnInput.turnId,
        seq: turnInput.seq
      });
    } catch (error) {
      next(error);
    }
  }
}

export const internalController = new InternalController();
