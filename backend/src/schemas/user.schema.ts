import { z } from 'zod';

export const WorkExperienceSchema = z.object({
  title: z.string().trim().min(1, 'Job title is required').max(100),
  company: z.string().trim().min(1, 'Company name is required').max(100),
  duration: z.string().trim().max(100).optional(),
  description: z.string().trim().max(2000).optional(),
  isInternship: z.boolean().default(false)
});

export const ProjectSchema = z.object({
  title: z.string().trim().min(1, 'Project title is required').max(100),
  description: z.string().trim().max(2000).optional(),
  techStack: z.array(z.string().trim().max(50)).max(30).optional().default([]),
  liveUrl: z.string().trim().url('Invalid URL').max(300).optional().or(z.literal('')),
  githubUrl: z.string().trim().url('Invalid URL').max(300).optional().or(z.literal(''))
});

export const CertificationSchema = z.object({
  name: z.string().trim().min(1, 'Certification name is required').max(150),
  issuer: z.string().trim().max(100).optional(),
  year: z.number().int().min(1980).max(2100).optional()
});

export const UpdateUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
  givenName: z.string().trim().max(50).optional(),
  showOnLeaderboard: z.boolean().optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{1,14}$/, 'Phone must be in international E.164 format (+91...)')
    .optional()
});

export const UpdateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100).optional(),
  college: z.string().trim().max(200).optional(),
  degree: z.string().trim().max(150).optional(),
  graduationYear: z.number().int().min(2000).max(2100).optional().nullable(),
  experienceYears: z.number().min(0).max(50).optional(),
  skills: z.array(z.string().trim().max(50)).max(50).optional(),
  workExperience: z.array(WorkExperienceSchema).max(20).optional(),
  projects: z.array(ProjectSchema).max(20).optional(),
  certifications: z.array(CertificationSchema).max(20).optional(),
  targetRoles: z.array(z.string().trim().min(1)).max(10).optional()
});

export const ConfirmOnboardingSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  college: z.string().trim().max(200).optional().default(''),
  degree: z.string().trim().max(150).optional().default(''),
  graduationYear: z.number().int().min(2000).max(2100).optional().nullable(),
  experienceYears: z.number().min(0).max(50).default(0),
  skills: z.array(z.string().trim().max(50)).max(50).default([]),
  workExperience: z.array(WorkExperienceSchema).max(20).default([]),
  projects: z.array(ProjectSchema).max(20).default([]),
  certifications: z.array(CertificationSchema).max(20).default([]),
  targetRoles: z.array(z.string().trim().min(1)).min(1, 'Please specify at least one target role').max(10)
});

export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
export type ConfirmOnboardingInput = z.infer<typeof ConfirmOnboardingSchema>;
export type WorkExperienceInput = z.infer<typeof WorkExperienceSchema>;
export type ProjectInput = z.infer<typeof ProjectSchema>;
export type CertificationInput = z.infer<typeof CertificationSchema>;

