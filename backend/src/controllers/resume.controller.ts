import { Request, Response, NextFunction } from 'express';
import { Profile } from '../models/Profile.js';
import { resumeService, ExtractedResumeData } from '../services/resume.service.js';
import { BadRequestError } from '../errors/AppError.js';

export class ResumeController {
  /**
   * POST /api/v1/profile/resume
   * Uploads PDF resume, extracts skills, and updates profile.
   * Partial/failed uploads are cleaned up automatically.
   */
  public async uploadResume(req: Request, res: Response, next: NextFunction): Promise<void> {
    let newResumeData: ExtractedResumeData | null = null;
    try {
      if (!req.file) {
        throw new BadRequestError('No resume file uploaded');
      }

      const userId = req.user!._id;
      let profile = await Profile.findOne({ userId });
      if (!profile) {
        profile = new Profile({ userId });
      }

      // Record prior file path for safe cleanup ONLY after DB save succeeds
      const oldStoragePath = (profile.resume as { storagePath?: string } | undefined)?.storagePath;

      // Process new resume
      newResumeData = await resumeService.processResume(
        req.file.buffer,
        req.file.originalname,
        profile.experienceYears
      );

      profile.resume = {
        storagePath: newResumeData.storagePath,
        filename: newResumeData.filename,
        sizeBytes: newResumeData.sizeBytes,
        extractedSkills: newResumeData.extractedSkills,
        isExperienced: newResumeData.isExperienced,
        uploadedAt: newResumeData.uploadedAt
      };
      profile.extractedDraft = newResumeData.draft;
      await profile.save();

      // Clean up previous resume file from storage ONLY after new record is safely saved
      if (oldStoragePath && oldStoragePath !== newResumeData.storagePath) {
        await resumeService.removeFile(oldStoragePath);
      }

      res.status(200).json({
        filename: newResumeData.filename,
        sizeBytes: newResumeData.sizeBytes,
        extractedSkills: newResumeData.extractedSkills,
        isExperienced: newResumeData.isExperienced,
        uploadedAt: newResumeData.uploadedAt,
        draft: newResumeData.draft
      });
    } catch (error) {
      // Clean up orphaned file on disk if save failed
      if (newResumeData?.storagePath) {
        await resumeService.removeFile(newResumeData.storagePath);
      }
      next(error);
    }
  }

  /**
   * DELETE /api/v1/profile/resume
   * Deletes candidate's own resume from storage and database.
   */
  public async deleteResume(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!._id;
      const profile = await Profile.findOne({ userId });
      const oldStoragePath = (profile?.resume as { storagePath?: string } | undefined)?.storagePath;

      // Update database record first
      await Profile.updateOne({ userId }, { $unset: { resume: 1, extractedDraft: 1 } });

      // Clean up file on disk
      if (oldStoragePath) {
        await resumeService.removeFile(oldStoragePath);
      }

      res.status(200).json({ success: true, message: 'Resume deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
}

export const resumeController = new ResumeController();
