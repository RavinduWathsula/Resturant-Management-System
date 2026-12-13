const http = require('http');
const env = require('./config/env');
const app = require('./app');
const prisma = require('./config/prisma');
const { initSocket } = require('./config/socket');

const server = http.createServer(app);
initSocket(server);

async function start() {
  try {
    await prisma.$connect();
    console.log('Connected to MySQL database via Prisma.');

    server.listen(env.PORT, () => {
      console.log(`RestroCore RMS API & Socket.IO listening on port ${env.PORT} (${env.NODE_ENV})`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

start();
