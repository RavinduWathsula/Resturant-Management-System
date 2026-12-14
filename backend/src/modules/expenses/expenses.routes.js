const express = require('express');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission, requireAnyPermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const controller = require('./expenses.controller');
const {
  createCategorySchema,
  createExpenseSchema,
  updateExpenseSchema,
  reviewExpenseSchema,
  voidExpenseSchema,
} = require('./expenses.validation');

const router = express.Router();

router.use(authenticate);

router.get('/categories', requirePermission('expenses.view'), controller.listCategories);
router.post('/categories', requirePermission('expenses.create'), validate(createCategorySchema), controller.createCategory);

router.get('/export', requireAnyPermission(['expenses.view', 'reports.export']), controller.exportExpenses);
router.get('/', requirePermission('expenses.view'), controller.listExpenses);
router.post('/', requirePermission('expenses.create'), validate(createExpenseSchema), controller.createExpense);
router.patch('/:id', requirePermission('expenses.edit'), validate(updateExpenseSchema), controller.updateExpense);
router.post('/:id/review', requirePermission('expenses.approve'), validate(reviewExpenseSchema), controller.reviewExpense);
router.post('/:id/void', requireAnyPermission(['expenses.delete', 'expenses.approve']), validate(voidExpenseSchema), controller.voidExpense);

module.exports = router;
