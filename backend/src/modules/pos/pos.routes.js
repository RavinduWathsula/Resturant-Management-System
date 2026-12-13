const express = require('express');
const posController = require('./pos.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission, requireAnyPermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const {
  applyBillAdjustmentSchema,
  recordPaymentsSchema,
  requestRefundSchema,
  reviewRefundSchema,
  openCashSessionSchema,
  closeCashSessionSchema,
} = require('./pos.validation');

const router = express.Router();

router.use(authenticate);

router.get('/config', requireAnyPermission('pos.view', 'payments.view'), posController.getConfig);
router.patch(
  '/orders/:orderId/bill',
  requireAnyPermission('pos.create', 'pos.approve'),
  validate(applyBillAdjustmentSchema),
  posController.applyBillAdjustment
);

// Payments & Receipts
router.get('/payments', requirePermission('payments.view'), posController.listPayments);
router.post(
  '/payments',
  requirePermission('payments.create'),
  validate(recordPaymentsSchema),
  posController.recordPayments
);
router.get('/receipt/:orderId', requireAnyPermission('pos.view', 'payments.view'), posController.getReceipt);

// Refunds (Request vs Authorized Approval)
router.get('/refunds', requirePermission('payments.view'), posController.listRefunds);
router.post(
  '/refunds',
  requireAnyPermission('payments.view', 'pos.create'),
  validate(requestRefundSchema),
  posController.requestRefund
);
router.patch(
  '/refunds/:id/review',
  requirePermission('payments.approve'),
  validate(reviewRefundSchema),
  posController.reviewRefund
);

// Daily Cash Sessions
router.get('/cash-sessions', requirePermission('pos.view'), posController.listCashSessions);
router.post(
  '/cash-sessions/open',
  requirePermission('pos.create'),
  validate(openCashSessionSchema),
  posController.openCashSession
);
router.post(
  '/cash-sessions/:id/close',
  requirePermission('pos.create'),
  validate(closeCashSessionSchema),
  posController.closeCashSession
);

module.exports = router;
