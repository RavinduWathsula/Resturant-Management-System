const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const posService = require('./pos.service');

const getConfig = asyncHandler(async (req, res) => {
  const data = await posService.getPosConfig();
  return sendSuccess(res, { data });
});

const applyBillAdjustment = asyncHandler(async (req, res) => {
  const data = await posService.applyBillAdjustment({
    orderId: Number(req.params.orderId),
    data: req.body,
    actorId: req.user.id,
    canOverride: req.user.permissions.has('pos.approve'),
    req,
  });
  return sendSuccess(res, { message: 'Bill updated successfully', data });
});

const recordPayments = asyncHandler(async (req, res) => {
  const data = await posService.recordPayments({
    orderId: req.body.orderId,
    payments: req.body.payments,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Payment recorded successfully', data });
});

const getReceipt = asyncHandler(async (req, res) => {
  const data = await posService.getReceiptData(Number(req.params.orderId));
  return sendSuccess(res, { data });
});

const listPayments = asyncHandler(async (req, res) => {
  const result = await posService.listPayments(req.query);
  return sendSuccess(res, { data: result.items, meta: result.meta });
});

const listRefunds = asyncHandler(async (req, res) => {
  const data = await posService.listRefunds();
  return sendSuccess(res, { data });
});

const requestRefund = asyncHandler(async (req, res) => {
  const data = await posService.requestRefund({
    ...req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Refund request submitted for approval', data });
});

const reviewRefund = asyncHandler(async (req, res) => {
  const data = await posService.reviewRefund({
    refundId: Number(req.params.id),
    decision: req.body.decision,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, {
    message: req.body.decision === 'APPROVE' ? 'Refund approved and completed' : 'Refund rejected',
    data,
  });
});

const listCashSessions = asyncHandler(async (req, res) => {
  const data = await posService.listCashSessions();
  return sendSuccess(res, { data });
});

const openCashSession = asyncHandler(async (req, res) => {
  const data = await posService.openCashSession({
    ...req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Daily cash session opened', data });
});

const closeCashSession = asyncHandler(async (req, res) => {
  const data = await posService.closeCashSession({
    sessionId: Number(req.params.id),
    ...req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Cash session closed and reconciled', data });
});

module.exports = {
  getConfig,
  applyBillAdjustment,
  recordPayments,
  getReceipt,
  listPayments,
  listRefunds,
  requestRefund,
  reviewRefund,
  listCashSessions,
  openCashSession,
  closeCashSession,
};
