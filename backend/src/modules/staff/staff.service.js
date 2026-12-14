const fs = require('fs');
const path = require('path');
const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { hashPassword } = require('../../utils/password');
const { recordAuditLog } = require('../../utils/audit');

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2MB

function formatStaff(user, { canViewSalary = false } = {}) {
  const emp = user.employee;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    role: user.role
      ? {
          id: user.role.id,
          name: user.role.name,
        }
      : null,
    profile: emp
      ? {
          id: emp.id,
          employeeCode: emp.employeeCode,
          fullName: emp.fullName,
          position: emp.position,
          profileImageUrl: emp.profileImageUrl,
          phone: emp.phone,
          address: emp.address,
          hireDate: emp.hireDate,
          employmentType: emp.employmentType,
          status: emp.status,
          emergencyContact: emp.emergencyContact,
          department: emp.department
            ? { id: emp.department.id, name: emp.department.name }
            : null,
          ...(canViewSalary ? { salary: Number(emp.salary) } : {}),
        }
      : null,
  };
}

const STAFF_INCLUDE = {
  role: true,
  employee: {
    include: { department: true },
  },
};

async function generateEmployeeCode() {
  const count = await prisma.employee.count();
  return `EMP-${String(count + 1).padStart(4, '0')}`;
}

async function listDepartments() {
  return prisma.department.findMany({
    where: { isActive: true, deletedAt: null },
    orderBy: { name: 'asc' },
    include: { _count: { select: { employees: { where: { deletedAt: null } } } } },
  });
}

async function createDepartment({ name, description, actorId, req }) {
  const dept = await prisma.department.create({
    data: { name, description: description || null },
  });
  await recordAuditLog({
    userId: actorId,
    action: 'CREATE_DEPARTMENT',
    module: 'Staff',
    entityType: 'Department',
    entityId: dept.id,
    newValues: { name },
    req,
  });
  return dept;
}

async function listEmployeeDocuments(userId) {
  const emp = await prisma.employee.findUnique({ where: { userId } });
  if (!emp) throw new ApiError(404, 'Employee not found');
  return prisma.employeeDocument.findMany({
    where: { employeeId: emp.id, deletedAt: null },
    orderBy: { createdAt: 'desc' },
  });
}

async function uploadEmployeeDocument({ userId, title, documentType, dataUrl, actorId, req }) {
  const emp = await prisma.employee.findUnique({ where: { userId } });
  if (!emp) throw new ApiError(404, 'Employee not found');

  const match = String(dataUrl || '').match(/^data:(application\/pdf|image\/(png|jpeg|jpg|webp));base64,(.+)$/);
  if (!match) {
    throw new ApiError(400, 'Only PDF, PNG, JPG, or WEBP documents are supported');
  }
  const buffer = Buffer.from(match[3], 'base64');
  if (buffer.length > 4 * 1024 * 1024) {
    throw new ApiError(400, 'Document must be 4MB or smaller');
  }

  const ext = match[1] === 'application/pdf' ? 'pdf' : match[2] === 'jpeg' ? 'jpg' : match[2];
  const dir = path.join(__dirname, '..', '..', '..', 'uploads', 'documents');
  fs.mkdirSync(dir, { recursive: true });
  const filename = `doc-${emp.id}-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(dir, filename), buffer);

  const doc = await prisma.employeeDocument.create({
    data: {
      employeeId: emp.id,
      title,
      documentType,
      fileUrl: `/uploads/documents/${filename}`,
      uploadedById: actorId,
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'UPLOAD_HR_DOCUMENT',
    module: 'Staff',
    entityType: 'EmployeeDocument',
    entityId: doc.id,
    newValues: { employeeId: emp.id, title, documentType },
    req,
  });

  return doc;
}

async function listStaff({
  search = '',
  departmentId = null,
  roleId = null,
  status = '',
  page = 1,
  limit = 15,
  canViewSalary = false,
}) {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 15));
  const skip = (pageNum - 1) * limitNum;

  const employeeFilter = {};
  if (departmentId) employeeFilter.departmentId = Number(departmentId);
  if (status) employeeFilter.status = status;

  const where = {
    deletedAt: null,
    ...(roleId ? { roleId: Number(roleId) } : {}),
    ...(Object.keys(employeeFilter).length > 0 ? { employee: employeeFilter } : {}),
    ...(search
      ? {
          OR: [
            { email: { contains: search } },
            { username: { contains: search } },
            { employee: { fullName: { contains: search } } },
            { employee: { position: { contains: search } } },
            { employee: { employeeCode: { contains: search } } },
            { employee: { phone: { contains: search } } },
          ],
        }
      : {}),
  };

  const [total, users] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { createdAt: 'desc' },
      include: STAFF_INCLUDE,
    }),
  ]);

  return {
    items: users.map((u) => formatStaff(u, { canViewSalary })),
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  };
}

async function getStaffById(id, { canViewSalary = false } = {}) {
  const user = await prisma.user.findUnique({
    where: { id },
    include: STAFF_INCLUDE,
  });
  if (!user || user.deletedAt) {
    throw new ApiError(404, 'Staff member not found');
  }
  return formatStaff(user, { canViewSalary });
}

async function createStaff({ data, actorId, canManageSalary = false, req }) {
  const role = await prisma.role.findUnique({ where: { id: data.roleId } });
  if (!role) {
    throw new ApiError(400, 'Selected role does not exist');
  }

  if (data.departmentId) {
    const dept = await prisma.department.findUnique({ where: { id: data.departmentId } });
    if (!dept || dept.deletedAt) {
      throw new ApiError(400, 'Selected department does not exist');
    }
  }

  const defaultBranch = await prisma.branch.findFirst({ where: { isDefault: true, deletedAt: null } });
  const passwordHash = await hashPassword(data.password);
  const employeeCode = await generateEmployeeCode();

  const user = await prisma.user.create({
    data: {
      username: data.username || null,
      email: data.email,
      passwordHash,
      roleId: data.roleId,
      isActive: true,
      employee: {
        create: {
          branchId: defaultBranch?.id || null,
          departmentId: data.departmentId || null,
          employeeCode,
          fullName: data.fullName,
          position: data.position || null,
          phone: data.phone || null,
          address: data.address || null,
          hireDate: data.hireDate ? new Date(data.hireDate) : new Date(),
          salary: canManageSalary ? data.salary ?? 0 : 0,
          employmentType: data.employmentType || 'FULL_TIME',
          status: 'ACTIVE',
          emergencyContact: data.emergencyContact || null,
        },
      },
    },
    include: STAFF_INCLUDE,
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CREATE',
    module: 'Staff',
    entityType: 'Employee',
    entityId: user.id,
    newValues: {
      email: user.email,
      username: user.username,
      roleId: user.roleId,
      departmentId: data.departmentId || null,
      fullName: data.fullName,
      position: data.position || null,
      employeeCode,
    },
    req,
  });

  return formatStaff(user, { canViewSalary: canManageSalary });
}

async function updateStaff({ id, data, actorId, canManageSalary = false, req }) {
  const existing = await prisma.user.findUnique({
    where: { id },
    include: STAFF_INCLUDE,
  });

  if (!existing || existing.deletedAt) {
    throw new ApiError(404, 'Staff member not found');
  }

  if (existing.id === actorId && data.isActive === false) {
    throw new ApiError(400, 'You cannot deactivate your own account');
  }

  if (data.roleId) {
    const role = await prisma.role.findUnique({ where: { id: data.roleId } });
    if (!role) throw new ApiError(400, 'Selected role does not exist');
  }

  if (data.departmentId) {
    const dept = await prisma.department.findUnique({ where: { id: data.departmentId } });
    if (!dept || dept.deletedAt) throw new ApiError(400, 'Selected department does not exist');
  }

  const userUpdate = {};
  if (data.username !== undefined) userUpdate.username = data.username || null;
  if (data.roleId !== undefined) userUpdate.roleId = data.roleId;
  if (data.isActive !== undefined) userUpdate.isActive = data.isActive;
  if (data.password && data.password.length >= 8) {
    userUpdate.passwordHash = await hashPassword(data.password);
  }

  const profileUpdate = {};
  if (data.departmentId !== undefined) profileUpdate.departmentId = data.departmentId || null;
  if (data.fullName !== undefined) profileUpdate.fullName = data.fullName;
  if (data.position !== undefined) profileUpdate.position = data.position || null;
  if (data.phone !== undefined) profileUpdate.phone = data.phone || null;
  if (data.address !== undefined) profileUpdate.address = data.address || null;
  if (data.hireDate !== undefined && data.hireDate) profileUpdate.hireDate = new Date(data.hireDate);
  if (canManageSalary && data.salary !== undefined) profileUpdate.salary = data.salary;
  if (data.employmentType !== undefined) profileUpdate.employmentType = data.employmentType;
  if (data.status !== undefined) profileUpdate.status = data.status;
  if (data.emergencyContact !== undefined) profileUpdate.emergencyContact = data.emergencyContact || null;

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...userUpdate,
      ...(Object.keys(profileUpdate).length > 0
        ? {
            employee: {
              update: profileUpdate,
            },
          }
        : {}),
    },
    include: STAFF_INCLUDE,
  });

  if (data.isActive === false) {
    await prisma.refreshToken.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  await recordAuditLog({
    userId: actorId,
    action: 'UPDATE',
    module: 'Staff',
    entityType: 'Employee',
    entityId: id,
    oldValues: {
      roleId: existing.roleId,
      departmentId: existing.employee?.departmentId,
      isActive: existing.isActive,
      status: existing.employee?.status,
    },
    newValues: {
      roleId: updated.roleId,
      departmentId: updated.employee?.departmentId,
      isActive: updated.isActive,
      status: updated.employee?.status,
    },
    req,
  });

  return formatStaff(updated, { canViewSalary: canManageSalary });
}

async function adminResetPassword({ id, newPassword, actorId, req }) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    throw new ApiError(404, 'Staff member not found');
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    userId: actorId,
    action: 'ADMIN_PASSWORD_RESET',
    module: 'Staff',
    entityType: 'User',
    entityId: id,
    req,
  });
}

async function uploadAvatar({ id, dataUrl, actorId, canViewSalary = false, req }) {
  const existing = await prisma.user.findUnique({ where: { id }, include: STAFF_INCLUDE });
  if (!existing || existing.deletedAt || !existing.employee) {
    throw new ApiError(404, 'Staff member not found');
  }

  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
  if (!match) {
    throw new ApiError(400, 'Invalid image format. Only PNG, JPG, and WEBP are allowed.');
  }

  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_AVATAR_BYTES) {
    throw new ApiError(400, 'Profile image must be 2MB or smaller');
  }

  const uploadsDir = path.join(__dirname, '..', '..', '..', 'uploads', 'avatars');
  fs.mkdirSync(uploadsDir, { recursive: true });

  const filename = `emp-${existing.employee.id}-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(uploadsDir, filename), buffer);

  const profileImageUrl = `/uploads/avatars/${filename}`;
  const updated = await prisma.user.update({
    where: { id },
    data: {
      employee: {
        update: { profileImageUrl },
      },
    },
    include: STAFF_INCLUDE,
  });

  await recordAuditLog({
    userId: actorId,
    action: 'UPLOAD_AVATAR',
    module: 'Staff',
    entityType: 'Employee',
    entityId: id,
    newValues: { profileImageUrl },
    req,
  });

  return formatStaff(updated, { canViewSalary });
}

module.exports = {
  formatStaff,
  listDepartments,
  createDepartment,
  listEmployeeDocuments,
  uploadEmployeeDocument,
  listStaff,
  getStaffById,
  createStaff,
  updateStaff,
  adminResetPassword,
  uploadAvatar,
};
