const express = require('express');
const ordersController = require('./orders.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const {
  createOrderSchema,
  addOrderItemsSchema,
  updateOrderStatusSchema,
  cancelOrderSchema,
  transferOrderTableSchema,
  mergeOrdersSchema,
  splitOrderSchema,
} = require('./orders.validation');

const router = express.Router();

router.use(authenticate);

router.get('/waiter-dashboard', requirePermission('orders.view'), ordersController.getWaiterDashboard);
router.post('/merge', requirePermission('orders.edit'), validate(mergeOrdersSchema), ordersController.mergeOrders);

router.get('/', requirePermission('orders.view'), ordersController.listOrders);
router.get('/:id', requirePermission('orders.view'), ordersController.getOrderById);
router.post('/', requirePermission('orders.create'), validate(createOrderSchema), ordersController.createOrder);
router.post(
  '/:id/items',
  requirePermission('orders.edit'),
  validate(addOrderItemsSchema),
  ordersController.addOrderItems
);
router.delete('/:id/items/:itemId', requirePermission('orders.edit'), ordersController.removeOrderItem);
router.patch(
  '/:id/status',
  requirePermission('orders.edit'),
  validate(updateOrderStatusSchema),
  ordersController.updateOrderStatus
);
router.post(
  '/:id/cancel',
  requirePermission('orders.delete'),
  validate(cancelOrderSchema),
  ordersController.cancelOrder
);
router.post(
  '/:id/transfer-table',
  requirePermission('orders.edit'),
  validate(transferOrderTableSchema),
  ordersController.transferOrderTable
);
router.post(
  '/:id/split',
  requirePermission('orders.edit'),
  validate(splitOrderSchema),
  ordersController.splitOrder
);

module.exports = router;
