import { z } from 'zod';

export const GoogleOneTapSchema = z.object({
  credential: z.string().min(1, 'Google ID token credential is required'),
  nonce: z.string().optional()
});

export const OAuthCallbackQuerySchema = z.object({
  code: z.string().optional(),
  state: z.string().optional(),
  error: z.string().optional(),
  error_description: z.string().optional()
});

export type GoogleOneTapInput = z.infer<typeof GoogleOneTapSchema>;
export type OAuthCallbackQuery = z.infer<typeof OAuthCallbackQuerySchema>;
