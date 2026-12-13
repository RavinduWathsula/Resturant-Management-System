const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { verifyAccessToken } = require('../utils/jwt');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication token is required');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new ApiError(401, 'Authentication token is required');
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      throw new ApiError(401, 'Invalid or expired access token', null, 'TOKEN_EXPIRED');
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        role: {
          include: {
            rolePermissions: {
              include: { permission: true },
            },
          },
        },
        employee: true,
      },
    });

    if (!user || !user.isActive || user.deletedAt) {
      throw new ApiError(401, 'Account is inactive or no longer exists');
    }

    const permissions = new Set(user.role.rolePermissions.map((rp) => rp.permission.key));

    req.user = {
      id: user.id,
      email: user.email,
      roleId: user.roleId,
      roleName: user.role.name,
      permissions,
      staffProfile: user.employee,
      employee: user.employee,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { authenticate };
