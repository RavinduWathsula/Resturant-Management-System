const asyncHandler = require('../../utils/asyncHandler');
const expensesService = require('./expenses.service');

const listCategories = asyncHandler(async (req, res) => {
  const categories = await expensesService.listCategories();
  res.json({ success: true, data: categories });
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await expensesService.createCategory(req.body, req.user);
  res.status(201).json({ success: true, message: 'Expense category saved.', data: category });
});

const listExpenses = asyncHandler(async (req, res) => {
  const result = await expensesService.listExpenses(req.query);
  res.json({ success: true, data: result });
});

const createExpense = asyncHandler(async (req, res) => {
  const expense = await expensesService.createExpense(req.body, req.user);
  res.status(201).json({ success: true, message: 'Expense recorded and queued for approval.', data: expense });
});

const updateExpense = asyncHandler(async (req, res) => {
  const expense = await expensesService.updateExpense(req.params.id, req.body, req.user);
  res.json({ success: true, message: 'Expense updated.', data: expense });
});

const reviewExpense = asyncHandler(async (req, res) => {
  const expense = await expensesService.reviewExpense(req.params.id, req.body, req.user);
  res.json({
    success: true,
    message: `Expense ${expense.status.toLowerCase()}.`,
    data: expense,
  });
});

const voidExpense = asyncHandler(async (req, res) => {
  const expense = await expensesService.voidExpense(req.params.id, req.body, req.user);
  res.json({ success: true, message: 'Expense voided with audit trail.', data: expense });
});

const exportExpenses = asyncHandler(async (req, res) => {
  const csv = await expensesService.exportExpensesCsv(req.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="expenses-report.csv"');
  res.send(csv);
});

module.exports = {
  listCategories,
  createCategory,
  listExpenses,
  createExpense,
  updateExpense,
  reviewExpense,
  voidExpense,
  exportExpenses,
};
