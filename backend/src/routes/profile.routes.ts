import { Router } from 'express';
import { userController } from '../controllers/user.controller.js';
import { resumeController } from '../controllers/resume.controller.js';
import { authenticateToken } from '../middlewares/auth.middleware.js';
import { verifyCsrfToken } from '../middlewares/csrf.middleware.js';
import { resumeUploadMiddleware } from '../middlewares/upload.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { UpdateProfileSchema, ConfirmOnboardingSchema } from '../schemas/user.schema.js';

export const profileRouter = Router();

// Retrieve candidate profile
profileRouter.get('/', authenticateToken, userController.getProfile);

// Fast onboarding status check
profileRouter.get('/onboarding/status', authenticateToken, userController.getOnboardingStatus);

// Explicitly confirm candidate profile & complete onboarding
profileRouter.post(
  '/onboarding/confirm',
  authenticateToken,
  verifyCsrfToken,
  validateBody(ConfirmOnboardingSchema),
  userController.confirmOnboarding
);

// Update candidate profile (protected against CSRF)
profileRouter.put(
  '/',
  authenticateToken,
  verifyCsrfToken,
  validateBody(UpdateProfileSchema),
  userController.updateProfile
);

// Upload candidate resume (PDF, max 2MB, protected against CSRF)
profileRouter.post(
  '/resume',
  authenticateToken,
  verifyCsrfToken,
  resumeUploadMiddleware,
  resumeController.uploadResume
);

// Delete candidate's uploaded resume
profileRouter.delete(
  '/resume',
  authenticateToken,
  verifyCsrfToken,
  resumeController.deleteResume
);
