const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const reservationsService = require('./reservations.service');

const listReservations = asyncHandler(async (req, res) => {
  const { date, month, status, search, page, limit } = req.query;
  const result = await reservationsService.listReservations({
    date,
    month,
    status,
    search,
    page,
    limit,
  });
  return sendSuccess(res, { data: result.items, meta: result.meta });
});

const getAvailableTables = asyncHandler(async (req, res) => {
  const { reservationTime, durationMins, partySize, excludeReservationId } = req.query;
  const data = await reservationsService.getAvailableTables({
    reservationTime,
    durationMins,
    partySize,
    excludeReservationId,
  });
  return sendSuccess(res, { data });
});

const createReservation = asyncHandler(async (req, res) => {
  const data = await reservationsService.createReservation({
    data: req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Reservation created successfully', data });
});

const updateReservation = asyncHandler(async (req, res) => {
  const data = await reservationsService.updateReservation({
    id: Number(req.params.id),
    data: req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Reservation updated successfully', data });
});

const updateReservationStatus = asyncHandler(async (req, res) => {
  const data = await reservationsService.updateReservationStatus({
    id: Number(req.params.id),
    status: req.body.status,
    tableId: req.body.tableId,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: `Reservation marked as ${req.body.status}`, data });
});

module.exports = {
  listReservations,
  getAvailableTables,
  createReservation,
  updateReservation,
  updateReservationStatus,
};
