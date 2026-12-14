const express = require('express');
const staffController = require('./staff.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const {
  createStaffSchema,
  updateStaffSchema,
  resetPasswordSchema,
  uploadAvatarSchema,
} = require('./staff.validation');

const router = express.Router();

router.use(authenticate);

router.get('/departments', requirePermission('staff.view'), staffController.listDepartments);
router.post('/departments', requirePermission('staff.manage'), staffController.createDepartment);
router.get('/:id/documents', requirePermission('staff.manage'), staffController.listEmployeeDocuments);
router.post('/:id/documents', requirePermission('staff.manage'), staffController.uploadEmployeeDocument);
router.get('/', requirePermission('staff.view'), staffController.listStaff);
router.get('/:id', requirePermission('staff.view'), staffController.getStaffById);
router.post(
  '/',
  requirePermission('staff.create'),
  validate(createStaffSchema),
  staffController.createStaff
);
router.patch(
  '/:id',
  requirePermission('staff.edit'),
  validate(updateStaffSchema),
  staffController.updateStaff
);
router.patch(
  '/:id/activation',
  requirePermission('staff.edit'),
  staffController.toggleActivation
);
router.post(
  '/:id/reset-password',
  requirePermission('staff.edit'),
  validate(resetPasswordSchema),
  staffController.resetPassword
);
router.post(
  '/:id/avatar',
  requirePermission('staff.edit'),
  validate(uploadAvatarSchema),
  staffController.uploadAvatar
);

module.exports = router;
