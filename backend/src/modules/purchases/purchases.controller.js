const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const purchasesService = require('./purchases.service');

const listPurchaseOrders = asyncHandler(async (req, res) => {
  const data = await purchasesService.listPurchaseOrders(req.query);
  return sendSuccess(res, { data });
});

const getPurchaseOrder = asyncHandler(async (req, res) => {
  const data = await purchasesService.getPurchaseOrderById(Number(req.params.id));
  return sendSuccess(res, { data });
});

const createPurchaseOrder = asyncHandler(async (req, res) => {
  const data = await purchasesService.createPurchaseOrder({ data: req.body, actorId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Purchase order created', data });
});

const approvePurchaseOrder = asyncHandler(async (req, res) => {
  const data = await purchasesService.approvePurchaseOrder({
    id: Number(req.params.id),
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Purchase order approved', data });
});

const receiveGoods = asyncHandler(async (req, res) => {
  const data = await purchasesService.receiveGoods({
    id: Number(req.params.id),
    data: req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Goods receipt recorded and stock updated', data });
});

const recordPayment = asyncHandler(async (req, res) => {
  const data = await purchasesService.recordPoPayment({
    id: Number(req.params.id),
    amount: req.body.amount,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Supplier payment recorded', data });
});

module.exports = {
  listPurchaseOrders,
  getPurchaseOrder,
  createPurchaseOrder,
  approvePurchaseOrder,
  receiveGoods,
  recordPayment,
};
