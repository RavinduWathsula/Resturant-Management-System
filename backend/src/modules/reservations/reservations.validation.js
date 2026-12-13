const { z } = require('zod');

const RESERVATION_STATUS_ENUM = z.enum([
  'PENDING',
  'CONFIRMED',
  'SEATED',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
]);

const createReservationSchema = z.object({
  tableId: z.coerce.number().int().positive().optional().nullable(),
  customerName: z.string().trim().min(2, 'Customer name is required').max(120),
  customerPhone: z.string().trim().min(6, 'Valid phone number is required').max(30),
  customerEmail: z.string().trim().email('Invalid email').max(160).optional().nullable().or(z.literal('')),
  partySize: z.coerce.number().int().min(1, 'At least 1 guest is required').max(60),
  reservationTime: z.string().min(1, 'Reservation date and time is required'),
  durationMins: z.coerce.number().int().min(30).max(360).default(90),
  status: z.enum(['PENDING', 'CONFIRMED']).default('CONFIRMED'),
  specialRequests: z.string().trim().max(255).optional().nullable(),
});

const updateReservationSchema = z.object({
  tableId: z.coerce.number().int().positive().optional().nullable(),
  customerName: z.string().trim().min(2).max(120).optional(),
  customerPhone: z.string().trim().min(6).max(30).optional(),
  customerEmail: z.string().trim().email().max(160).optional().nullable().or(z.literal('')),
  partySize: z.coerce.number().int().min(1).max(60).optional(),
  reservationTime: z.string().optional(),
  durationMins: z.coerce.number().int().min(30).max(360).optional(),
  status: RESERVATION_STATUS_ENUM.optional(),
  specialRequests: z.string().trim().max(255).optional().nullable(),
});

const updateReservationStatusSchema = z.object({
  status: RESERVATION_STATUS_ENUM,
  tableId: z.coerce.number().int().positive().optional().nullable(),
});

module.exports = {
  RESERVATION_STATUS_ENUM,
  createReservationSchema,
  updateReservationSchema,
  updateReservationStatusSchema,
};
