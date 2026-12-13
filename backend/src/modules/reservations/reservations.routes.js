const express = require('express');
const reservationsController = require('./reservations.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission, requireAnyPermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const {
  createReservationSchema,
  updateReservationSchema,
  updateReservationStatusSchema,
} = require('./reservations.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('reservations.view'), reservationsController.listReservations);
router.get(
  '/available-tables',
  requirePermission('reservations.view'),
  reservationsController.getAvailableTables
);
router.post(
  '/',
  requireAnyPermission('reservations.create', 'reservations.manage'),
  validate(createReservationSchema),
  reservationsController.createReservation
);
router.patch(
  '/:id',
  requireAnyPermission('reservations.edit', 'reservations.manage'),
  validate(updateReservationSchema),
  reservationsController.updateReservation
);
router.patch(
  '/:id/status',
  requireAnyPermission('reservations.edit', 'reservations.delete', 'reservations.manage'),
  validate(updateReservationStatusSchema),
  reservationsController.updateReservationStatus
);

module.exports = router;
