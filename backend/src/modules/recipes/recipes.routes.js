const express = require('express');
const recipesController = require('./recipes.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const { upsertRecipeSchema } = require('./recipes.validation');

const router = express.Router();

router.use(authenticate);

router.get('/ingredients', requirePermission('recipes.view'), recipesController.listIngredients);
router.get('/', requirePermission('recipes.view'), recipesController.listRecipes);
router.get('/menu-item/:menuItemId', requirePermission('recipes.view'), recipesController.getRecipe);
router.put(
  '/menu-item/:menuItemId',
  requirePermission('recipes.edit'),
  validate(upsertRecipeSchema),
  recipesController.upsertRecipe
);

module.exports = router;
