const express = require('express');
const controller = require('./attendance.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission, requireAnyPermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const {
  createShiftSchema,
  assignShiftSchema,
  requestShiftChangeSchema,
  requestCorrectionSchema,
  applyLeaveSchema,
  reviewDecisionSchema,
} = require('./attendance.validation');

const router = express.Router();

router.use(authenticate);

// Self-service clock-in/out & personal status
router.get('/me', requireAnyPermission('attendance.self', 'attendance.view'), controller.getMyStatus);
router.post('/clock-in', requirePermission('attendance.self'), controller.clockIn);
router.post('/clock-out', requirePermission('attendance.self'), controller.clockOut);

// Attendance records & corrections
router.get('/', requireAnyPermission('attendance.self', 'attendance.view'), controller.listAttendance);
router.get('/corrections', requireAnyPermission('attendance.self', 'attendance.view'), controller.listCorrections);
router.post(
  '/corrections',
  requirePermission('attendance.self'),
  validate(requestCorrectionSchema),
  controller.requestCorrection
);
router.patch(
  '/corrections/:id/review',
  requirePermission('attendance.manage'),
  validate(reviewDecisionSchema),
  controller.reviewCorrection
);

// Shifts, Schedules & Shift Change Requests
router.get('/shifts', requireAnyPermission('attendance.self', 'attendance.view'), controller.listShifts);
router.post(
  '/shifts',
  requirePermission('attendance.manage'),
  validate(createShiftSchema),
  controller.createShift
);
router.get('/schedule', requireAnyPermission('attendance.self', 'attendance.view'), controller.listSchedule);
router.post(
  '/schedule',
  requirePermission('attendance.manage'),
  validate(assignShiftSchema),
  controller.assignShift
);
router.get(
  '/shift-changes',
  requireAnyPermission('attendance.self', 'attendance.view'),
  controller.listShiftChangeRequests
);
router.post(
  '/shift-changes',
  requirePermission('attendance.self'),
  validate(requestShiftChangeSchema),
  controller.requestShiftChange
);
router.patch(
  '/shift-changes/:id/review',
  requirePermission('attendance.manage'),
  validate(reviewDecisionSchema),
  controller.reviewShiftChange
);

// Leave Management
router.get('/leaves', requireAnyPermission('attendance.self', 'attendance.view'), controller.listLeaveRequests);
router.post(
  '/leaves',
  requirePermission('attendance.self'),
  validate(applyLeaveSchema),
  controller.applyLeave
);
router.patch(
  '/leaves/:id/review',
  requirePermission('leave.approve'),
  validate(reviewDecisionSchema),
  controller.reviewLeave
);

module.exports = router;
