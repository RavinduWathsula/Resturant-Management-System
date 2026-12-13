const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const menuService = require('./menu.service');

const listCategories = asyncHandler(async (req, res) => {
  const data = await menuService.listCategories();
  return sendSuccess(res, { data });
});

const createCategory = asyncHandler(async (req, res) => {
  const data = await menuService.createCategory({ data: req.body, actorId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Menu category created', data });
});

const updateCategory = asyncHandler(async (req, res) => {
  const data = await menuService.updateCategory({
    id: Number(req.params.id),
    data: req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Menu category updated', data });
});

const deleteCategory = asyncHandler(async (req, res) => {
  await menuService.deleteCategory({ id: Number(req.params.id), actorId: req.user.id, req });
  return sendSuccess(res, { message: 'Menu category archived' });
});

const listMenuItems = asyncHandler(async (req, res) => {
  const data = await menuService.listMenuItems(req.query);
  return sendSuccess(res, { data });
});

const getMenuItemById = asyncHandler(async (req, res) => {
  const data = await menuService.getMenuItemById(Number(req.params.id));
  return sendSuccess(res, { data });
});

const createMenuItem = asyncHandler(async (req, res) => {
  const data = await menuService.createMenuItem({ data: req.body, actorId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Menu item created', data });
});

const updateMenuItem = asyncHandler(async (req, res) => {
  const data = await menuService.updateMenuItem({
    id: Number(req.params.id),
    data: req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Menu item updated', data });
});

const updateAvailability = asyncHandler(async (req, res) => {
  const data = await menuService.updateAvailability({
    id: Number(req.params.id),
    ...req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Item availability updated', data });
});

const uploadMenuImage = asyncHandler(async (req, res) => {
  const data = await menuService.uploadMenuImage({
    id: Number(req.params.id),
    dataUrl: req.body.dataUrl,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Food image uploaded', data });
});

const deleteMenuItem = asyncHandler(async (req, res) => {
  await menuService.deleteMenuItem({ id: Number(req.params.id), actorId: req.user.id, req });
  return sendSuccess(res, { message: 'Menu item archived' });
});

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listMenuItems,
  getMenuItemById,
  createMenuItem,
  updateMenuItem,
  updateAvailability,
  uploadMenuImage,
  deleteMenuItem,
};
