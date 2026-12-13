const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');
const healthService = require('../services/health.service');

const checkHealth = asyncHandler(async (req, res) => {
  const health = await healthService.getHealthStatus();
  const statusCode = health.database.status === 'connected' ? 200 : 503;

  return sendSuccess(res, {
    statusCode,
    message:
      health.database.status === 'connected'
        ? 'API and MySQL database are healthy'
        : 'API is running, but MySQL database is unreachable',
    data: health,
  });
});

module.exports = { checkHealth };
