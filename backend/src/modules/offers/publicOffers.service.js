const prisma = require('../../config/prisma');

async function listCurrentOffers(now = new Date()) {
  const offers = await prisma.discount.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    orderBy: [{ endsAt: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      code: true,
      name: true,
      type: true,
      value: true,
      minOrderAmount: true,
      maxDiscount: true,
      startsAt: true,
      endsAt: true,
    },
  });

  return offers.map((offer) => ({
    ...offer,
    value: Number(offer.value),
    minOrderAmount: Number(offer.minOrderAmount),
    maxDiscount: offer.maxDiscount === null ? null : Number(offer.maxDiscount),
  }));
}

module.exports = { listCurrentOffers };
