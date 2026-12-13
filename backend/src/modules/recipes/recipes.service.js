const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const { calculateRecipeCostAndMargin } = require('./recipes.calculator');

async function listIngredientsForRecipes() {
  const rows = await prisma.ingredient.findMany({
    where: { isActive: true, deletedAt: null },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, sku: true, category: true, unit: true, unitCost: true },
  });
  return rows.map((r) => ({ ...r, unitCost: Number(r.unitCost) }));
}

function buildRecipeResponse(menuItem) {
  const recipe = menuItem.recipe;
  const sellingPrice = Number(menuItem.basePrice);

  if (!recipe) {
    return {
      menuItemId: menuItem.id,
      menuItemName: menuItem.name,
      categoryName: menuItem.category?.name || 'Uncategorized',
      sellingPrice,
      hasRecipe: false,
      recipe: null,
      costing: {
        breakdown: [],
        totalBatchCost: 0,
        estimatedCost: 0,
        sellingPrice,
        estimatedProfit: sellingPrice,
        profitMarginPercent: sellingPrice > 0 ? 100 : 0,
      },
    };
  }

  const costing = calculateRecipeCostAndMargin({
    items: (recipe.items || []).map((ri) => ({
      ingredientId: ri.ingredientId,
      ingredientName: ri.ingredient.name,
      quantityRequired: Number(ri.quantityRequired),
      unit: ri.unit,
      ingredientUnit: ri.ingredient.unit,
      ingredientUnitCost: Number(ri.ingredient.unitCost),
    })),
    sellingPrice,
    yieldQuantity: Number(recipe.yieldQuantity),
  });

  return {
    menuItemId: menuItem.id,
    menuItemName: menuItem.name,
    categoryName: menuItem.category?.name || 'Uncategorized',
    sellingPrice,
    hasRecipe: true,
    recipe: {
      id: recipe.id,
      versionNumber: recipe.versionNumber,
      yieldQuantity: Number(recipe.yieldQuantity),
      instructions: recipe.instructions,
      updatedAt: recipe.updatedAt,
      versions: (recipe.versions || []).map((v) => ({
        id: v.id,
        versionNumber: v.versionNumber,
        yieldQuantity: Number(v.yieldQuantity),
        estimatedCost: Number(v.estimatedCost),
        instructions: v.instructions,
        ingredients: v.ingredientsJson,
        changeNotes: v.changeNotes,
        createdAt: v.createdAt,
      })),
    },
    costing,
  };
}

async function listRecipes() {
  const items = await prisma.menuItem.findMany({
    where: { deletedAt: null, isActive: true },
    orderBy: [{ categoryId: 'asc' }, { name: 'asc' }],
    include: {
      category: { select: { name: true } },
      recipe: {
        include: {
          items: { include: { ingredient: true } },
        },
      },
    },
  });

  return items.map(buildRecipeResponse);
}

async function getRecipeByMenuItem(menuItemId) {
  const menuItem = await prisma.menuItem.findUnique({
    where: { id: menuItemId },
    include: {
      category: { select: { name: true } },
      recipe: {
        include: {
          items: { include: { ingredient: true } },
          versions: { orderBy: { versionNumber: 'desc' }, take: 20 },
        },
      },
    },
  });

  if (!menuItem || menuItem.deletedAt) {
    throw new ApiError(404, 'Menu item not found');
  }

  return buildRecipeResponse(menuItem);
}

async function upsertRecipe({ menuItemId, data, actorId, req }) {
  const menuItem = await prisma.menuItem.findUnique({
    where: { id: menuItemId },
    include: { recipe: true },
  });

  if (!menuItem || menuItem.deletedAt) {
    throw new ApiError(404, 'Menu item not found');
  }

  const ingredientIds = Array.from(new Set(data.items.map((i) => i.ingredientId)));
  const ingredients = await prisma.ingredient.findMany({
    where: { id: { in: ingredientIds }, deletedAt: null },
  });

  if (ingredients.length !== ingredientIds.length) {
    throw new ApiError(400, 'One or more selected ingredients do not exist');
  }

  const ingMap = new Map(ingredients.map((i) => [i.id, i]));
  const costing = calculateRecipeCostAndMargin({
    items: data.items.map((i) => {
      const ing = ingMap.get(i.ingredientId);
      return {
        ingredientId: i.ingredientId,
        ingredientName: ing.name,
        quantityRequired: i.quantityRequired,
        unit: i.unit,
        ingredientUnit: ing.unit,
        ingredientUnitCost: Number(ing.unitCost),
      };
    }),
    sellingPrice: Number(menuItem.basePrice),
    yieldQuantity: data.yieldQuantity,
  });

  await prisma.$transaction(async (tx) => {
    const nextVersion = menuItem.recipe ? menuItem.recipe.versionNumber + 1 : 1;

    const recipe = menuItem.recipe
      ? await tx.recipe.update({
          where: { id: menuItem.recipe.id },
          data: {
            versionNumber: nextVersion,
            yieldQuantity: data.yieldQuantity,
            estimatedCost: costing.estimatedCost,
            instructions: data.instructions || null,
          },
        })
      : await tx.recipe.create({
          data: {
            menuItemId,
            versionNumber: 1,
            yieldQuantity: data.yieldQuantity,
            estimatedCost: costing.estimatedCost,
            instructions: data.instructions || null,
          },
        });

    await tx.recipeItem.deleteMany({ where: { recipeId: recipe.id } });
    await tx.recipeItem.createMany({
      data: data.items.map((i) => ({
        recipeId: recipe.id,
        ingredientId: i.ingredientId,
        quantityRequired: i.quantityRequired,
        unit: i.unit,
      })),
    });

    await tx.recipeVersion.create({
      data: {
        recipeId: recipe.id,
        versionNumber: nextVersion,
        yieldQuantity: data.yieldQuantity,
        estimatedCost: costing.estimatedCost,
        instructions: data.instructions || null,
        ingredientsJson: costing.breakdown,
        changeNotes: data.changeNotes || (nextVersion === 1 ? 'Initial recipe version' : `Updated to v${nextVersion}`),
        createdById: actorId,
      },
    });

    // Update MenuItem.costPrice for live margin analytics (NEVER alters historical order_items)
    await tx.menuItem.update({
      where: { id: menuItemId },
      data: { costPrice: costing.estimatedCost },
    });
  });

  await recordAuditLog({
    userId: actorId,
    action: menuItem.recipe ? 'UPDATE_RECIPE' : 'CREATE_RECIPE',
    module: 'Recipes',
    entityType: 'Recipe',
    entityId: menuItemId,
    newValues: { estimatedCost: costing.estimatedCost, profitMarginPercent: costing.profitMarginPercent },
    req,
  });

  return getRecipeByMenuItem(menuItemId);
}

module.exports = {
  listIngredientsForRecipes,
  listRecipes,
  getRecipeByMenuItem,
  upsertRecipe,
};
