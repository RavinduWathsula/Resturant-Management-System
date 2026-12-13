const prisma = require('../config/prisma');

async function recordAuditLog({
  userId = null,
  action,
  module,
  entityType,
  entityId = null,
  oldValues = null,
  newValues = null,
  req = null,
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        module,
        entityType,
        entityId: entityId !== null && entityId !== undefined ? String(entityId) : null,
        oldValuesJson: oldValues,
        newValuesJson: newValues,
        ipAddress: req ? req.ip || req.headers['x-forwarded-for'] || null : null,
        userAgent: req ? (req.headers['user-agent'] || '').slice(0, 255) : null,
      },
    });
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}

module.exports = { recordAuditLog };
