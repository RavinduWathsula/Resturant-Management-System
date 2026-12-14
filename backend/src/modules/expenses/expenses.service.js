const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { toCents, centsToDecimalString, centsToNumber } = require('../../utils/money');
const { recordAuditLog } = require('../../utils/audit');

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Rent', description: 'Monthly restaurant premises lease and rent' },
  { name: 'Electricity', description: 'CEB / LECO power and generator fuel bills' },
  { name: 'Water', description: 'NWSDB water supply and filtration charges' },
  { name: 'Internet', description: 'Fiber broadband, POS connectivity, and phone bills' },
  { name: 'Salaries', description: 'Staff salaries, EPF/ETF, overtime, and allowances' },
  { name: 'Equipment', description: 'Kitchen appliances, POS hardware, and utensils' },
  { name: 'Maintenance', description: 'Repairs, AC servicing, plumbing, and electrical' },
  { name: 'Cleaning', description: 'Sanitation supplies, pest control, and waste disposal' },
  { name: 'Transportation', description: 'Delivery fuel, courier fees, and procurement transport' },
  { name: 'Other expenses', description: 'Miscellaneous operational and administrative costs' },
];

const RECEIPT_DIR = path.resolve(__dirname, '../../../uploads/receipts');
const ALLOWED_RECEIPT_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

function saveReceiptFile(dataUrl, originalName) {
  if (!dataUrl) return null;
  const match = String(dataUrl).match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (!match) {
    throw new ApiError(400, 'Invalid receipt file format. Upload JPG, PNG, WEBP, or PDF.');
  }
  const mime = match[1].toLowerCase();
  const ext = ALLOWED_RECEIPT_MIME[mime];
  if (!ext) {
    throw new ApiError(400, 'Unsupported receipt file type. Allowed: JPG, PNG, WEBP, PDF.');
  }
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length > 4 * 1024 * 1024) {
    throw new ApiError(400, 'Receipt file exceeds the 4 MB size limit.');
  }
  fs.mkdirSync(RECEIPT_DIR, { recursive: true });
  const fileName = `exp-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  fs.writeFileSync(path.join(RECEIPT_DIR, fileName), buf);
  return {
    receiptUrl: `/uploads/receipts/${fileName}`,
    receiptFileName: originalName || fileName,
  };
}

function parseDateBoundary(dateStr, endOfDay = false) {
  if (!dateStr) return null;
  return new Date(`${dateStr}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`);
}

function escapeCsv(val) {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

async function ensureDefaultCategories() {
  const existingCount = await prisma.expenseCategory.count({ where: { deletedAt: null } });
  if (existingCount === 0) {
    for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
      await prisma.expenseCategory.upsert({
        where: { name: cat.name },
        update: {},
        create: cat,
      });
    }
  }
}

async function listCategories() {
  await ensureDefaultCategories();
  return prisma.expenseCategory.findMany({
    where: { deletedAt: null, isActive: true },
    orderBy: { name: 'asc' },
    include: {
      _count: { select: { expenses: true } },
    },
  });
}

async function createCategory(data, actor) {
  const existing = await prisma.expenseCategory.findUnique({ where: { name: data.name } });
  if (existing && !existing.deletedAt) {
    throw new ApiError(409, `Expense category "${data.name}" already exists.`);
  }
  const category = existing
    ? await prisma.expenseCategory.update({
        where: { id: existing.id },
        data: { deletedAt: null, isActive: true, description: data.description || null },
      })
    : await prisma.expenseCategory.create({
        data: { name: data.name, description: data.description || null },
      });

  await recordAuditLog({
    userId: actor.id,
    action: 'CREATE',
    module: 'Expenses',
    entityType: 'ExpenseCategory',
    entityId: String(category.id),
    newValues: { name: category.name },
  });
  return category;
}

function buildExpenseWhere(query = {}) {
  const where = { deletedAt: null };
  if (query.categoryId) where.categoryId = Number(query.categoryId);
  if (query.status) where.status = query.status;
  if (query.paymentMethod) where.paymentMethod = query.paymentMethod;
  if (query.from || query.to) {
    where.expenseDate = {};
    if (query.from) where.expenseDate.gte = parseDateBoundary(query.from, false);
    if (query.to) where.expenseDate.lte = parseDateBoundary(query.to, true);
  }
  if (query.search) {
    const q = String(query.search).trim();
    where.OR = [
      { title: { contains: q } },
      { referenceNo: { contains: q } },
      { notes: { contains: q } },
      { category: { name: { contains: q } } },
    ];
  }
  return where;
}

async function listExpenses(query = {}) {
  await ensureDefaultCategories();
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const sortFieldMap = {
    expenseDate: 'expenseDate',
    amount: 'amount',
    title: 'title',
    status: 'status',
    createdAt: 'createdAt',
  };
  const sortBy = sortFieldMap[query.sortBy] || 'expenseDate';
  const sortDir = query.sortDir === 'asc' ? 'asc' : 'desc';

  const where = buildExpenseWhere(query);

  const [total, items, allMatching] = await Promise.all([
    prisma.expense.count({ where }),
    prisma.expense.findMany({
      where,
      orderBy: [{ [sortBy]: sortDir }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        category: { select: { id: true, name: true } },
        recordedBy: { select: { id: true, email: true, employee: { select: { fullName: true } } } },
        approvedBy: { select: { id: true, email: true, employee: { select: { fullName: true } } } },
        voidedBy: { select: { id: true, email: true, employee: { select: { fullName: true } } } },
      },
    }),
    prisma.expense.findMany({
      where,
      select: { amount: true, status: true },
    }),
  ]);

  let approvedCents = 0;
  let pendingCents = 0;
  let rejectedCents = 0;
  let voidedCents = 0;

  for (const row of allMatching) {
    const cents = toCents(row.amount);
    if (row.status === 'APPROVED') approvedCents += cents;
    else if (row.status === 'PENDING') pendingCents += cents;
    else if (row.status === 'REJECTED') rejectedCents += cents;
    else if (row.status === 'VOIDED') voidedCents += cents;
  }

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    summary: {
      approvedTotal: centsToNumber(approvedCents),
      pendingTotal: centsToNumber(pendingCents),
      rejectedTotal: centsToNumber(rejectedCents),
      voidedTotal: centsToNumber(voidedCents),
      activeCount: allMatching.filter((r) => r.status !== 'VOIDED').length,
    },
  };
}

async function createExpense(data, actor) {
  const category = await prisma.expenseCategory.findFirst({
    where: { id: data.categoryId, deletedAt: null },
  });
  if (!category) {
    throw new ApiError(404, 'Expense category not found.');
  }

  const amountCents = toCents(data.amount);
  const receipt = data.receiptDataUrl ? saveReceiptFile(data.receiptDataUrl, data.receiptFileName) : null;
  const branchId = actor.employee?.branchId || null;

  const expense = await prisma.expense.create({
    data: {
      branchId,
      categoryId: data.categoryId,
      title: data.title,
      amount: centsToDecimalString(amountCents),
      expenseDate: parseDateBoundary(data.expenseDate, false),
      paymentMethod: data.paymentMethod || 'CASH',
      referenceNo: data.referenceNo || null,
      notes: data.notes || null,
      receiptUrl: receipt?.receiptUrl || null,
      receiptFileName: receipt?.receiptFileName || null,
      status: 'PENDING',
      recordedById: actor.id,
    },
    include: {
      category: { select: { id: true, name: true } },
    },
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'CREATE',
    module: 'Expenses',
    entityType: 'Expense',
    entityId: String(expense.id),
    newValues: {
      title: expense.title,
      category: category.name,
      amount: centsToNumber(amountCents),
      expenseDate: data.expenseDate,
    },
  });

  return expense;
}

async function updateExpense(id, data, actor) {
  const existing = await prisma.expense.findFirst({
    where: { id: Number(id), deletedAt: null },
  });
  if (!existing) throw new ApiError(404, 'Expense record not found.');

  if (existing.status === 'VOIDED') {
    throw new ApiError(400, 'Voided expense records cannot be edited.');
  }
  if (existing.status === 'APPROVED') {
    throw new ApiError(400, 'Approved expenses cannot be edited directly. Void and re-record instead.');
  }

  const updateData = {};
  if (data.categoryId !== undefined) updateData.categoryId = data.categoryId;
  if (data.title !== undefined) updateData.title = data.title;
  if (data.amount !== undefined) updateData.amount = centsToDecimalString(toCents(data.amount));
  if (data.expenseDate !== undefined) updateData.expenseDate = parseDateBoundary(data.expenseDate, false);
  if (data.paymentMethod !== undefined) updateData.paymentMethod = data.paymentMethod;
  if (data.referenceNo !== undefined) updateData.referenceNo = data.referenceNo || null;
  if (data.notes !== undefined) updateData.notes = data.notes || null;
  if (existing.status === 'REJECTED') {
    updateData.status = 'PENDING';
    updateData.rejectionReason = null;
  }

  if (data.receiptDataUrl) {
    const receipt = saveReceiptFile(data.receiptDataUrl, data.receiptFileName);
    updateData.receiptUrl = receipt.receiptUrl;
    updateData.receiptFileName = receipt.receiptFileName;
  }

  const updated = await prisma.expense.update({
    where: { id: existing.id },
    data: updateData,
    include: { category: { select: { id: true, name: true } } },
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'UPDATE',
    module: 'Expenses',
    entityType: 'Expense',
    entityId: String(updated.id),
    oldValues: { title: existing.title, amount: Number(existing.amount), status: existing.status },
    newValues: { title: updated.title, amount: Number(updated.amount), status: updated.status },
  });

  return updated;
}

async function reviewExpense(id, { action, reason }, actor) {
  const existing = await prisma.expense.findFirst({
    where: { id: Number(id), deletedAt: null },
  });
  if (!existing) throw new ApiError(404, 'Expense record not found.');
  if (existing.status !== 'PENDING') {
    throw new ApiError(400, `Only PENDING expenses can be reviewed (current: ${existing.status}).`);
  }

  const nextStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
  if (nextStatus === 'REJECTED' && !reason?.trim()) {
    throw new ApiError(400, 'Please provide a reason when rejecting an expense.');
  }

  const updated = await prisma.expense.update({
    where: { id: existing.id },
    data: {
      status: nextStatus,
      approvedById: actor.id,
      approvedAt: new Date(),
      rejectionReason: nextStatus === 'REJECTED' ? reason.trim() : null,
    },
    include: { category: { select: { id: true, name: true } } },
  });

  await recordAuditLog({
    userId: actor.id,
    action: nextStatus,
    module: 'Expenses',
    entityType: 'Expense',
    entityId: String(updated.id),
    oldValues: { status: existing.status },
    newValues: { status: nextStatus, rejectionReason: updated.rejectionReason },
  });

  return updated;
}

async function voidExpense(id, { reason }, actor) {
  const existing = await prisma.expense.findFirst({
    where: { id: Number(id), deletedAt: null },
  });
  if (!existing) throw new ApiError(404, 'Expense record not found.');
  if (existing.status === 'VOIDED') {
    throw new ApiError(400, 'Expense is already voided.');
  }

  const updated = await prisma.expense.update({
    where: { id: existing.id },
    data: {
      status: 'VOIDED',
      voidedById: actor.id,
      voidedAt: new Date(),
      voidReason: reason.trim(),
    },
    include: { category: { select: { id: true, name: true } } },
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'VOID',
    module: 'Expenses',
    entityType: 'Expense',
    entityId: String(updated.id),
    oldValues: { status: existing.status, amount: Number(existing.amount) },
    newValues: { status: 'VOIDED', voidReason: updated.voidReason },
  });

  return updated;
}

async function exportExpensesCsv(query = {}) {
  const where = buildExpenseWhere(query);
  const rows = await prisma.expense.findMany({
    where,
    orderBy: [{ expenseDate: 'desc' }, { id: 'desc' }],
    include: {
      category: { select: { name: true } },
      recordedBy: { select: { email: true, employee: { select: { fullName: true } } } },
      approvedBy: { select: { email: true, employee: { select: { fullName: true } } } },
    },
  });

  const headers = [
    'ID',
    'Date',
    'Category',
    'Title',
    'Amount (LKR)',
    'Payment Method',
    'Reference No',
    'Status',
    'Recorded By',
    'Approved By',
    'Notes',
  ];

  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.id,
        r.expenseDate.toISOString().slice(0, 10),
        r.category?.name || '',
        r.title,
        Number(r.amount).toFixed(2),
        r.paymentMethod,
        r.referenceNo || '',
        r.status,
        r.recordedBy?.employee?.fullName || r.recordedBy?.email || '',
        r.approvedBy?.employee?.fullName || r.approvedBy?.email || '',
        r.notes || '',
      ]
        .map(escapeCsv)
        .join(',')
    );
  }
  return lines.join('\r\n');
}

module.exports = {
  DEFAULT_EXPENSE_CATEGORIES,
  listCategories,
  createCategory,
  listExpenses,
  createExpense,
  updateExpense,
  reviewExpense,
  voidExpense,
  exportExpensesCsv,
};
