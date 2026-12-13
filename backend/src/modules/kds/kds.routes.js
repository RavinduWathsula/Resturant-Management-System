const express = require('express');
const kdsController = require('./kds.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');
const { validate } = require('../../middleware/validate.middleware');
const {
  updateTicketStatusSchema,
  updateTicketItemStatusSchema,
  reportIssueSchema,
} = require('./kds.validation');

const router = express.Router();

router.use(authenticate);

router.get('/stations', requirePermission('kds.view'), kdsController.listStations);
router.get('/tickets', requirePermission('kds.view'), kdsController.listTickets);
router.patch(
  '/tickets/:id/status',
  requirePermission('kds.edit'),
  validate(updateTicketStatusSchema),
  kdsController.updateTicketStatus
);
router.patch(
  '/ticket-items/:itemId/status',
  requirePermission('kds.edit'),
  validate(updateTicketItemStatusSchema),
  kdsController.updateTicketItemStatus
);
router.post(
  '/report-issue',
  requirePermission('kds.edit'),
  validate(reportIssueSchema),
  kdsController.reportIssue
);

module.exports = router;
