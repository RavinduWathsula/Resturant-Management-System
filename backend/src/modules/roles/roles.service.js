const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');

function formatRole(role) {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    isSystem: role.isSystem,
    userCount: role._count?.users ?? 0,
    permissions: (role.rolePermissions || []).map((rp) => ({
      id: rp.permission.id,
      key: rp.permission.key,
      module: rp.permission.module,
      description: rp.permission.description,
    })),
    createdAt: role.createdAt,
  };
}

async function listRoles() {
  const roles = await prisma.role.findMany({
    orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    include: {
      _count: { select: { users: true } },
      rolePermissions: { include: { permission: true } },
    },
  });
  return roles.map(formatRole);
}

async function listPermissions() {
  const permissions = await prisma.permission.findMany({
    orderBy: [{ module: 'asc' }, { key: 'asc' }],
  });
  return permissions;
}

async function createRole({ name, description, permissionIds, actorId, req }) {
  const role = await prisma.role.create({
    data: {
      name,
      description: description || null,
      isSystem: false,
      rolePermissions: {
        create: permissionIds.map((permissionId) => ({ permissionId })),
      },
    },
    include: {
      _count: { select: { users: true } },
      rolePermissions: { include: { permission: true } },
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CREATE',
    module: 'Roles',
    entityType: 'Role',
    entityId: role.id,
    newValues: { name: role.name, permissionIds },
    req,
  });

  return formatRole(role);
}

async function updateRole({ id, name, description, permissionIds, actorId, req }) {
  const existing = await prisma.role.findUnique({
    where: { id },
    include: { rolePermissions: true },
  });

  if (!existing) {
    throw new ApiError(404, 'Role not found');
  }

  if (['Super Admin', 'Owner'].includes(existing.name) && name && name !== existing.name) {
    throw new ApiError(400, `The ${existing.name} system role cannot be renamed`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (Array.isArray(permissionIds)) {
      if (['Super Admin', 'Owner'].includes(existing.name)) {
        const allPerms = await tx.permission.findMany({ select: { id: true } });
        permissionIds = allPerms.map((p) => p.id);
      }

      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      if (permissionIds.length > 0) {
        await tx.rolePermission.createMany({
          data: permissionIds.map((permissionId) => ({ roleId: id, permissionId })),
        });
      }
    }

    return tx.role.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(description !== undefined ? { description } : {}),
      },
      include: {
        _count: { select: { users: true } },
        rolePermissions: { include: { permission: true } },
      },
    });
  });

  await recordAuditLog({
    userId: actorId,
    action: 'UPDATE',
    module: 'Roles',
    entityType: 'Role',
    entityId: id,
    oldValues: {
      name: existing.name,
      permissionIds: existing.rolePermissions.map((rp) => rp.permissionId),
    },
    newValues: { name: updated.name, permissionIds },
    req,
  });

  return formatRole(updated);
}

async function deleteRole({ id, actorId, req }) {
  const existing = await prisma.role.findUnique({
    where: { id },
    include: { _count: { select: { users: true } } },
  });

  if (!existing) {
    throw new ApiError(404, 'Role not found');
  }

  if (existing.isSystem) {
    throw new ApiError(400, 'System roles cannot be deleted');
  }

  if (existing._count.users > 0) {
    throw new ApiError(
      400,
      `Cannot delete role "${existing.name}" because ${existing._count.users} staff account(s) are assigned to it`
    );
  }

  await prisma.role.delete({ where: { id } });

  await recordAuditLog({
    userId: actorId,
    action: 'DELETE',
    module: 'Roles',
    entityType: 'Role',
    entityId: id,
    oldValues: { name: existing.name },
    req,
  });
}

module.exports = {
  listRoles,
  listPermissions,
  createRole,
  updateRole,
  deleteRole,
};
