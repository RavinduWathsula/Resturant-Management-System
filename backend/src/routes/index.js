const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('../modules/auth/auth.routes');
const dashboardRoutes = require('../modules/dashboard/dashboard.routes');
const rolesRoutes = require('../modules/roles/roles.routes');
const staffRoutes = require('../modules/staff/staff.routes');
const tablesRoutes = require('../modules/tables/tables.routes');
const reservationsRoutes = require('../modules/reservations/reservations.routes');
const menuRoutes = require('../modules/menu/menu.routes');
const recipesRoutes = require('../modules/recipes/recipes.routes');
const ordersRoutes = require('../modules/orders/orders.routes');
const kdsRoutes = require('../modules/kds/kds.routes');
const posRoutes = require('../modules/pos/pos.routes');
const settingsRoutes = require('../modules/settings/settings.routes');
const auditRoutes = require('../modules/audit/audit.routes');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/roles', rolesRoutes);
router.use('/staff', staffRoutes);
router.use('/tables', tablesRoutes);
router.use('/reservations', reservationsRoutes);
router.use('/menu', menuRoutes);
router.use('/recipes', recipesRoutes);
router.use('/orders', ordersRoutes);
router.use('/kds', kdsRoutes);
router.use('/pos', posRoutes);
router.use('/settings', settingsRoutes);
router.use('/audit-logs', auditRoutes);

module.exports = router;
