require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { seedProduction } = require('./seed.production');
const { seedDemo } = require('./seed.demo');

const prisma = new PrismaClient();

async function main() {
  const shouldSeedDemo =
    process.env.SEED_DEMO === 'true' || process.argv.includes('--demo');

  const context = await seedProduction(prisma);

  if (shouldSeedDemo) {
    await seedDemo(prisma, context);
  } else {
    console.log(
      '[SEED] Skipping demo data (run with "npm run seed:demo" or SEED_DEMO=true to include realistic demo records).'
    );
  }
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
