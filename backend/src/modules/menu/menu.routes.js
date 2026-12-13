const express = require('express');
const menuController = require('./menu.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission, requireAnyPermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const {
  createCategorySchema,
  updateCategorySchema,
  createMenuItemSchema,
  updateMenuItemSchema,
  updateAvailabilitySchema,
  uploadMenuImageSchema,
} = require('./menu.validation');

const router = express.Router();

router.use(authenticate);

// Categories
router.get('/categories', requirePermission('menu.view'), menuController.listCategories);
router.post(
  '/categories',
  requireAnyPermission('menu.create', 'menu.manage'),
  validate(createCategorySchema),
  menuController.createCategory
);
router.patch(
  '/categories/:id',
  requireAnyPermission('menu.edit', 'menu.manage'),
  validate(updateCategorySchema),
  menuController.updateCategory
);
router.delete(
  '/categories/:id',
  requireAnyPermission('menu.delete', 'menu.manage'),
  menuController.deleteCategory
);

// Menu Items
router.get('/items', requirePermission('menu.view'), menuController.listMenuItems);
router.get('/items/:id', requirePermission('menu.view'), menuController.getMenuItemById);
router.post(
  '/items',
  requireAnyPermission('menu.create', 'menu.manage'),
  validate(createMenuItemSchema),
  menuController.createMenuItem
);
router.patch(
  '/items/:id',
  requireAnyPermission('menu.edit', 'menu.manage'),
  validate(updateMenuItemSchema),
  menuController.updateMenuItem
);
router.patch(
  '/items/:id/availability',
  requireAnyPermission('menu.edit', 'menu.manage'),
  validate(updateAvailabilitySchema),
  menuController.updateAvailability
);
router.post(
  '/items/:id/image',
  requireAnyPermission('menu.edit', 'menu.manage'),
  validate(uploadMenuImageSchema),
  menuController.uploadMenuImage
);
router.delete(
  '/items/:id',
  requireAnyPermission('menu.delete', 'menu.manage'),
  menuController.deleteMenuItem
);

module.exports = router;
