import { z } from 'zod';

export const SessionIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, 'Session ID must be a valid 24-character MongoDB ObjectId')
});

export const TranscriptTurnSchema = z.object({
  turnId: z
    .string()
    .trim()
    .uuid('turnId must be a valid UUIDv4'),
  seq: z
    .number()
    .int('seq must be an integer')
    .nonnegative('seq must be greater than or equal to 0'),
  speaker: z.enum(['candidate', 'interviewer'], {
    message: "speaker must be either 'candidate' or 'interviewer'"
  }),
  text: z
    .string()
    .trim()
    .min(1, 'Transcript turn text cannot be empty')
    .max(10000, 'Transcript turn text cannot exceed 10000 characters'),
  timestamp: z
    .string()
    .datetime({ message: 'timestamp must be a valid ISO 8601 string' })
    .optional(),
  latencyMs: z
    .number()
    .nonnegative('latencyMs must be non-negative')
    .optional()
});

export type TranscriptTurnInput = z.infer<typeof TranscriptTurnSchema>;

