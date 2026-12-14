const express = require('express');
const inventoryController = require('./inventory.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission, requireAnyPermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const {
  createIngredientSchema,
  updateIngredientSchema,
  adjustStockSchema,
  transferStockSchema,
  recordWastageSchema,
  updateTriggerSchema,
} = require('./inventory.validation');

const router = express.Router();

router.use(authenticate);

router.get('/overview', requirePermission('inventory.view'), inventoryController.getOverview);
router.get('/ingredients', requirePermission('inventory.view'), inventoryController.listIngredients);
router.post(
  '/ingredients',
  requireAnyPermission('inventory.create', 'inventory.manage'),
  validate(createIngredientSchema),
  inventoryController.createIngredient
);
router.patch(
  '/ingredients/:id',
  requireAnyPermission('inventory.edit', 'inventory.manage'),
  validate(updateIngredientSchema),
  inventoryController.updateIngredient
);

router.post(
  '/adjust',
  requireAnyPermission('inventory.edit', 'inventory.manage'),
  validate(adjustStockSchema),
  inventoryController.adjustStock
);
router.post(
  '/transfer',
  requireAnyPermission('inventory.edit', 'inventory.manage'),
  validate(transferStockSchema),
  inventoryController.transferStock
);

router.get('/wastage', requirePermission('inventory.view'), inventoryController.listWastage);
router.post(
  '/wastage',
  requireAnyPermission('inventory.edit', 'inventory.manage'),
  validate(recordWastageSchema),
  inventoryController.recordWastage
);

router.get('/movements', requirePermission('inventory.view'), inventoryController.listMovements);
router.patch(
  '/consumption-trigger',
  requireAnyPermission('inventory.manage', 'settings.manage'),
  validate(updateTriggerSchema),
  inventoryController.updateConsumptionTrigger
);

module.exports = router;
