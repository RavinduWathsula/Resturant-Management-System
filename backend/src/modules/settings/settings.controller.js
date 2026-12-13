const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const settingsService = require('./settings.service');

const getSettings = asyncHandler(async (req, res) => {
  const settings = await settingsService.getSettings();
  return sendSuccess(res, { data: settings });
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await settingsService.updateSettings({
    data: req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Restaurant settings updated successfully', data: settings });
});

module.exports = { getSettings, updateSettings };
