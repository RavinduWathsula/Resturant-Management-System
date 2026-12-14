const express = require('express');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');
const controller = require('./reports.controller');

const router = express.Router();

router.use(authenticate);

router.get('/analytics', requirePermission('reports.financial'), controller.getAnalytics);
router.get('/:type/export', requirePermission('reports.export'), controller.exportReport);
router.get('/:type', requirePermission('reports.view'), controller.getReport);

module.exports = router;
