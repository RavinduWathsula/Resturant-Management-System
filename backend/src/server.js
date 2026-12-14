const http = require('http');
const env = require('./config/env');
const app = require('./app');
const prisma = require('./config/prisma');
const logger = require('./utils/logger');
const { initSocket } = require('./config/socket');

const server = http.createServer(app);
const io = initSocket(server);
app.set('io', io);

let isShuttingDown = false;

async function gracefulShutdown(signal, exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.warn(`Received ${signal}. Starting graceful shutdown...`);

  const failsafe = setTimeout(() => {
    logger.error('Graceful shutdown timed out after 10s. Forcing exit.');
    process.exit(1);
  }, 10000);
  failsafe.unref();

  try {
    if (io) {
      await new Promise((resolve) => io.close(() => resolve()));
    }
    await new Promise((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
    logger.info('HTTP server, Socket.IO, and MySQL Prisma pool closed cleanly.');
    process.exit(exitCode);
  } catch (err) {
    logger.error('Error during graceful shutdown', err);
    process.exit(1);
  }
}

async function start() {
  try {
    await prisma.$connect();
    logger.info('Connected to MySQL database via Prisma.');

    server.listen(env.PORT, () => {
      logger.info(`RestroCore RMS API & Socket.IO listening on port ${env.PORT}`, {
        env: env.NODE_ENV,
      });
    });
  } catch (err) {
    logger.error('Failed to start server', err);
    process.exit(1);
  }
}

process.on('SIGINT', () => gracefulShutdown('SIGINT', 0));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM', 0));
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception', err);
  gracefulShutdown('uncaughtException', 1);
});
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection', reason instanceof Error ? reason : { reason });
  gracefulShutdown('unhandledRejection', 1);
});

start();
