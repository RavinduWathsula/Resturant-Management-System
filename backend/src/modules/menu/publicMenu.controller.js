const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/ApiError');
const { sendSuccess } = require('../../utils/ApiResponse');
const publicMenuService = require('./publicMenu.service');

function setPublicCache(res) {
  res.set('Cache-Control', 'public, max-age=20, stale-while-revalidate=40');
}

const listCategories = asyncHandler(async (_req, res) => {
  const data = await publicMenuService.listCategories();
  setPublicCache(res);
  return sendSuccess(res, { data });
});

const listItems = asyncHandler(async (req, res) => {
  let categoryId = null;
  if (req.query.categoryId !== undefined) {
    categoryId = Number(req.query.categoryId);
    if (!Number.isSafeInteger(categoryId) || categoryId < 1) {
      throw new ApiError(400, 'categoryId must be a positive integer');
    }
  }

  const data = await publicMenuService.listItems(categoryId);
  setPublicCache(res);
  return sendSuccess(res, { data });
});

module.exports = { listCategories, listItems };
