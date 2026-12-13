const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const recipesService = require('./recipes.service');

const listIngredients = asyncHandler(async (req, res) => {
  const data = await recipesService.listIngredientsForRecipes();
  return sendSuccess(res, { data });
});

const listRecipes = asyncHandler(async (req, res) => {
  const data = await recipesService.listRecipes();
  return sendSuccess(res, { data });
});

const getRecipe = asyncHandler(async (req, res) => {
  const data = await recipesService.getRecipeByMenuItem(Number(req.params.menuItemId));
  return sendSuccess(res, { data });
});

const upsertRecipe = asyncHandler(async (req, res) => {
  const data = await recipesService.upsertRecipe({
    menuItemId: Number(req.params.menuItemId),
    data: req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Recipe saved successfully', data });
});

module.exports = { listIngredients, listRecipes, getRecipe, upsertRecipe };
