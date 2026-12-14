const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const attendanceService = require('./attendance.service');

const getMyStatus = asyncHandler(async (req, res) => {
  const data = await attendanceService.getMyTodayStatus(req.user.id);
  return sendSuccess(res, { data });
});

const clockIn = asyncHandler(async (req, res) => {
  const data = await attendanceService.clockIn({ userId: req.user.id, notes: req.body.notes, req });
  return sendSuccess(res, { statusCode: 201, message: 'Clocked in successfully', data });
});

const clockOut = asyncHandler(async (req, res) => {
  const data = await attendanceService.clockOut({ userId: req.user.id, notes: req.body.notes, req });
  return sendSuccess(res, { message: 'Clocked out successfully', data });
});

const listAttendance = asyncHandler(async (req, res) => {
  const canViewAll = req.user.permissions.has('attendance.view');
  const data = await attendanceService.listAttendance({
    ...req.query,
    canViewAll,
    userId: req.user.id,
  });
  return sendSuccess(res, { data });
});

const listCorrections = asyncHandler(async (req, res) => {
  const canViewAll = req.user.permissions.has('attendance.view');
  const data = await attendanceService.listCorrections({ canViewAll, userId: req.user.id });
  return sendSuccess(res, { data });
});

const requestCorrection = asyncHandler(async (req, res) => {
  const data = await attendanceService.requestCorrection({ data: req.body, userId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Correction request submitted', data });
});

const reviewCorrection = asyncHandler(async (req, res) => {
  const data = await attendanceService.reviewCorrection({
    id: Number(req.params.id),
    decision: req.body.decision,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: `Correction ${data.status.toLowerCase()}`, data });
});

const listShifts = asyncHandler(async (req, res) => {
  const data = await attendanceService.listShifts();
  return sendSuccess(res, { data });
});

const createShift = asyncHandler(async (req, res) => {
  const data = await attendanceService.createShift({ data: req.body, actorId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Shift created', data });
});

const listSchedule = asyncHandler(async (req, res) => {
  const canViewAll = req.user.permissions.has('attendance.view');
  const data = await attendanceService.listSchedule({
    ...req.query,
    canViewAll,
    userId: req.user.id,
  });
  return sendSuccess(res, { data });
});

const assignShift = asyncHandler(async (req, res) => {
  const data = await attendanceService.assignShift({ data: req.body, actorId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Employee assigned to shift', data });
});

const listShiftChangeRequests = asyncHandler(async (req, res) => {
  const canViewAll = req.user.permissions.has('attendance.view');
  const data = await attendanceService.listShiftChangeRequests({ canViewAll, userId: req.user.id });
  return sendSuccess(res, { data });
});

const requestShiftChange = asyncHandler(async (req, res) => {
  const data = await attendanceService.requestShiftChange({ data: req.body, userId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Shift change request submitted', data });
});

const reviewShiftChange = asyncHandler(async (req, res) => {
  const data = await attendanceService.reviewShiftChange({
    id: Number(req.params.id),
    decision: req.body.decision,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: `Shift change ${data.status.toLowerCase()}`, data });
});

const listLeaveRequests = asyncHandler(async (req, res) => {
  const canViewAll = req.user.permissions.has('attendance.view');
  const data = await attendanceService.listLeaveRequests({ canViewAll, userId: req.user.id });
  return sendSuccess(res, { data });
});

const applyLeave = asyncHandler(async (req, res) => {
  const data = await attendanceService.applyLeave({ data: req.body, userId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Leave application submitted', data });
});

const reviewLeave = asyncHandler(async (req, res) => {
  const data = await attendanceService.reviewLeave({
    id: Number(req.params.id),
    decision: req.body.decision,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: `Leave request ${data.status.toLowerCase()}`, data });
});

module.exports = {
  getMyStatus,
  clockIn,
  clockOut,
  listAttendance,
  listCorrections,
  requestCorrection,
  reviewCorrection,
  listShifts,
  createShift,
  listSchedule,
  assignShift,
  listShiftChangeRequests,
  requestShiftChange,
  reviewShiftChange,
  listLeaveRequests,
  applyLeave,
  reviewLeave,
};
