const { z } = require('zod');

const NOTIFICATION_TYPES = [
  'NEW_ORDER',
  'ORDER_ACCEPTED',
  'FOOD_READY',
  'ORDER_DELAYED',
  'RESERVATION_RECEIVED',
  'RESERVATION_CANCELLED',
  'LOW_INVENTORY',
  'PURCHASE_RECEIVED',
  'SHIFT_REMINDER',
  'LEAVE_APPROVAL',
  'LEAVE_REJECTION',
  'MANAGER_ANNOUNCEMENT',
];

const announcementSchema = z.object({
  title: z.string().trim().min(2).max(160),
  message: z.string().trim().min(3).max(1000),
  targetRoles: z.array(z.string().trim().min(1)).optional(),
  linkUrl: z.string().trim().max(255).optional().nullable(),
});

module.exports = {
  NOTIFICATION_TYPES,
  announcementSchema,
};
