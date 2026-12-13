const { z } = require('zod');

const updateTicketStatusSchema = z.object({
  status: z.enum(['QUEUED', 'ACCEPTED', 'PREPARING', 'READY', 'BUMPED']),
});

const updateTicketItemStatusSchema = z.object({
  status: z.enum(['PENDING', 'PREPARING', 'READY']),
});

const reportIssueSchema = z.object({
  ticketId: z.coerce.number().int().positive().optional().nullable(),
  issueType: z.enum(['UNAVAILABLE_INGREDIENT', 'PREPARATION_ISSUE']),
  menuItemId: z.coerce.number().int().positive().optional().nullable(),
  markSoldOut: z.boolean().optional().default(false),
  message: z.string().trim().min(3, 'Please describe the issue').max(255),
});

module.exports = {
  updateTicketStatusSchema,
  updateTicketItemStatusSchema,
  reportIssueSchema,
};
