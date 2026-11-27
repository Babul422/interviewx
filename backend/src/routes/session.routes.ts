import { Router } from 'express';
import { sessionController } from '../controllers/session.controller.js';
import { authenticateToken } from '../middlewares/auth.middleware.js';
import { verifyCsrfToken } from '../middlewares/csrf.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { sessionStartSchema } from '../schemas/session.schema.js';

const router = Router();

// All interview session routes require authenticated session
router.use(authenticateToken);

router.post('/start', verifyCsrfToken, validateBody(sessionStartSchema), sessionController.startSession.bind(sessionController));
router.get('/', sessionController.getSessions.bind(sessionController));
router.get('/:id', sessionController.getSessionById.bind(sessionController));

// Code execution & submission endpoints
router.post('/:id/run-code', sessionController.runCode.bind(sessionController));
router.post('/:id/submit-code', sessionController.submitCode.bind(sessionController));
router.put('/:id/code', sessionController.saveDraftCode.bind(sessionController));

// Lifecycle stage & progression endpoints
router.post('/:id/stage', sessionController.transitionStage.bind(sessionController));
router.post('/:id/transition-stage', sessionController.transitionStage.bind(sessionController));
router.post('/:id/next-question', sessionController.advanceQuestion.bind(sessionController));
router.post('/:id/complete', sessionController.completeSession.bind(sessionController));
router.post('/:id/conclude', sessionController.completeSession.bind(sessionController));
router.get('/:id/feedback', sessionController.getFeedback.bind(sessionController));

// Compatibility alias for reference /api/run-tests
router.post('/run-tests', (req: any, res, next) => {
  if (req.body && req.body.sessionId) {
    req.params = { ...req.params, id: req.body.sessionId };
    return sessionController.runCode(req, res, next);
  }
  return next();
});

export const sessionRoutes = router;
