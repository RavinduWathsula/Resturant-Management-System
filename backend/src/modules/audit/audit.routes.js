const express = require('express');
const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const { authenticate } = require('../../middleware/auth.middleware');
const { requirePermission } = require('../../middleware/rbac.middleware');

const router = express.Router();

router.use(authenticate);

function buildAuditWhere(query = {}) {
  const where = {};
  if (query.module) where.module = query.module;
  if (query.action) where.action = query.action;
  if (query.userId) where.userId = Number(query.userId);
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt.gte = new Date(`${query.from}T00:00:00.000Z`);
    if (query.to) where.createdAt.lte = new Date(`${query.to}T23:59:59.999Z`);
  }
  if (query.search && String(query.search).trim()) {
    const q = String(query.search).trim();
    where.OR = [
      { action: { contains: q } },
      { module: { contains: q } },
      { entityType: { contains: q } },
      { entityId: { contains: q } },
      { ipAddress: { contains: q } },
      { user: { email: { contains: q } } },
    ];
  }
  return where;
}

function escapeCsv(v) {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

router.get(
  '/',
  requirePermission('audit.view'),
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const skip = (page - 1) * limit;
    const where = buildAuditWhere(req.query);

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
      meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

router.get(
  '/export',
  requirePermission('audit.export'),
  asyncHandler(async (req, res) => {
    const where = buildAuditWhere(req.query);
    const logs = await prisma.auditLog.findMany({
      where,
      take: 1000,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            email: true,
            employee: { select: { fullName: true } },
          },
        },
      },
    });

    const header = 'Timestamp,User,Action,Module,EntityType,EntityId,IPAddress,Changes';
    const lines = logs.map((l) =>
      [
        l.createdAt.toISOString(),
        l.user?.employee?.fullName || l.user?.email || 'System',
        l.action,
        l.module,
        l.entityType,
        l.entityId || '',
        l.ipAddress || '',
        l.newValuesJson ? JSON.stringify(l.newValuesJson) : '',
      ]
        .map(escapeCsv)
        .join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="audit-logs.csv"');
    res.send('\uFEFF' + [header, ...lines].join('\r\n'));
  })
);

// Strictly enforce audit log immutability — no user can modify or delete audit logs
const rejectMutation = (req, res, next) =>
  next(new ApiError(403, 'Audit logs are immutable and cannot be modified or deleted.'));

router.put('/:id', rejectMutation);
router.patch('/:id', rejectMutation);
router.delete('/:id', rejectMutation);

module.exports = router;
