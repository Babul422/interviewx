import { Request, Response, NextFunction } from 'express';
import { User } from '../models/User.js';
import { Profile } from '../models/Profile.js';
import { UpdateUserInput, UpdateProfileInput, ConfirmOnboardingInput } from '../schemas/user.schema.js';
import { BadRequestError } from '../errors/AppError.js';

export class UserController {
  /**
   * GET /api/v1/users/leaderboard
   * Returns top candidates for competitive leaderboard display.
   */
  public async getLeaderboard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const topUsers = await User.find({ showOnLeaderboard: true, isBlocked: { $ne: true } })
        .sort({ points: -1, createdAt: 1 })
        .limit(10)
        .select('_id fullName givenName pictureUrl rankTier points');

      const leaderboard = topUsers.map((u, idx) => ({
        rank: idx + 1,
        id: u._id.toString(),
        name: u.fullName || u.givenName || 'Candidate',
        avatarUrl: u.pictureUrl,
        rankTier: u.rankTier,
        points: u.points,
        isCurrentUser: req.user ? u._id.equals(req.user._id) : false
      }));

      res.status(200).json({ leaderboard });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/v1/users/me
   * Updates allowed profile attributes for the authenticated user.
   */
  public async updateMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const updates = req.body as UpdateUserInput;

      if (updates.fullName !== undefined) {
        user.fullName = updates.fullName;
      }
      if (updates.givenName !== undefined) {
        user.givenName = updates.givenName;
      }
      if (updates.showOnLeaderboard !== undefined) {
        user.showOnLeaderboard = updates.showOnLeaderboard;
      }
      if (updates.phone !== undefined) {
        user.phone = updates.phone;
        // Changing phone resets verification
        user.phoneVerified = false;
      }

      await user.save();

      res.status(200).json({
        user: {
          id: user._id,
          email: user.email,
          emailVerified: user.emailVerified,
          fullName: user.fullName,
          givenName: user.givenName,
          pictureUrl: user.pictureUrl,
          phone: user.phone,
          phoneVerified: user.phoneVerified,
          rankTier: user.rankTier,
          points: user.points,
          credits: user.credits,
          showOnLeaderboard: user.showOnLeaderboard,
          lastLoginAt: user.lastLoginAt
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/profile
   * Returns candidate profile details, target roles, verified status, and resume metadata.
   */
  public async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!._id;
      let profile = await Profile.findOne({ userId });

      if (!profile) {
        profile = await Profile.create({
          userId,
          experienceYears: 0,
          targetRoles: [],
          skills: [],
          workExperience: [],
          projects: [],
          certifications: [],
          skillsProgress: []
        });
      }

      res.status(200).json({
        college: profile.college,
        degree: profile.degree,
        graduationYear: profile.graduationYear,
        experienceYears: profile.experienceYears,
        skills: profile.skills || [],
        workExperience: profile.workExperience || [],
        projects: profile.projects || [],
        certifications: profile.certifications || [],
        targetRoles: profile.targetRoles || [],
        resume: profile.resume,
        extractedDraft: profile.extractedDraft,
        skillsProgress: profile.skillsProgress || [],
        onboardingCompleted: profile.onboardingCompleted || req.user!.onboardingCompleted || false,
        onboardingConfirmedAt: profile.onboardingConfirmedAt
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/profile/onboarding/status
   * Fast status check for candidate onboarding verification.
   */
  public async getOnboardingStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!._id;
      const profile = await Profile.findOne({ userId });

      // Automatic bi-directional reconciliation to ensure consistent state
      if (profile?.onboardingCompleted && !req.user!.onboardingCompleted) {
        req.user!.onboardingCompleted = true;
        req.user!.onboardingCompletedAt = profile.onboardingConfirmedAt || new Date();
        await req.user!.save().catch(() => {});
      } else if (req.user!.onboardingCompleted && profile && !profile.onboardingCompleted) {
        profile.onboardingCompleted = true;
        profile.onboardingConfirmedAt = req.user!.onboardingCompletedAt || new Date();
        await profile.save().catch(() => {});
      }

      const hasResume = Boolean(profile?.resume && profile.resume.filename);
      const isCompleted = Boolean(req.user!.onboardingCompleted || profile?.onboardingCompleted);

      res.status(200).json({
        onboardingCompleted: isCompleted,
        hasResume,
        confirmedAt: profile?.onboardingConfirmedAt || req.user!.onboardingCompletedAt
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/profile/onboarding/confirm
   * Explicitly confirms candidate-reviewed profile information and unlocks platform access.
   */
  public async confirmOnboarding(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!._id;
      const body = req.body as ConfirmOnboardingInput;

      let profile = await Profile.findOne({ userId });
      if (!profile) {
        profile = new Profile({ userId });
      }

      // Enforce mandatory resume prerequisite before onboarding confirmation
      if (!profile.resume || !profile.resume.filename) {
        throw new BadRequestError('Mandatory resume upload must be completed before confirming candidate profile');
      }

      const confirmedTimestamp = new Date();

      // Persist candidate-confirmed profile information
      profile.college = body.college;
      profile.degree = body.degree;
      profile.graduationYear = body.graduationYear ?? undefined;
      profile.experienceYears = body.experienceYears;
      profile.skills = body.skills;
      profile.workExperience = body.workExperience;
      profile.projects = body.projects;
      profile.certifications = body.certifications;
      profile.targetRoles = body.targetRoles;
      profile.onboardingCompleted = true;
      profile.onboardingConfirmedAt = confirmedTimestamp;

      await profile.save();

      // Update User record with confirmed full name and onboarding status
      const user = req.user!;
      user.fullName = body.fullName;
      user.onboardingCompleted = true;
      user.onboardingCompletedAt = confirmedTimestamp;

      try {
        await user.save();
      } catch (userSaveErr) {
        // Standalone MongoDB compatibility: rollback profile flags if user update fails
        profile.onboardingCompleted = false;
        profile.onboardingConfirmedAt = undefined;
        await profile.save().catch(() => {});
        throw userSaveErr;
      }

      res.status(200).json({
        success: true,
        message: 'Candidate profile confirmed successfully. Onboarding completed.',
        onboardingCompleted: true,
        confirmedAt: confirmedTimestamp,
        profile: {
          fullName: user.fullName,
          college: profile.college,
          degree: profile.degree,
          graduationYear: profile.graduationYear,
          experienceYears: profile.experienceYears,
          skills: profile.skills,
          workExperience: profile.workExperience,
          projects: profile.projects,
          certifications: profile.certifications,
          targetRoles: profile.targetRoles,
          resume: profile.resume
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/v1/profile
   * Updates candidate profile information without resetting onboarding status.
   */
  public async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!._id;
      const updates = req.body as UpdateProfileInput;

      let profile = await Profile.findOne({ userId });
      if (!profile) {
        profile = new Profile({ userId });
      }

      if (updates.fullName !== undefined) {
        req.user!.fullName = updates.fullName;
        await req.user!.save();
      }
      if (updates.college !== undefined) {
        profile.college = updates.college;
      }
      if (updates.degree !== undefined) {
        profile.degree = updates.degree;
      }
      if (updates.graduationYear !== undefined) {
        profile.graduationYear = updates.graduationYear ?? undefined;
      }
      if (updates.experienceYears !== undefined) {
        profile.experienceYears = updates.experienceYears;
      }
      if (updates.skills !== undefined) {
        profile.skills = updates.skills;
      }
      if (updates.workExperience !== undefined) {
        profile.workExperience = updates.workExperience;
      }
      if (updates.projects !== undefined) {
        profile.projects = updates.projects;
      }
      if (updates.certifications !== undefined) {
        profile.certifications = updates.certifications;
      }
      if (updates.targetRoles !== undefined) {
        profile.targetRoles = updates.targetRoles;
      }

      await profile.save();

      res.status(200).json({
        fullName: req.user!.fullName,
        college: profile.college,
        degree: profile.degree,
        graduationYear: profile.graduationYear,
        experienceYears: profile.experienceYears,
        skills: profile.skills || [],
        workExperience: profile.workExperience || [],
        projects: profile.projects || [],
        certifications: profile.certifications || [],
        targetRoles: profile.targetRoles || [],
        resume: profile.resume,
        skillsProgress: profile.skillsProgress || [],
        onboardingCompleted: profile.onboardingCompleted || req.user!.onboardingCompleted || false
      });
    } catch (error) {
      next(error);
    }
  }
}

export const userController = new UserController();
