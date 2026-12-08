import { z } from 'zod';

/** Roles and tiers exactly as constrained by the `users` table. */
export const UserRoleSchema = z.enum(['client', 'coach']);
export const UserTierSchema = z.enum([
  'free',
  'pro_solo',
  'coach_free',
  'coach_pro',
  'coach_studio',
]);

/** Optional 10-digit Indian mobile number (used for coach WhatsApp deep-links). */
export const PhoneWhatsappSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

export const RegisterInputSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is too short').max(80),
    email: z.string().trim().toLowerCase().email('Invalid email').max(254),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    role: UserRoleSchema,
    phoneWhatsapp: PhoneWhatsappSchema.optional(),
  })
  .strict();

export const LoginInputSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Invalid email').max(254),
    password: z.string().min(1, 'Password is required').max(128),
  })
  .strict();

export const ChangePasswordInputSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(128),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
  })
  .strict();

export type UserRole = z.infer<typeof UserRoleSchema>;
export type UserTier = z.infer<typeof UserTierSchema>;
export type RegisterInput = z.infer<typeof RegisterInputSchema>;
export type LoginInput = z.infer<typeof LoginInputSchema>;
export type ChangePasswordInput = z.infer<typeof ChangePasswordInputSchema>;
