const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const publicOffersService = require('./publicOffers.service');

const listCurrentOffers = asyncHandler(async (_req, res) => {
  const data = await publicOffersService.listCurrentOffers();
  res.set('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
  return sendSuccess(res, { data });
});

module.exports = { listCurrentOffers };
