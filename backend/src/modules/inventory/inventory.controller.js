const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const inventoryService = require('./inventory.service');

const getOverview = asyncHandler(async (req, res) => {
  const data = await inventoryService.getOverview();
  return sendSuccess(res, { data });
});

const listIngredients = asyncHandler(async (req, res) => {
  const data = await inventoryService.listIngredients(req.query);
  return sendSuccess(res, { data });
});

const createIngredient = asyncHandler(async (req, res) => {
  const data = await inventoryService.createIngredient({ data: req.body, actorId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Ingredient added to inventory', data });
});

const updateIngredient = asyncHandler(async (req, res) => {
  const data = await inventoryService.updateIngredient({
    id: Number(req.params.id),
    data: req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Ingredient updated', data });
});

const adjustStock = asyncHandler(async (req, res) => {
  const data = await inventoryService.adjustStock({ data: req.body, actorId: req.user.id, req });
  return sendSuccess(res, { message: 'Stock adjustment recorded', data });
});

const transferStock = asyncHandler(async (req, res) => {
  await inventoryService.transferStock({ data: req.body, actorId: req.user.id, req });
  return sendSuccess(res, { message: 'Stock transferred between branches' });
});

const listWastage = asyncHandler(async (req, res) => {
  const data = await inventoryService.listWastage();
  return sendSuccess(res, { data });
});

const recordWastage = asyncHandler(async (req, res) => {
  const data = await inventoryService.recordWastage({ data: req.body, actorId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Wastage recorded and stock updated', data });
});

const listMovements = asyncHandler(async (req, res) => {
  const data = await inventoryService.listMovements(req.query);
  return sendSuccess(res, { data });
});

const updateConsumptionTrigger = asyncHandler(async (req, res) => {
  const data = await inventoryService.updateConsumptionTrigger({
    stockConsumptionTrigger: req.body.stockConsumptionTrigger,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Automatic stock consumption trigger updated', data });
});

module.exports = {
  getOverview,
  listIngredients,
  createIngredient,
  updateIngredient,
  adjustStock,
  transferStock,
  listWastage,
  recordWastage,
  listMovements,
  updateConsumptionTrigger,
};
