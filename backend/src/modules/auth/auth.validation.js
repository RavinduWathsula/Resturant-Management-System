const { z } = require('zod');

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Must contain at least one number');

const loginSchema = z
  .object({
    identifier: z.string().trim().min(1, 'Email or username is required').optional(),
    email: z.string().trim().email('Please enter a valid email address').toLowerCase().optional(),
    password: z.string().min(1, 'Password is required'),
    rememberMe: z.boolean().optional().default(true),
  })
  .refine((data) => Boolean(data.identifier || data.email), {
    message: 'Email or username is required',
    path: ['identifier'],
  })
  .transform((data) => ({
    identifier: (data.identifier || data.email || '').trim().toLowerCase(),
    password: data.password,
    rememberMe: data.rememberMe ?? true,
  }));

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: strongPassword,
});

const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(2, 'Please enter your email or username').toLowerCase(),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Valid reset token is required'),
  newPassword: strongPassword,
});

const updateProfileSchema = z.object({
  phone: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(255).optional().nullable(),
  emergencyContact: z.string().trim().max(120).optional().nullable(),
});

module.exports = {
  loginSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
};
