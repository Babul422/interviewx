import { z } from 'zod';

export const sessionStartSchema = z.object({
  interviewMode: z.enum(['company', 'mixed']).optional().default('company'),
  companyId: z
    .string()
    .trim()
    .optional()
    .default('google'),
  targetRole: z
    .string()
    .trim()
    .optional()
    .default('general'),
  experienceLevel: z
    .enum(['entry', 'mid', 'senior', 'staff'])
    .optional()
    .default('mid'),
  roundType: z.enum(['dsa', 'resume', 'behavioral', 'system_design'], {
    error: 'Round type must be dsa, resume, behavioral, or system_design'
  }),
  difficulty: z.enum(['easy', 'medium', 'hard'], {
    error: 'Difficulty must be easy, medium, or hard'
  }),
  language: z.enum(['python', 'javascript', 'typescript', 'cpp', 'java'], {
    error: 'Language must be python, javascript, typescript, cpp, or java'
  }),
  durationMinutes: z.number().min(10).max(90).optional(),
  transcriptConsent: z.boolean().optional().default(false)
});

export type SessionStartInput = z.infer<typeof sessionStartSchema>;
