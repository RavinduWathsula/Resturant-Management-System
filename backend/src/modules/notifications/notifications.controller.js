const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const notificationsService = require('./notifications.service');

const list = asyncHandler(async (req, res) => {
  const data = await notificationsService.listMyNotifications(req.user, req.query);
  return sendSuccess(res, { data });
});

const markRead = asyncHandler(async (req, res) => {
  const data = await notificationsService.markAsRead(req.params.id, req.user);
  return sendSuccess(res, { message: 'Notification marked as read.', data });
});

const markAllRead = asyncHandler(async (req, res) => {
  const data = await notificationsService.markAllAsRead(req.user);
  return sendSuccess(res, { message: 'All notifications marked as read.', data });
});

const announce = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const data = await notificationsService.sendManagerAnnouncement(req.body, req.user, io, req);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Manager announcement broadcast successfully.',
    data,
  });
});

module.exports = {
  list,
  markRead,
  markAllRead,
  announce,
};
