const ApiError = require('../utils/ApiError');

function requirePermission(...requiredPermissions) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }

    const userPermissions = req.user.permissions || new Set();
    const hasAll = requiredPermissions.every((perm) => userPermissions.has(perm));

    if (!hasAll) {
      return next(
        new ApiError(
          403,
          'You do not have permission to perform this action',
          { required: requiredPermissions },
          'FORBIDDEN'
        )
      );
    }

    return next();
  };
}

function requireAnyPermission(...allowedPermissions) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }

    const userPermissions = req.user.permissions || new Set();
    const hasAny = allowedPermissions.some((perm) => userPermissions.has(perm));

    if (!hasAny) {
      return next(
        new ApiError(
          403,
          'You do not have permission to perform this action',
          { requiredAny: allowedPermissions },
          'FORBIDDEN'
        )
      );
    }

    return next();
  };
}

module.exports = { requirePermission, requireAnyPermission };
