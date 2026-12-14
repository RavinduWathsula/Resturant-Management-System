const express = require('express');
const suppliersController = require('./suppliers.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const { createSupplierSchema, updateSupplierSchema } = require('./suppliers.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('suppliers.view'), suppliersController.listSuppliers);
router.get('/:id', requirePermission('suppliers.view'), suppliersController.getSupplier);
router.post('/', requirePermission('suppliers.manage'), validate(createSupplierSchema), suppliersController.createSupplier);
router.patch('/:id', requirePermission('suppliers.manage'), validate(updateSupplierSchema), suppliersController.updateSupplier);

module.exports = router;
