const express = require('express');
const settingsController = require('./settings.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const { updateSettingsSchema } = require('./settings.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('settings.view'), settingsController.getSettings);
router.put(
  '/',
  requirePermission('settings.manage'),
  validate(updateSettingsSchema),
  settingsController.updateSettings
);

module.exports = router;
