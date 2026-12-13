const fs = require('fs');
const path = require('path');
const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const { emitToRoom } = require('../../config/socket');

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

function formatMenuItem(item) {
  return {
    id: item.id,
    foodId: item.sku || `FOOD-${String(item.id).padStart(4, '0')}`,
    sku: item.sku,
    categoryId: item.categoryId,
    categoryName: item.category?.name || 'Uncategorized',
    name: item.name,
    description: item.description,
    basePrice: Number(item.basePrice),
    costPrice: Number(item.costPrice),
    imageUrl: item.imageUrl,
    prepTimeMins: item.prepTimeMins,
    station: item.station,
    isAvailable: item.isAvailable,
    isSoldOut: item.isSoldOut,
    isVeg: item.isVeg,
    variants: (item.variants || [])
      .filter((v) => !v.deletedAt && v.isActive)
      .map((v) => ({
        id: v.id,
        name: v.name,
        price: Number(v.price),
        isDefault: v.isDefault,
      })),
    modifiers: (item.modifiers || [])
      .filter((m) => !m.deletedAt && m.isActive)
      .map((m) => ({
        id: m.id,
        name: m.name,
        modifierType: m.modifierType,
        priceDelta: Number(m.priceDelta),
      })),
    recipeSummary: item.recipe
      ? {
          id: item.recipe.id,
          versionNumber: item.recipe.versionNumber,
          estimatedCost: Number(item.recipe.estimatedCost),
        }
      : null,
    updatedAt: item.updatedAt,
  };
}

const MENU_ITEM_INCLUDE = {
  category: { select: { id: true, name: true } },
  variants: { where: { deletedAt: null, isActive: true }, orderBy: { price: 'asc' } },
  modifiers: { where: { deletedAt: null, isActive: true }, orderBy: { name: 'asc' } },
  recipe: { select: { id: true, versionNumber: true, estimatedCost: true } },
};

async function listCategories() {
  const categories = await prisma.menuCategory.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      _count: {
        select: {
          items: { where: { deletedAt: null, isActive: true } },
        },
      },
    },
  });

  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    sortOrder: c.sortOrder,
    isActive: c.isActive,
    itemCount: c._count.items,
  }));
}

async function createCategory({ data, actorId, req }) {
  const created = await prisma.menuCategory.create({
    data: {
      name: data.name,
      description: data.description || null,
      sortOrder: data.sortOrder ?? 0,
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CREATE',
    module: 'Menu',
    entityType: 'MenuCategory',
    entityId: created.id,
    newValues: created,
    req,
  });

  return created;
}

async function updateCategory({ id, data, actorId, req }) {
  const existing = await prisma.menuCategory.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) throw new ApiError(404, 'Menu category not found');

  const updated = await prisma.menuCategory.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'UPDATE',
    module: 'Menu',
    entityType: 'MenuCategory',
    entityId: id,
    oldValues: existing,
    newValues: updated,
    req,
  });

  return updated;
}

async function deleteCategory({ id, actorId, req }) {
  const existing = await prisma.menuCategory.findUnique({
    where: { id },
    include: {
      _count: { select: { items: { where: { deletedAt: null, isActive: true } } } },
    },
  });

  if (!existing || existing.deletedAt) throw new ApiError(404, 'Menu category not found');
  if (existing._count.items > 0) {
    throw new ApiError(
      400,
      `Cannot delete category "${existing.name}" while ${existing._count.items} active food item(s) belong to it.`
    );
  }

  await prisma.menuCategory.update({
    where: { id },
    data: { isActive: false, deletedAt: new Date() },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'DELETE',
    module: 'Menu',
    entityType: 'MenuCategory',
    entityId: id,
    oldValues: { name: existing.name },
    req,
  });
}

async function listMenuItems({ search = '', categoryId = null, availability = '', isVeg = '', station = '' } = {}) {
  const where = {
    deletedAt: null,
    isActive: true,
    ...(categoryId ? { categoryId: Number(categoryId) } : {}),
    ...(station ? { station } : {}),
    ...(isVeg === 'true' ? { isVeg: true } : isVeg === 'false' ? { isVeg: false } : {}),
    ...(availability === 'available'
      ? { isAvailable: true, isSoldOut: false }
      : availability === 'sold_out'
      ? { isSoldOut: true }
      : availability === 'unavailable'
      ? { isAvailable: false }
      : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search } },
            { sku: { contains: search } },
            { description: { contains: search } },
          ],
        }
      : {}),
  };

  const items = await prisma.menuItem.findMany({
    where,
    include: MENU_ITEM_INCLUDE,
    orderBy: [{ categoryId: 'asc' }, { name: 'asc' }],
  });

  return items.map(formatMenuItem);
}

async function getMenuItemById(id) {
  const item = await prisma.menuItem.findUnique({
    where: { id },
    include: MENU_ITEM_INCLUDE,
  });
  if (!item || item.deletedAt) throw new ApiError(404, 'Menu item not found');
  return formatMenuItem(item);
}

async function createMenuItem({ data, actorId, req }) {
  const cat = await prisma.menuCategory.findUnique({ where: { id: data.categoryId } });
  if (!cat || cat.deletedAt) throw new ApiError(400, 'Selected category does not exist');

  const created = await prisma.$transaction(async (tx) => {
    const item = await tx.menuItem.create({
      data: {
        categoryId: data.categoryId,
        name: data.name,
        sku: data.sku || null,
        description: data.description || null,
        basePrice: data.basePrice,
        prepTimeMins: data.prepTimeMins ?? 15,
        station: data.station || 'MAIN_KITCHEN',
        isAvailable: data.isAvailable ?? true,
        isSoldOut: data.isSoldOut ?? false,
        isVeg: data.isVeg ?? false,
      },
    });

    if (data.variants?.length) {
      await tx.menuVariant.createMany({
        data: data.variants.map((v, idx) => ({
          menuItemId: item.id,
          name: v.name,
          price: v.price,
          isDefault: v.isDefault ?? idx === 0,
        })),
      });
    }

    if (data.modifiers?.length) {
      await tx.modifier.createMany({
        data: data.modifiers.map((m) => ({
          menuItemId: item.id,
          name: m.name,
          modifierType: m.modifierType || 'MODIFIER',
          priceDelta: m.priceDelta ?? 0,
        })),
      });
    }

    return tx.menuItem.findUnique({ where: { id: item.id }, include: MENU_ITEM_INCLUDE });
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CREATE',
    module: 'Menu',
    entityType: 'MenuItem',
    entityId: created.id,
    newValues: { name: created.name, basePrice: Number(created.basePrice) },
    req,
  });

  const formatted = formatMenuItem(created);
  emitToRoom('staff:all', 'menu:updated', formatted);
  return formatted;
}

async function updateMenuItem({ id, data, actorId, req }) {
  const existing = await prisma.menuItem.findUnique({ where: { id }, include: MENU_ITEM_INCLUDE });
  if (!existing || existing.deletedAt) throw new ApiError(404, 'Menu item not found');

  const updated = await prisma.$transaction(async (tx) => {
    // Note: updating basePrice NEVER modifies historical order_items snapshots
    await tx.menuItem.update({
      where: { id },
      data: {
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.sku !== undefined ? { sku: data.sku || null } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.basePrice !== undefined ? { basePrice: data.basePrice } : {}),
        ...(data.prepTimeMins !== undefined ? { prepTimeMins: data.prepTimeMins } : {}),
        ...(data.station !== undefined ? { station: data.station } : {}),
        ...(data.isAvailable !== undefined ? { isAvailable: data.isAvailable } : {}),
        ...(data.isSoldOut !== undefined ? { isSoldOut: data.isSoldOut } : {}),
        ...(data.isVeg !== undefined ? { isVeg: data.isVeg } : {}),
      },
    });

    if (Array.isArray(data.variants)) {
      const keepIds = data.variants.filter((v) => v.id).map((v) => v.id);
      // Soft-delete removed variants so historical order_items stay intact
      await tx.menuVariant.updateMany({
        where: { menuItemId: id, deletedAt: null, ...(keepIds.length ? { id: { notIn: keepIds } } : {}) },
        data: { isActive: false, deletedAt: new Date() },
      });

      for (const v of data.variants) {
        if (v.id) {
          await tx.menuVariant.update({
            where: { id: v.id },
            data: { name: v.name, price: v.price, isDefault: Boolean(v.isDefault), isActive: true, deletedAt: null },
          });
        } else {
          await tx.menuVariant.create({
            data: { menuItemId: id, name: v.name, price: v.price, isDefault: Boolean(v.isDefault) },
          });
        }
      }
    }

    if (Array.isArray(data.modifiers)) {
      const keepIds = data.modifiers.filter((m) => m.id).map((m) => m.id);
      await tx.modifier.updateMany({
        where: { menuItemId: id, deletedAt: null, ...(keepIds.length ? { id: { notIn: keepIds } } : {}) },
        data: { isActive: false, deletedAt: new Date() },
      });

      for (const m of data.modifiers) {
        if (m.id) {
          await tx.modifier.update({
            where: { id: m.id },
            data: {
              name: m.name,
              modifierType: m.modifierType || 'MODIFIER',
              priceDelta: m.priceDelta ?? 0,
              isActive: true,
              deletedAt: null,
            },
          });
        } else {
          await tx.modifier.create({
            data: {
              menuItemId: id,
              name: m.name,
              modifierType: m.modifierType || 'MODIFIER',
              priceDelta: m.priceDelta ?? 0,
            },
          });
        }
      }
    }

    return tx.menuItem.findUnique({ where: { id }, include: MENU_ITEM_INCLUDE });
  });

  await recordAuditLog({
    userId: actorId,
    action: 'UPDATE',
    module: 'Menu',
    entityType: 'MenuItem',
    entityId: id,
    oldValues: { name: existing.name, basePrice: Number(existing.basePrice) },
    newValues: { name: updated.name, basePrice: Number(updated.basePrice) },
    req,
  });

  const formatted = formatMenuItem(updated);
  emitToRoom('staff:all', 'menu:updated', formatted);
  return formatted;
}

async function updateAvailability({ id, isAvailable, isSoldOut, actorId, req }) {
  const existing = await prisma.menuItem.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) throw new ApiError(404, 'Menu item not found');

  const updated = await prisma.menuItem.update({
    where: { id },
    data: {
      ...(isAvailable !== undefined ? { isAvailable } : {}),
      ...(isSoldOut !== undefined ? { isSoldOut } : {}),
    },
    include: MENU_ITEM_INCLUDE,
  });

  await recordAuditLog({
    userId: actorId,
    action: 'AVAILABILITY_CHANGE',
    module: 'Menu',
    entityType: 'MenuItem',
    entityId: id,
    oldValues: { isAvailable: existing.isAvailable, isSoldOut: existing.isSoldOut },
    newValues: { isAvailable: updated.isAvailable, isSoldOut: updated.isSoldOut },
    req,
  });

  const formatted = formatMenuItem(updated);
  emitToRoom('staff:all', 'menu:updated', formatted);
  return formatted;
}

async function uploadMenuImage({ id, dataUrl, actorId, req }) {
  const existing = await prisma.menuItem.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) throw new ApiError(404, 'Menu item not found');

  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
  if (!match) throw new ApiError(400, 'Invalid image format');

  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_IMAGE_BYTES) throw new ApiError(400, 'Image must be 2MB or smaller');

  const dir = path.join(__dirname, '..', '..', '..', 'uploads', 'menu');
  fs.mkdirSync(dir, { recursive: true });
  const filename = `menu-${id}-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(dir, filename), buffer);

  const imageUrl = `/uploads/menu/${filename}`;
  const updated = await prisma.menuItem.update({
    where: { id },
    data: { imageUrl },
    include: MENU_ITEM_INCLUDE,
  });

  await recordAuditLog({
    userId: actorId,
    action: 'UPLOAD_IMAGE',
    module: 'Menu',
    entityType: 'MenuItem',
    entityId: id,
    newValues: { imageUrl },
    req,
  });

  return formatMenuItem(updated);
}

async function deleteMenuItem({ id, actorId, req }) {
  const existing = await prisma.menuItem.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) throw new ApiError(404, 'Menu item not found');

  await prisma.menuItem.update({
    where: { id },
    data: { isActive: false, isAvailable: false, deletedAt: new Date() },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'DELETE',
    module: 'Menu',
    entityType: 'MenuItem',
    entityId: id,
    oldValues: { name: existing.name },
    req,
  });

  emitToRoom('staff:all', 'menu:deleted', { id });
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listMenuItems,
  getMenuItemById,
  createMenuItem,
  updateMenuItem,
  updateAvailability,
  uploadMenuImage,
  deleteMenuItem,
};
