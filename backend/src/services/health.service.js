const prisma = require('../config/prisma');

async function getHealthStatus() {
  const startedAt = Date.now();
  let dbStatus = 'disconnected';
  let dbLatencyMs = null;

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = 'connected';
    dbLatencyMs = Date.now() - startedAt;
  } catch {
    dbStatus = 'disconnected';
  }

  return {
    status: dbStatus === 'connected' ? 'ok' : 'degraded',
    service: 'RestroCore RMS API',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      provider: 'mysql',
      status: dbStatus,
      latencyMs: dbLatencyMs,
    },
  };
}

module.exports = { getHealthStatus };
