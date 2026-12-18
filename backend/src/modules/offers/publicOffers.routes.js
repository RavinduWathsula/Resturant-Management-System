const express = require('express');
const rateLimit = require('express-rate-limit');
const publicOffersController = require('./publicOffers.controller');

const router = express.Router();

router.get(
  '/',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many offer requests. Please try again shortly.' },
  }),
  publicOffersController.listCurrentOffers
);

module.exports = router;
