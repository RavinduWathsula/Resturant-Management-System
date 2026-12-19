const { z } = require('zod');

const publicReservationSchema = z.object({
  customerName: z.string().trim().min(2, 'Enter your full name').max(120),
  customerPhone: z.string().trim().min(6, 'Enter a valid phone number').max(30).refine(
    (value) => {
      const digits = value.replace(/\D/g, '');
      return /^[+\d][\d\s().-]*$/.test(value) && digits.length >= 9 && digits.length <= 15;
    },
    'Enter a valid phone number'
  ),
  customerEmail: z.string().trim().email('Enter a valid email address').max(160),
  partySize: z.coerce.number().int().min(1, 'Select at least one guest').max(60),
  reservationTime: z.string().datetime({ offset: true }).refine(
    (value) => new Date(value).getTime() > Date.now(),
    'Choose a future date and time'
  ),
  specialRequests: z.string().trim().max(255, 'Keep requests under 255 characters').optional().default(''),
});

module.exports = { publicReservationSchema };
