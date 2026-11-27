import { z } from 'zod';
import dotenv from 'dotenv';

// Load .env in non-production environments
if (process.env.NODE_ENV !== 'production') {
  dotenv.config();
}

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    HOST: z.string().default('0.0.0.0'),
    MONGODB_URI: z
      .string()
      .min(1, 'MONGODB_URI is required')
      .refine(
        (val) => val.startsWith('mongodb://') || val.startsWith('mongodb+srv://'),
        { message: 'MONGODB_URI must start with mongodb:// or mongodb+srv://' }
      ),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    COOKIE_SECRET: z
      .string()
      .min(16, 'COOKIE_SECRET must be at least 16 characters')
      .default('development_cookie_secret_at_least_32_characters_long'),
    INTERNAL_SERVICE_SECRET: z.string().optional().default('default_internal_secret'),

    // Google OAuth 2.0 Configuration
    GOOGLE_CLIENT_ID: z.string().min(1, 'GOOGLE_CLIENT_ID is required').default('mock-google-client-id.apps.googleusercontent.com'),
    GOOGLE_CLIENT_SECRET: z.string().min(1, 'GOOGLE_CLIENT_SECRET is required').default('mock-google-client-secret'),
    GOOGLE_REDIRECT_URI: z.string().url().default('http://localhost:5000/api/v1/auth/google/callback'),
    FRONTEND_URL: z.string().url().default('http://localhost:5173'),

    // Auth0 Migration Configuration (Dual-Provider Architecture)
    AUTH0_DOMAIN: z.string().optional().default('dev-interviewx.us.auth0.com'),
    AUTH0_CLIENT_ID: z.string().optional().default('mock-auth0-client-id'),
    AUTH0_CLIENT_SECRET: z.string().optional().default('mock-auth0-client-secret'),
    AUTH0_AUDIENCE: z.string().optional().default('https://api.interviewx.ai'),

    // OTP & File Upload Configuration
    OTP_SECRET: z.string().min(16).default('development_otp_secret_key_minimum_32_characters_long'),
    UPLOAD_DIR: z.string().default('uploads/resumes'),

    // LiveKit WebRTC Configuration
    LIVEKIT_URL: z.string().url().default('http://localhost:7880'),
    LIVEKIT_API_KEY: z.string().min(4).default('devkey'),
    LIVEKIT_API_SECRET: z.string().min(32).default('development_livekit_secret_at_least_32_chars_long'),
    LIVEKIT_WEBHOOK_URL: z.string().url().default('http://localhost:5001/api/v1/webhooks/livekit')
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (
        data.GOOGLE_CLIENT_ID.startsWith('mock-') ||
        data.GOOGLE_CLIENT_ID === 'mock-google-client-id.apps.googleusercontent.com'
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['GOOGLE_CLIENT_ID'],
          message: 'Default placeholder GOOGLE_CLIENT_ID is not permitted in production'
        });
      }
      if (
        data.GOOGLE_CLIENT_SECRET.startsWith('mock-') ||
        data.GOOGLE_CLIENT_SECRET === 'mock-google-client-secret'
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['GOOGLE_CLIENT_SECRET'],
          message: 'Default placeholder GOOGLE_CLIENT_SECRET is not permitted in production'
        });
      }
      if (data.COOKIE_SECRET === 'development_cookie_secret_at_least_32_characters_long') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['COOKIE_SECRET'],
          message: 'Default development COOKIE_SECRET is not permitted in production'
        });
      }
      if (data.OTP_SECRET === 'development_otp_secret_key_minimum_32_characters_long') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['OTP_SECRET'],
          message: 'Default development OTP_SECRET is not permitted in production'
        });
      }
      if (data.LIVEKIT_API_KEY === 'devkey') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['LIVEKIT_API_KEY'],
          message: 'Default development LIVEKIT_API_KEY is not permitted in production'
        });
      }
      if (data.LIVEKIT_API_SECRET === 'development_livekit_secret_at_least_32_chars_long') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['LIVEKIT_API_SECRET'],
          message: 'Default development LIVEKIT_API_SECRET is not permitted in production'
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Validates a custom or process environment object against the Zod schema.
 */
export function validateEnv(customEnv?: Record<string, unknown>): Env {
  const envToValidate = customEnv || process.env;
  const result = envSchema.safeParse(envToValidate);

  if (!result.success) {
    const formattedErrors = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join(', ');
    throw new Error(`Environment validation failed: ${formattedErrors}`);
  }

  return result.data;
}

// In test environment, provide safe fallback MONGODB_URI if not supplied so imports don't fail before tests spin up memory server
export const env: Env = validateEnv({
  ...process.env,
  MONGODB_URI:
    process.env.MONGODB_URI ||
    (process.env.NODE_ENV === 'test'
      ? 'mongodb://127.0.0.1:27017/ai_interview_test_db'
      : process.env.MONGODB_URI)
});
