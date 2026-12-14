const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const { toCents, centsToNumber } = require('../../utils/money');

function formatSupplier(s) {
  const activePOs = (s.purchaseOrders || []).filter((po) => po.status !== 'CANCELLED');
  const totalBilledCents = activePOs.reduce((sum, po) => sum + toCents(po.totalAmount), 0);
  const totalPaidCents = activePOs.reduce((sum, po) => sum + toCents(po.paidAmount), 0);
  const outstandingCents = Math.max(0, totalBilledCents - totalPaidCents);

  return {
    id: s.id,
    name: s.name,
    contactPerson: s.contactPerson,
    phone: s.phone,
    email: s.email,
    address: s.address,
    taxId: s.taxId,
    paymentTerms: s.paymentTerms,
    productsSupplied: s.productsSupplied,
    isActive: s.isActive,
    purchaseOrderCount: activePOs.length,
    totalPurchased: centsToNumber(totalBilledCents),
    outstandingBalance: centsToNumber(outstandingCents),
    createdAt: s.createdAt,
  };
}

async function listSuppliers({ search = '', activeOnly = '' } = {}) {
  const suppliers = await prisma.supplier.findMany({
    where: {
      deletedAt: null,
      ...(activeOnly === 'true' ? { isActive: true } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { contactPerson: { contains: search } },
              { productsSupplied: { contains: search } },
              { phone: { contains: search } },
            ],
          }
        : {}),
    },
    include: {
      purchaseOrders: {
        select: { id: true, status: true, totalAmount: true, paidAmount: true },
      },
    },
    orderBy: { name: 'asc' },
  });

  return suppliers.map(formatSupplier);
}

async function getSupplierById(id) {
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: {
      purchaseOrders: {
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: {
          id: true,
          poNumber: true,
          status: true,
          paymentStatus: true,
          totalAmount: true,
          paidAmount: true,
          expectedDate: true,
          createdAt: true,
        },
      },
    },
  });

  if (!supplier || supplier.deletedAt) throw new ApiError(404, 'Supplier not found');

  return {
    ...formatSupplier(supplier),
    purchaseHistory: supplier.purchaseOrders.map((po) => ({
      ...po,
      totalAmount: Number(po.totalAmount),
      paidAmount: Number(po.paidAmount),
      balanceDue: centsToNumber(Math.max(0, toCents(po.totalAmount) - toCents(po.paidAmount))),
    })),
  };
}

async function createSupplier({ data, actorId, req }) {
  const created = await prisma.supplier.create({
    data: {
      name: data.name,
      contactPerson: data.contactPerson || null,
      phone: data.phone || null,
      email: data.email || null,
      address: data.address || null,
      taxId: data.taxId || null,
      paymentTerms: data.paymentTerms || null,
      productsSupplied: data.productsSupplied || null,
      isActive: data.isActive ?? true,
    },
    include: { purchaseOrders: true },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CREATE',
    module: 'Suppliers',
    entityType: 'Supplier',
    entityId: created.id,
    newValues: { name: created.name },
    req,
  });

  return formatSupplier(created);
}

async function updateSupplier({ id, data, actorId, req }) {
  const existing = await prisma.supplier.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) throw new ApiError(404, 'Supplier not found');

  const updated = await prisma.supplier.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.contactPerson !== undefined ? { contactPerson: data.contactPerson || null } : {}),
      ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
      ...(data.email !== undefined ? { email: data.email || null } : {}),
      ...(data.address !== undefined ? { address: data.address || null } : {}),
      ...(data.taxId !== undefined ? { taxId: data.taxId || null } : {}),
      ...(data.paymentTerms !== undefined ? { paymentTerms: data.paymentTerms || null } : {}),
      ...(data.productsSupplied !== undefined ? { productsSupplied: data.productsSupplied || null } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
    include: { purchaseOrders: true },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'UPDATE',
    module: 'Suppliers',
    entityType: 'Supplier',
    entityId: id,
    newValues: { name: updated.name, isActive: updated.isActive },
    req,
  });

  return formatSupplier(updated);
}

module.exports = {
  formatSupplier,
  listSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
};
