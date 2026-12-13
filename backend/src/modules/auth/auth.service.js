const crypto = require('crypto');
const prisma = require('../../config/prisma');
const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const { getDefaultDashboardRoute } = require('../../config/rbac');
const { comparePassword, hashPassword } = require('../../utils/password');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  parseDurationToMs,
} = require('../../utils/jwt');
const { recordAuditLog } = require('../../utils/audit');

function formatAuthUser(user) {
  const permissions = user.role.rolePermissions.map((rp) => rp.permission.key);
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    defaultRoute: getDefaultDashboardRoute(user.role.name),
    role: {
      id: user.role.id,
      name: user.role.name,
      isSystem: user.role.isSystem,
    },
    permissions,
    staffProfile: user.employee
      ? {
          id: user.employee.id,
          employeeCode: user.employee.employeeCode,
          fullName: user.employee.fullName,
          phone: user.employee.phone,
          address: user.employee.address,
          emergencyContact: user.employee.emergencyContact,
          employmentType: user.employee.employmentType,
          status: user.employee.status,
          department: user.employee.department?.name || null,
        }
      : null,
  };
}

const USER_AUTH_INCLUDE = {
  role: {
    include: {
      rolePermissions: { include: { permission: true } },
    },
  },
  employee: {
    include: { department: true },
  },
};

async function login({ identifier, password, rememberMe = true, req }) {
  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [{ email: identifier }, { username: identifier }],
    },
    include: USER_AUTH_INCLUDE,
  });

  if (!user) {
    await recordAuditLog({
      action: 'LOGIN_FAILED',
      module: 'Auth',
      entityType: 'User',
      newValues: { identifier, reason: 'USER_NOT_FOUND' },
      req,
    });
    throw new ApiError(401, 'Invalid email/username or password');
  }

  if (!user.isActive) {
    await recordAuditLog({
      userId: user.id,
      action: 'LOGIN_BLOCKED',
      module: 'Auth',
      entityType: 'User',
      entityId: user.id,
      newValues: { reason: 'ACCOUNT_DEACTIVATED' },
      req,
    });
    throw new ApiError(403, 'Your account has been deactivated. Contact an administrator.');
  }

  const valid = await comparePassword(password, user.passwordHash);
  if (!valid) {
    await recordAuditLog({
      userId: user.id,
      action: 'LOGIN_FAILED',
      module: 'Auth',
      entityType: 'User',
      entityId: user.id,
      newValues: { reason: 'INVALID_PASSWORD' },
      req,
    });
    throw new ApiError(401, 'Invalid email/username or password');
  }

  const tokenPayload = {
    userId: user.id,
    roleId: user.roleId,
    roleName: user.role.name,
  };

  const accessToken = signAccessToken(tokenPayload);
  const refreshToken = signRefreshToken(tokenPayload);

  const ttlMs = rememberMe
    ? parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN)
    : 12 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    }),
    prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt,
        ipAddress: req?.ip || null,
        userAgent: (req?.headers['user-agent'] || '').slice(0, 255),
      },
    }),
  ]);

  await recordAuditLog({
    userId: user.id,
    action: 'LOGIN',
    module: 'Auth',
    entityType: 'User',
    entityId: user.id,
    newValues: { rememberMe },
    req,
  });

  return {
    accessToken,
    refreshToken,
    rememberMe,
    cookieMaxAgeMs: ttlMs,
    user: formatAuthUser(user),
  };
}

async function refreshSession({ refreshToken, req }) {
  if (!refreshToken) {
    throw new ApiError(401, 'Session expired. Please sign in again.', null, 'SESSION_EXPIRED');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new ApiError(401, 'Session expired. Please sign in again.', null, 'SESSION_EXPIRED');
  }

  const tokenHash = hashToken(refreshToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: { include: USER_AUTH_INCLUDE },
    },
  });

  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    throw new ApiError(401, 'Session expired. Please sign in again.', null, 'SESSION_EXPIRED');
  }

  if (!stored.user || !stored.user.isActive || stored.user.deletedAt || stored.user.id !== decoded.userId) {
    throw new ApiError(401, 'Account is inactive', null, 'ACCOUNT_INACTIVE');
  }

  const tokenPayload = {
    userId: stored.user.id,
    roleId: stored.user.roleId,
    roleName: stored.user.role.name,
  };

  const newAccessToken = signAccessToken(tokenPayload);
  const newRefreshToken = signRefreshToken(tokenPayload);
  const ttlMs = parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN);
  const expiresAt = new Date(Date.now() + ttlMs);

  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    }),
    prisma.refreshToken.create({
      data: {
        userId: stored.user.id,
        tokenHash: hashToken(newRefreshToken),
        expiresAt,
        ipAddress: req?.ip || null,
        userAgent: (req?.headers['user-agent'] || '').slice(0, 255),
      },
    }),
  ]);

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    cookieMaxAgeMs: ttlMs,
    user: formatAuthUser(stored.user),
  };
}

async function logout({ refreshToken, userId, req }) {
  if (refreshToken) {
    const tokenHash = hashToken(refreshToken);
    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  if (userId) {
    await recordAuditLog({
      userId,
      action: 'LOGOUT',
      module: 'Auth',
      entityType: 'User',
      entityId: userId,
      req,
    });
  }
}

async function getCurrentUser(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: USER_AUTH_INCLUDE,
  });

  if (!user || user.deletedAt) {
    throw new ApiError(404, 'User not found');
  }

  return formatAuthUser(user);
}

async function updateOwnProfile({ userId, data, req }) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: USER_AUTH_INCLUDE,
  });

  if (!user || !user.employee) {
    throw new ApiError(404, 'Employee profile not found');
  }

  await prisma.employee.update({
    where: { id: user.employee.id },
    data: {
      ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
      ...(data.address !== undefined ? { address: data.address || null } : {}),
      ...(data.emergencyContact !== undefined
        ? { emergencyContact: data.emergencyContact || null }
        : {}),
    },
  });

  await recordAuditLog({
    userId,
    action: 'UPDATE_PROFILE',
    module: 'Auth',
    entityType: 'Employee',
    entityId: user.employee.id,
    newValues: data,
    req,
  });

  return getCurrentUser(userId);
}

async function changePassword({ userId, currentPassword, newPassword, req }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const valid = await comparePassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    }),
    prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    userId,
    action: 'CHANGE_PASSWORD',
    module: 'Auth',
    entityType: 'User',
    entityId: userId,
    req,
  });
}

async function forgotPassword({ identifier, req }) {
  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      isActive: true,
      OR: [{ email: identifier }, { username: identifier }],
    },
  });

  if (!user) {
    // Do not reveal account existence
    return { devResetToken: null };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
        ipAddress: req?.ip || null,
      },
    }),
  ]);

  await recordAuditLog({
    userId: user.id,
    action: 'FORGOT_PASSWORD_REQUEST',
    module: 'Auth',
    entityType: 'User',
    entityId: user.id,
    req,
  });

  return {
    devResetToken: env.NODE_ENV === 'development' ? rawToken : null,
  };
}

async function resetPassword({ token, newPassword, req }) {
  const tokenHash = hashToken(token);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!record || record.usedAt || record.expiresAt < new Date() || !record.user || !record.user.isActive) {
    throw new ApiError(400, 'Password reset link is invalid or has expired');
  }

  const passwordHash = await hashPassword(newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    userId: record.userId,
    action: 'PASSWORD_RESET',
    module: 'Auth',
    entityType: 'User',
    entityId: record.userId,
    req,
  });
}

module.exports = {
  login,
  refreshSession,
  logout,
  getCurrentUser,
  updateOwnProfile,
  changePassword,
  forgotPassword,
  resetPassword,
};
