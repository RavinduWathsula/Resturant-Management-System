const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const reservationsService = require('./reservations.service');
const prisma = require('../../config/prisma');

const createPublicReservation = asyncHandler(async (req, res) => {
  const settings = await prisma.systemSetting.findFirst({ select: { defaultReservationDuration: true } });
  await reservationsService.createReservation({
    data: {
      ...req.body,
      durationMins: settings?.defaultReservationDuration || 90,
      status: 'PENDING',
      tableId: null,
    },
    actorId: null,
    req,
  });

  // Never return names, contact details, internal IDs, or reservation records publicly.
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Your reservation request has been received. Our team will be in touch to confirm it.',
    data: { received: true },
  });
});

module.exports = { createPublicReservation };
