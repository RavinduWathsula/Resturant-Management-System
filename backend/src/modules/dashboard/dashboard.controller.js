const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const dashboardService = require('./dashboard.service');

const getOverview = asyncHandler(async (req, res) => {
  const overview = await dashboardService.getDashboardOverview({
    permissions: req.user.permissions,
  });
  return sendSuccess(res, { data: overview });
});

module.exports = { getOverview };
