import { Router } from 'express';
import { userController } from '../controllers/user.controller.js';
import { authenticateToken } from '../middlewares/auth.middleware.js';
import { verifyCsrfToken } from '../middlewares/csrf.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { UpdateUserSchema } from '../schemas/user.schema.js';

export const userRouter = Router();

// Leaderboard: /api/v1/users/leaderboard
userRouter.get('/leaderboard', authenticateToken, userController.getLeaderboard);

// Update permitted user fields (protected against CSRF)
userRouter.patch(
  '/me',
  authenticateToken,
  verifyCsrfToken,
  validateBody(UpdateUserSchema),
  userController.updateMe
);

