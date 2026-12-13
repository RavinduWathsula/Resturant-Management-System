const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const ordersService = require('./orders.service');

const getWaiterDashboard = asyncHandler(async (req, res) => {
  const data = await ordersService.getWaiterDashboard({
    userId: req.user.id,
    roleId: req.user.roleId,
  });
  return sendSuccess(res, { data });
});

const listOrders = asyncHandler(async (req, res) => {
  const result = await ordersService.listOrders({
    ...req.query,
    userId: req.user.id,
  });
  return sendSuccess(res, { data: result.items, meta: result.meta });
});

const getOrderById = asyncHandler(async (req, res) => {
  const data = await ordersService.getOrderById(Number(req.params.id));
  return sendSuccess(res, { data });
});

const createOrder = asyncHandler(async (req, res) => {
  const data = await ordersService.createOrder({
    data: req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Order submitted to kitchen', data });
});

const addOrderItems = asyncHandler(async (req, res) => {
  const data = await ordersService.addOrderItems({
    orderId: Number(req.params.id),
    items: req.body.items,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Additional items sent to kitchen', data });
});

const removeOrderItem = asyncHandler(async (req, res) => {
  const data = await ordersService.removeOrderItem({
    orderId: Number(req.params.id),
    itemId: Number(req.params.itemId),
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Order item removed', data });
});

const updateOrderStatus = asyncHandler(async (req, res) => {
  const data = await ordersService.updateOrderStatus({
    orderId: Number(req.params.id),
    status: req.body.status,
    reason: req.body.reason,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: `Order marked as ${req.body.status}`, data });
});

const cancelOrder = asyncHandler(async (req, res) => {
  const data = await ordersService.cancelOrder({
    orderId: Number(req.params.id),
    reason: req.body.reason,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Order cancelled', data });
});

const transferOrderTable = asyncHandler(async (req, res) => {
  const data = await ordersService.transferOrderTable({
    orderId: Number(req.params.id),
    toTableId: req.body.toTableId,
    reason: req.body.reason,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Order transferred to new table', data });
});

const mergeOrders = asyncHandler(async (req, res) => {
  const data = await ordersService.mergeOrders({
    ...req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Orders merged successfully', data });
});

const splitOrder = asyncHandler(async (req, res) => {
  const data = await ordersService.splitOrder({
    orderId: Number(req.params.id),
    ...req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Order split successfully', data });
});

module.exports = {
  getWaiterDashboard,
  listOrders,
  getOrderById,
  createOrder,
  addOrderItems,
  removeOrderItem,
  updateOrderStatus,
  cancelOrder,
  transferOrderTable,
  mergeOrders,
  splitOrder,
};
