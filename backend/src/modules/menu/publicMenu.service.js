const prisma = require('../../config/prisma');

const PUBLIC_ITEM_WHERE = {
  deletedAt: null,
  isActive: true,
  isAvailable: true,
  isSoldOut: false,
  category: { is: { deletedAt: null, isActive: true } },
};

async function listCategories() {
  const categories = await prisma.menuCategory.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      items: { some: PUBLIC_ITEM_WHERE },
    },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      description: true,
      _count: { select: { items: { where: PUBLIC_ITEM_WHERE } } },
    },
  });

  return categories.map(({ _count, ...category }) => ({ ...category, itemCount: _count.items }));
}

async function listItems(categoryId = null) {
  const since = new Date();
  since.setDate(since.getDate() - 30);

  const [items, recentSales] = await Promise.all([
    prisma.menuItem.findMany({
      where: { ...PUBLIC_ITEM_WHERE, ...(categoryId ? { categoryId } : {}) },
      orderBy: [{ categoryId: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        categoryId: true,
        name: true,
        description: true,
        basePrice: true,
        imageUrl: true,
        isVeg: true,
        category: { select: { id: true, name: true } },
        variants: {
          where: { deletedAt: null, isActive: true },
          orderBy: { price: 'asc' },
          select: { id: true, name: true, price: true, isDefault: true },
        },
      },
    }),
    prisma.orderItem.groupBy({
      by: ['menuItemId'],
      where: {
        createdAt: { gte: since },
        status: { not: 'CANCELLED' },
        order: {
          is: {
            createdAt: { gte: since },
            status: { in: ['SERVED', 'COMPLETED'] },
          },
        },
      },
      _sum: { quantity: true },
    }),
  ]);

  const salesByMenuItem = new Map(
    recentSales.map((sale) => [sale.menuItemId, sale._sum.quantity || 0])
  );
  const sorted = [...items].sort((a, b) => {
    const salesDifference = (salesByMenuItem.get(b.id) || 0) - (salesByMenuItem.get(a.id) || 0);
    return salesDifference || a.categoryId - b.categoryId || a.name.localeCompare(b.name);
  });

  let popularCount = 0;
  return sorted.map((item) => {
    const soldQuantity30d = salesByMenuItem.get(item.id) || 0;
    const isPopular = soldQuantity30d > 0 && popularCount < 3;
    if (isPopular) popularCount += 1;

    return {
      id: item.id,
      categoryId: item.categoryId,
      categoryName: item.category.name,
      name: item.name,
      description: item.description,
      basePrice: Number(item.basePrice),
      imageUrl: item.imageUrl,
      isVeg: item.isVeg,
      isPopular,
      variants: item.variants.map((variant) => ({
        id: variant.id,
        name: variant.name,
        price: Number(variant.price),
        isDefault: variant.isDefault,
      })),
    };
  });
}

module.exports = { listCategories, listItems };
