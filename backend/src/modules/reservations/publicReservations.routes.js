const express = require('express');
const rateLimit = require('express-rate-limit');
const { validate } = require('../../middleware/validate.middleware');
const { publicReservationSchema } = require('./publicReservations.validation');
const publicReservationsController = require('./publicReservations.controller');

const router = express.Router();

router.post(
  '/',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 8,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many reservation requests. Please try again shortly.' },
  }),
  validate(publicReservationSchema),
  publicReservationsController.createPublicReservation
);

module.exports = router;
