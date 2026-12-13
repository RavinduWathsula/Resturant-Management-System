const { z } = require('zod');

const updateSettingsSchema = z.object({
  name: z.string().trim().min(2, 'Restaurant name is required').max(160),
  tagline: z.string().trim().max(255).optional().nullable(),
  logoUrl: z.string().trim().max(500).optional().nullable(),
  address: z.string().trim().max(255).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email('Invalid email').max(160).optional().nullable().or(z.literal('')),
  website: z.string().trim().max(255).optional().nullable(),
  currencyCode: z.string().trim().min(2).max(10).default('USD'),
  currencySymbol: z.string().trim().min(1).max(10).default('$'),
  taxRate: z.coerce.number().min(0).max(100),
  serviceChargeRate: z.coerce.number().min(0).max(100),
  receiptFooter: z.string().trim().max(255).optional().nullable(),
  openingHoursJson: z.record(z.any()).optional().nullable(),
});

module.exports = { updateSettingsSchema };
