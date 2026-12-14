const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const staffService = require('./staff.service');

const listDepartments = asyncHandler(async (req, res) => {
  const departments = await staffService.listDepartments();
  return sendSuccess(res, { data: departments });
});

const listStaff = asyncHandler(async (req, res) => {
  const { search, departmentId, roleId, status, page, limit } = req.query;
  const canViewSalary = req.user.permissions.has('staff.salary');
  const result = await staffService.listStaff({
    search,
    departmentId,
    roleId,
    status,
    page,
    limit,
    canViewSalary,
  });
  return sendSuccess(res, { data: result.items, meta: result.meta });
});

const getStaffById = asyncHandler(async (req, res) => {
  const canViewSalary = req.user.permissions.has('staff.salary');
  const staff = await staffService.getStaffById(Number(req.params.id), { canViewSalary });
  return sendSuccess(res, { data: staff });
});

const createStaff = asyncHandler(async (req, res) => {
  const canManageSalary = req.user.permissions.has('staff.salary');
  const staff = await staffService.createStaff({
    data: req.body,
    actorId: req.user.id,
    canManageSalary,
    req,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Employee created successfully',
    data: staff,
  });
});

const updateStaff = asyncHandler(async (req, res) => {
  const canManageSalary = req.user.permissions.has('staff.salary');
  const staff = await staffService.updateStaff({
    id: Number(req.params.id),
    data: req.body,
    actorId: req.user.id,
    canManageSalary,
    req,
  });
  return sendSuccess(res, { message: 'Employee updated successfully', data: staff });
});

const toggleActivation = asyncHandler(async (req, res) => {
  const isActive = Boolean(req.body.isActive);
  const canManageSalary = req.user.permissions.has('staff.salary');
  const staff = await staffService.updateStaff({
    id: Number(req.params.id),
    data: { isActive },
    actorId: req.user.id,
    canManageSalary,
    req,
  });
  return sendSuccess(res, {
    message: isActive ? 'Employee account activated' : 'Employee account deactivated',
    data: staff,
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  await staffService.adminResetPassword({
    id: Number(req.params.id),
    newPassword: req.body.newPassword,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { message: 'Employee password reset successfully' });
});

const uploadAvatar = asyncHandler(async (req, res) => {
  const canViewSalary = req.user.permissions.has('staff.salary');
  const staff = await staffService.uploadAvatar({
    id: Number(req.params.id),
    dataUrl: req.body.dataUrl,
    actorId: req.user.id,
    canViewSalary,
    req,
  });
  return sendSuccess(res, { message: 'Profile image uploaded successfully', data: staff });
});

const createDepartment = asyncHandler(async (req, res) => {
  const data = await staffService.createDepartment({
    name: req.body.name,
    description: req.body.description,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Department created', data });
});

const listEmployeeDocuments = asyncHandler(async (req, res) => {
  const data = await staffService.listEmployeeDocuments(Number(req.params.id));
  return sendSuccess(res, { data });
});

const uploadEmployeeDocument = asyncHandler(async (req, res) => {
  const data = await staffService.uploadEmployeeDocument({
    userId: Number(req.params.id),
    title: req.body.title,
    documentType: req.body.documentType,
    dataUrl: req.body.dataUrl,
    actorId: req.user.id,
    req,
  });
  return sendSuccess(res, { statusCode: 201, message: 'HR document uploaded', data });
});

module.exports = {
  listDepartments,
  createDepartment,
  listEmployeeDocuments,
  uploadEmployeeDocument,
  listStaff,
  getStaffById,
  createStaff,
  updateStaff,
  toggleActivation,
  resetPassword,
  uploadAvatar,
};
