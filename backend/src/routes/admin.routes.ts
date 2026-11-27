import { Router } from 'express';
import { adminQuestionController } from '../controllers/adminQuestion.controller.js';
import { authenticateToken, requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();

// Enforce authentication and administrative privilege for all admin question endpoints
router.use(authenticateToken);
router.use(requireAdmin);

router.get('/questions', adminQuestionController.getQuestions.bind(adminQuestionController));
router.get('/questions/:id', adminQuestionController.getQuestionById.bind(adminQuestionController));
router.post('/questions', adminQuestionController.createQuestion.bind(adminQuestionController));
router.put('/questions/:id', adminQuestionController.updateQuestion.bind(adminQuestionController));
router.delete('/questions/:id', adminQuestionController.deleteQuestion.bind(adminQuestionController));
router.post('/questions/seed', adminQuestionController.seedQuestions.bind(adminQuestionController));

export const adminRoutes = router;

