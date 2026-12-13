const { z } = require('zod');

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Must include an uppercase letter')
  .regex(/[a-z]/, 'Must include a lowercase letter')
  .regex(/[0-9]/, 'Must include a number');

const createStaffSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(80)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens')
    .toLowerCase()
    .optional()
    .nullable()
    .or(z.literal('')),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: strongPassword,
  roleId: z.coerce.number().int().positive('Role is required'),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  position: z.string().trim().max(100).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(255).optional().nullable(),
  hireDate: z.string().optional().nullable(),
  salary: z.coerce.number().min(0).optional(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT']).default('FULL_TIME'),
  emergencyContact: z.string().trim().max(120).optional().nullable(),
});

const updateStaffSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(80)
    .regex(/^[a-zA-Z0-9._-]+$/)
    .toLowerCase()
    .optional()
    .nullable()
    .or(z.literal('')),
  roleId: z.coerce.number().int().positive().optional(),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  fullName: z.string().trim().min(2).max(120).optional(),
  position: z.string().trim().max(100).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(255).optional().nullable(),
  hireDate: z.string().optional().nullable(),
  salary: z.coerce.number().min(0).optional(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT']).optional(),
  status: z.enum(['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED']).optional(),
  emergencyContact: z.string().trim().max(120).optional().nullable(),
  isActive: z.boolean().optional(),
  password: strongPassword.optional().or(z.literal('')),
});

const resetPasswordSchema = z.object({
  newPassword: strongPassword,
});

const uploadAvatarSchema = z.object({
  dataUrl: z
    .string()
    .regex(/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/, 'Only PNG, JPG, or WEBP images are supported'),
});

module.exports = {
  createStaffSchema,
  updateStaffSchema,
  resetPasswordSchema,
  uploadAvatarSchema,
};
