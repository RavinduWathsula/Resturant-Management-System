const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const suppliersService = require('./suppliers.service');

const listSuppliers = asyncHandler(async (req, res) => {
  const data = await suppliersService.listSuppliers(req.query);
  return sendSuccess(res, { data });
});

const getSupplier = asyncHandler(async (req, res) => {
  const data = await suppliersService.getSupplierById(Number(req.params.id));
  return sendSuccess(res, { data });
});

const createSupplier = asyncHandler(async (req, res) => {
  const data = await suppliersService.createSupplier({ data: req.body, actorId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Supplier created successfully', data });
});

const updateSupplier = asyncHandler(async (req, res) => {
  const data = await suppliersService.updateSupplier({
    id: Number(req.params.id),
    data: req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Supplier updated successfully', data });
});

module.exports = { listSuppliers, getSupplier, createSupplier, updateSupplier };
