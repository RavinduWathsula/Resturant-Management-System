const express = require('express');
const settingsController = require('./settings.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const { updateSettingsSchema, updatePreferencesSchema } = require('./settings.validation');

const router = express.Router();

router.use(authenticate);

// Any authenticated staff member can read/save their own UI preferences
router.get('/preferences', settingsController.getPreferences);
router.put('/preferences', validate(updatePreferencesSchema), settingsController.updatePreferences);

router.get('/', requirePermission('settings.view'), settingsController.getSettings);
router.put(
  '/',
  requirePermission('settings.manage'),
  validate(updateSettingsSchema),
  settingsController.updateSettings
);

module.exports = router;
