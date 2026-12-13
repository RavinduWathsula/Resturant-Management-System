const express = require('express');
const dashboardController = require('./dashboard.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');

const router = express.Router();

router.use(authenticate);
router.get('/overview', requirePermission('dashboard.view'), dashboardController.getOverview);

module.exports = router;
