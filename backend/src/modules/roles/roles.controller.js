const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const rolesService = require('./roles.service');

const listRoles = asyncHandler(async (req, res) => {
  const roles = await rolesService.listRoles();
  return sendSuccess(res, { data: roles });
});

const listPermissions = asyncHandler(async (req, res) => {
  const permissions = await rolesService.listPermissions();
  return sendSuccess(res, { data: permissions });
});

const createRole = asyncHandler(async (req, res) => {
  const role = await rolesService.createRole({
    ...req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Role created successfully', data: role });
});

const updateRole = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const role = await rolesService.updateRole({
    id,
    ...req.body,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Role updated successfully', data: role });
});

const deleteRole = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  await rolesService.deleteRole({ id, actorId: req.user.id, req });
  return sendSuccess(res, { message: 'Role deleted successfully' });
});

module.exports = { listRoles, listPermissions, createRole, updateRole, deleteRole };
