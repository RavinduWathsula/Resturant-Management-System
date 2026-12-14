const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/ApiError');
const reportsService = require('./reports.service');

function assertFinancialPermission(req, type) {
  if (reportsService.isFinancialReport(type)) {
    const perms = req.user?.permissions || [];
    if (!perms.includes('reports.financial')) {
      throw new ApiError(403, 'You do not have permission to access financial reports.');
    }
  }
}

const getAnalytics = asyncHandler(async (req, res) => {
  const data = await reportsService.getAnalyticsDashboard(req.query);
  res.json({ success: true, data });
});

const getReport = asyncHandler(async (req, res) => {
  const { type } = req.params;
  assertFinancialPermission(req, type);
  const report = await reportsService.generateReport(type, req.query);
  const { allRows, ...payload } = report;
  res.json({ success: true, data: payload });
});

const exportReport = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const format = String(req.query.format || 'csv').toLowerCase();
  assertFinancialPermission(req, type);

  const report = await reportsService.generateReport(type, { ...req.query, page: 1, limit: 200 });
  const fileBase = `${type}-report-${report.range.from}-to-${report.range.to}`;

  if (format === 'excel' || format === 'xls') {
    const xml = reportsService.formatReportExcelXml(report);
    res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileBase}.xls"`);
    return res.send(xml);
  }

  const csv = reportsService.formatReportCsv(report);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${fileBase}.csv"`);
  return res.send(csv);
});

module.exports = {
  getAnalytics,
  getReport,
  exportReport,
};
