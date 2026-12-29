import { z } from 'zod';

/**
 * Password rules (kept identical to the browser-side rules in
 * client/src/lib/validation.js): 8-72 characters, at least one letter and
 * one digit. 72 is the bcrypt input limit, so longer passwords are refused
 * rather than silently truncated.
 */
export const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const emailSchema = z.string().trim().toLowerCase().max(254, 'Email is too long').pipe(z.email('Enter a valid email address'));

export const registerBodySchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: z.string().trim().min(1).max(120).optional(),
}).strict();

export const loginBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(72, 'Password is too long'),
}).strict();

export const forgotPasswordBodySchema = z.object({
  email: emailSchema,
  redirectTo: z.string().url().max(500).optional(),
}).strict();

export const resetPasswordBodySchema = z.object({
  accessToken: z.string().min(1, 'accessToken is required'),
  password: passwordSchema,
}).strict();

export const updateProfileBodySchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  avatarUrl: z.string().trim().url().max(2048).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'Send at least one of fullName or avatarUrl',
});
