const express = require('express');
const prisma = require('../../config/prisma');
const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  requirePermission('audit.view'),
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const skip = (page - 1) * limit;
    const { module: mod, action } = req.query;

    const where = {
      ...(mod ? { module: mod } : {}),
      ...(action ? { action } : {}),
    };

    const [total, logs] = await prisma.$transaction([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              employee: { select: { fullName: true, employeeCode: true } },
            },
          },
        },
      }),
    ]);

    return sendSuccess(res, {
      data: logs,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  })
);

module.exports = router;
