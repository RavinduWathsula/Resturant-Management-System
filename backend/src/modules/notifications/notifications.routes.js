const express = require('express');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission, requireAnyPermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const controller = require('./notifications.controller');
const { announcementSchema } = require('./notifications.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('notifications.view'), controller.list);
router.patch('/read-all', requirePermission('notifications.view'), controller.markAllRead);
router.patch('/:id/read', requirePermission('notifications.view'), controller.markRead);
router.post(
  '/announce',
  requireAnyPermission(['settings.manage', 'staff.manage']),
  validate(announcementSchema),
  controller.announce
);

module.exports = router;
