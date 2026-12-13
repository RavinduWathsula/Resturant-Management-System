const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const kdsService = require('./kds.service');

const listStations = asyncHandler(async (req, res) => {
  const data = await kdsService.listStations();
  return sendSuccess(res, { data });
});

const listTickets = asyncHandler(async (req, res) => {
  const data = await kdsService.listTickets({
    station: req.query.station,
    status: req.query.status,
  });
  return sendSuccess(res, { data });
});

const updateTicketStatus = asyncHandler(async (req, res) => {
  const data = await kdsService.updateTicketStatus({
    ticketId: Number(req.params.id),
    status: req.body.status,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: `Ticket marked as ${req.body.status}`, data });
});

const updateTicketItemStatus = asyncHandler(async (req, res) => {
  const data = await kdsService.updateTicketItemStatus({
    ticketItemId: Number(req.params.itemId),
    status: req.body.status,
    actorId: req.user.id,
  });
  return sendSuccess(res, { message: `Item marked as ${req.body.status}`, data });
});

const reportIssue = asyncHandler(async (req, res) => {
  const data = await kdsService.reportIssue({
    ...req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Kitchen issue reported and staff notified', data });
});

module.exports = {
  listStations,
  listTickets,
  updateTicketStatus,
  updateTicketItemStatus,
  reportIssue,
};
