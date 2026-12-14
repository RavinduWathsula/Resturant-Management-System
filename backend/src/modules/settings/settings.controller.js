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

const getPreferences = asyncHandler(async (req, res) => {
  const prefs = await settingsService.getUserPreferences(req.user.id);
  return sendSuccess(res, { data: prefs });
});

const updatePreferences = asyncHandler(async (req, res) => {
  const prefs = await settingsService.updateUserPreferences(req.user.id, req.body);
  return sendSuccess(res, { message: 'User preferences saved.', data: prefs });
});

module.exports = { getSettings, updateSettings, getPreferences, updatePreferences };
