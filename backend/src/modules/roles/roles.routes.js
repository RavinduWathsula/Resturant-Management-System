const express = require('express');
const rolesController = require('./roles.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const { createRoleSchema, updateRoleSchema } = require('./roles.validation');

const router = express.Router();

router.use(authenticate);

router.get('/permissions', requirePermission('roles.view'), rolesController.listPermissions);
router.get('/', requirePermission('roles.view'), rolesController.listRoles);
router.post('/', requirePermission('roles.manage'), validate(createRoleSchema), rolesController.createRole);
router.patch('/:id', requirePermission('roles.manage'), validate(updateRoleSchema), rolesController.updateRole);
router.delete('/:id', requirePermission('roles.manage'), rolesController.deleteRole);

module.exports = router;
