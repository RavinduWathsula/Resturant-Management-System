const express = require('express');
const tablesController = require('./tables.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission, requireAnyPermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const {
  createSectionSchema,
  updateSectionSchema,
  createTableSchema,
  updateTableSchema,
  updateTableStatusSchema,
  assignWaiterSchema,
  transferTableSchema,
  combineTablesSchema,
  separateTablesSchema,
} = require('./tables.validation');

const router = express.Router();

router.use(authenticate);

// Sections
router.get('/sections', requirePermission('tables.view'), tablesController.listSections);
router.post(
  '/sections',
  requireAnyPermission('tables.create', 'tables.manage'),
  validate(createSectionSchema),
  tablesController.createSection
);
router.patch(
  '/sections/:id',
  requireAnyPermission('tables.edit', 'tables.manage'),
  validate(updateSectionSchema),
  tablesController.updateSection
);

// Waiters list for table assignment
router.get('/waiters', requirePermission('tables.view'), tablesController.listWaiters);

// Multi-table operations
router.post(
  '/transfer',
  requireAnyPermission('tables.edit', 'tables.manage'),
  validate(transferTableSchema),
  tablesController.transferTable
);
router.post(
  '/combine',
  requireAnyPermission('tables.edit', 'tables.manage'),
  validate(combineTablesSchema),
  tablesController.combineTables
);
router.post(
  '/separate',
  requireAnyPermission('tables.edit', 'tables.manage'),
  validate(separateTablesSchema),
  tablesController.separateTables
);

// Tables CRUD & Status
router.get('/', requirePermission('tables.view'), tablesController.listTables);
router.post(
  '/',
  requireAnyPermission('tables.create', 'tables.manage'),
  validate(createTableSchema),
  tablesController.createTable
);
router.patch(
  '/:id',
  requireAnyPermission('tables.edit', 'tables.manage'),
  validate(updateTableSchema),
  tablesController.updateTable
);
router.delete(
  '/:id',
  requireAnyPermission('tables.delete', 'tables.manage'),
  tablesController.deleteTable
);
router.patch(
  '/:id/status',
  requireAnyPermission('tables.edit', 'tables.manage'),
  validate(updateTableStatusSchema),
  tablesController.updateTableStatus
);
router.patch(
  '/:id/assign-waiter',
  requireAnyPermission('tables.edit', 'tables.manage'),
  validate(assignWaiterSchema),
  tablesController.assignWaiter
);
router.get('/:id/history', requirePermission('tables.view'), tablesController.getTableHistory);

module.exports = router;
