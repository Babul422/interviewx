import { Router, json } from 'express';
import { internalController } from '../controllers/internal.controller.js';
import { authenticateInternalService } from '../middlewares/internalAuth.middleware.js';
import { validateParams, validateBody } from '../middlewares/validate.middleware.js';
import { SessionIdParamSchema, TranscriptTurnSchema } from '../schemas/internal.schema.js';

export const internalRouter = Router();

// 1. Enforce strict 50kb payload limit for internal S2S routes
internalRouter.use(json({ limit: '50kb' }));

// 2. Enforce cryptographic secret, freshness timestamp, and nonce replay defense
internalRouter.use(authenticateInternalService);

// 3. GET /api/v1/internal/sessions/:id/context
internalRouter.get(
  '/sessions/:id/context',
  validateParams(SessionIdParamSchema),
  internalController.getSessionContext
);

// 4. POST /api/v1/internal/sessions/:id/transcript
internalRouter.post(
  '/sessions/:id/transcript',
  validateParams(SessionIdParamSchema),
  validateBody(TranscriptTurnSchema),
  internalController.recordTranscriptTurn
);

