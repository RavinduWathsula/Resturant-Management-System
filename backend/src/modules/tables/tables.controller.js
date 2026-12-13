const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const tablesService = require('./tables.service');

const listSections = asyncHandler(async (req, res) => {
  const data = await tablesService.listSections();
  return sendSuccess(res, { data });
});

const createSection = asyncHandler(async (req, res) => {
  const data = await tablesService.createSection({ data: req.body, actorId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Table section created', data });
});

const updateSection = asyncHandler(async (req, res) => {
  const data = await tablesService.updateSection({
    id: Number(req.params.id),
    data: req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Table section updated', data });
});

const listWaiters = asyncHandler(async (req, res) => {
  const data = await tablesService.listWaiters();
  return sendSuccess(res, { data });
});

const listTables = asyncHandler(async (req, res) => {
  const data = await tablesService.listTables({
    sectionId: req.query.sectionId,
    status: req.query.status,
  });
  return sendSuccess(res, { data });
});

const createTable = asyncHandler(async (req, res) => {
  const data = await tablesService.createTable({ data: req.body, actorId: req.user.id, req });
  return sendSuccess(res, { statusCode: 201, message: 'Table created successfully', data });
});

const updateTable = asyncHandler(async (req, res) => {
  const data = await tablesService.updateTable({
    id: Number(req.params.id),
    data: req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Table updated successfully', data });
});

const deleteTable = asyncHandler(async (req, res) => {
  await tablesService.deleteTable({ id: Number(req.params.id), actorId: req.user.id, req });
  return sendSuccess(res, { message: 'Table archived successfully' });
});

const updateTableStatus = asyncHandler(async (req, res) => {
  const data = await tablesService.updateTableStatus({
    id: Number(req.params.id),
    status: req.body.status,
    notes: req.body.notes,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Table status updated', data });
});

const assignWaiter = asyncHandler(async (req, res) => {
  const data = await tablesService.assignWaiter({
    id: Number(req.params.id),
    waiterId: req.body.waiterId,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Waiter assignment updated', data });
});

const transferTable = asyncHandler(async (req, res) => {
  const data = await tablesService.transferTable({
    ...req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Table transfer completed successfully', data });
});

const combineTables = asyncHandler(async (req, res) => {
  const data = await tablesService.combineTables({
    tableIds: req.body.tableIds,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Tables combined successfully', data });
});

const separateTables = asyncHandler(async (req, res) => {
  await tablesService.separateTables({
    combinedGroupId: req.body.combinedGroupId,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Combined tables separated successfully' });
});

const getTableHistory = asyncHandler(async (req, res) => {
  const data = await tablesService.getTableHistory(Number(req.params.id));
  return sendSuccess(res, { data });
});

module.exports = {
  listSections,
  createSection,
  updateSection,
  listWaiters,
  listTables,
  createTable,
  updateTable,
  deleteTable,
  updateTableStatus,
  assignWaiter,
  transferTable,
  combineTables,
  separateTables,
  getTableHistory,
};
