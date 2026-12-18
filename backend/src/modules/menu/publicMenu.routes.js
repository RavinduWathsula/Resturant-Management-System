const express = require('express');
const rateLimit = require('express-rate-limit');
const publicMenuController = require('./publicMenu.controller');

const router = express.Router();

const publicMenuLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many menu requests. Please try again shortly.' },
});

router.use(publicMenuLimiter);
router.get('/categories', publicMenuController.listCategories);
router.get('/items', publicMenuController.listItems);

module.exports = router;
