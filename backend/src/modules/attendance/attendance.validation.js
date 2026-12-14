const { z } = require('zod');

const createShiftSchema = z.object({
  name: z.string().trim().min(2, 'Shift name is required').max(80),
  shiftType: z.enum(['MORNING', 'EVENING', 'NIGHT', 'CUSTOM']).default('CUSTOM'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
});

const assignShiftSchema = z.object({
  employeeId: z.coerce.number().int().positive('Employee is required'),
  shiftId: z.coerce.number().int().positive('Shift is required'),
  shiftDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  notes: z.string().trim().max(255).optional().nullable(),
});

const requestShiftChangeSchema = z.object({
  employeeShiftId: z.coerce.number().int().positive().optional().nullable(),
  requestedShiftId: z.coerce.number().int().positive('Target shift is required'),
  requestedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  reason: z.string().trim().min(3, 'Reason is required').max(255),
});

const requestCorrectionSchema = z.object({
  attendanceId: z.coerce.number().int().positive('Attendance record is required'),
  requestedClockIn: z.string().optional().nullable(),
  requestedClockOut: z.string().optional().nullable(),
  reason: z.string().trim().min(3, 'Reason is required').max(255),
});

const applyLeaveSchema = z.object({
  leaveType: z.enum(['ANNUAL', 'SICK', 'CASUAL', 'UNPAID', 'EMERGENCY']),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  reason: z.string().trim().min(3, 'Reason is required').max(255),
});

const reviewDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
});

module.exports = {
  createShiftSchema,
  assignShiftSchema,
  requestShiftChangeSchema,
  requestCorrectionSchema,
  applyLeaveSchema,
  reviewDecisionSchema,
};
