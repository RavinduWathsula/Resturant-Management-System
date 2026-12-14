const { z } = require('zod');

const updateSettingsSchema = z.object({
  name: z.string().trim().min(2, 'Restaurant name is required').max(160),
  tagline: z.string().trim().max(255).optional().nullable(),
  logoUrl: z.string().trim().max(500).optional().nullable(),
  logoDataUrl: z.string().max(4_000_000).optional().nullable(),
  address: z.string().trim().max(255).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email('Invalid email').max(160).optional().nullable().or(z.literal('')),
  website: z.string().trim().max(255).optional().nullable(),
  timezone: z.string().trim().min(3).max(60).default('Asia/Colombo'),
  currencyCode: z.string().trim().min(2).max(10).default('LKR'),
  currencySymbol: z.string().trim().min(1).max(10).default('Rs.'),
  taxRate: z.coerce.number().min(0).max(100),
  serviceChargeRate: z.coerce.number().min(0).max(100),
  stockConsumptionTrigger: z.enum(['CONFIRMED', 'PREPARING', 'READY', 'COMPLETED']).default('CONFIRMED'),
  orderNumberPrefix: z.string().trim().min(1).max(16).default('ORD'),
  receiptNumberPrefix: z.string().trim().min(1).max(16).default('RCP'),
  receiptHeader: z.string().trim().max(255).optional().nullable(),
  receiptFooter: z.string().trim().max(255).optional().nullable(),
  defaultReservationDuration: z.coerce.number().int().min(30).max(480).default(90),
  kitchenStationsJson: z.record(z.any()).optional().nullable(),
  notificationSettingsJson: z.record(z.any()).optional().nullable(),
  openingHoursJson: z.record(z.any()).optional().nullable(),
});

const updatePreferencesSchema = z.object({
  compactTables: z.boolean().optional(),
  soundAlerts: z.boolean().optional(),
  desktopToasts: z.boolean().optional(),
  defaultLandingPage: z.string().trim().max(80).optional(),
});

module.exports = { updateSettingsSchema, updatePreferencesSchema };
