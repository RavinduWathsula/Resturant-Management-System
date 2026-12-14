const express = require('express');
const purchasesController = require('./purchases.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const {
  createPurchaseOrderSchema,
  receiveGoodsSchema,
  recordPoPaymentSchema,
} = require('./purchases.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('purchases.view'), purchasesController.listPurchaseOrders);
router.get('/:id', requirePermission('purchases.view'), purchasesController.getPurchaseOrder);
router.post(
  '/',
  requirePermission('purchases.create'),
  validate(createPurchaseOrderSchema),
  purchasesController.createPurchaseOrder
);
router.patch('/:id/approve', requirePermission('purchases.approve'), purchasesController.approvePurchaseOrder);
router.post(
  '/:id/receive',
  requirePermission('purchases.create'),
  validate(receiveGoodsSchema),
  purchasesController.receiveGoods
);
router.patch(
  '/:id/payment',
  requirePermission('purchases.approve'),
  validate(recordPoPaymentSchema),
  purchasesController.recordPayment
);

module.exports = router;
