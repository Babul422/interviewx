import { z } from 'zod';

export const PhoneStartSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{1,14}$/, 'Phone must be in international E.164 format (+91...)')
});

export const PhoneVerifySchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{1,14}$/, 'Phone must be in international E.164 format (+91...)'),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Verification code must be a 6-digit number')
});

export type PhoneStartInput = z.infer<typeof PhoneStartSchema>;
export type PhoneVerifyInput = z.infer<typeof PhoneVerifySchema>;

