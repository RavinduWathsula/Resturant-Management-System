import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { reportsApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency as formatLkr } from '../../utils/formatters';
import { DESIGN_TOKENS } from '../../styles/tokens';
import { Badge, Button, Card, EmptyState, Input, LoadingSkeleton, PageHeader } from '../../components/ui';

const CHART_COLORS = DESIGN_TOKENS.colors.chartPalette;

const REPORT_CATALOG = [
  { key: 'sales', label: 'Sales Report', financial: true },
  { key: 'orders', label: 'Order Report', financial: false },
  { key: 'payments', label: 'Payment Report', financial: true },
  { key: 'refunds', label: 'Refund Report', financial: true },
  { key: 'food-sales', label: 'Food Sales Report', financial: false },
  { key: 'attendance', label: 'Staff Attendance Report', financial: false },
  { key: 'inventory', label: 'Inventory Report', financial: false },
  { key: 'stock-movements', label: 'Stock Movement Report', financial: false },
  { key: 'purchases', label: 'Purchase Report', financial: false },
  { key: 'expenses', label: 'Expense Report', financial: true },
  { key: 'wastage', label: 'Wastage Report', financial: false },
  { key: 'profit-loss', label: 'Profit & Loss Report', financial: true },
];

const PERIOD_PRESETS = [
  { key: 'daily', label: 'Today' },
  { key: 'weekly', label: 'Last 7 Days' },
  { key: 'monthly', label: 'This Month' },
  { key: 'yearly', label: 'This Year' },
];

function formatCellValue(key, val) {
  if (val === null || val === undefined) return '—';
  if (
    typeof val === 'number' &&
    /(amount|sales|revenue|total|profit|cost|tax|charge|discount|valuation|paid|impact)/i.test(key)
  ) {
    return formatLkr(val);
  }
  if (typeof val === 'number' && /percent/i.test(key)) {
    return `${val}%`;
  }
  return String(val);
}

export function ReportsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();

  const canFinancial = hasPermission('reports.financial');
  const canExport = hasPermission('reports.export');

  const availableReports = useMemo(
    () => REPORT_CATALOG.filter((r) => !r.financial || canFinancial),
    [canFinancial]
  );

  const [activeMode, setActiveMode] = useState(canFinancial ? 'analytics' : 'reports');
  const [period, setPeriod] = useState('monthly');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Analytics state
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Report explorer state
  const [reportType, setReportType] = useState(availableReports[0]?.key || 'orders');
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);

  const queryRange = useMemo(
    () => ({
      period,
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    }),
    [period, from, to]
  );

  const loadAnalytics = useCallback(async () => {
    if (!canFinancial) return;
    setAnalyticsLoading(true);
    try {
      const res = await reportsApi.analytics(queryRange);
      setAnalytics(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load financial analytics.');
    } finally {
      setAnalyticsLoading(false);
    }
  }, [canFinancial, queryRange, toast]);

  const loadReport = useCallback(async () => {
    setReportLoading(true);
    try {
      const res = await reportsApi.getReport(reportType, {
        ...queryRange,
        page,
        limit: 25,
        ...(search ? { search } : {}),
        ...(sortBy ? { sortBy, sortDir } : {}),
      });
      setReportData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate report.');
    } finally {
      setReportLoading(false);
    }
  }, [reportType, queryRange, page, search, sortBy, sortDir, toast]);

  useEffect(() => {
    if (activeMode === 'analytics' && canFinancial) {
      loadAnalytics();
    } else {
      loadReport();
    }
  }, [activeMode, canFinancial, loadAnalytics, loadReport]);

  const handleSort = (colKey) => {
    if (reportType === 'profit-loss') return;
    if (sortBy === colKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(colKey);
      setSortDir('desc');
    }
    setPage(1);
  };

  const handleExport = async (format) => {
    try {
      const blob = await reportsApi.exportReport(reportType, {
        ...queryRange,
        format,
        ...(search ? { search } : {}),
        ...(sortBy ? { sortBy, sortDir } : {}),
      });
      const ext = format === 'excel' ? 'xls' : 'csv';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${reportType}-report-${new Date().toISOString().slice(0, 10)}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${format.toUpperCase()} report.`);
    } catch (err) {
      toast.error('Report export failed.');
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title="Financial Analytics & Reports"
          subtitle="Live MySQL revenue, food cost, profitability analysis, and 12 exportable operational & financial reports."
          actions={
            <div className="flex items-center gap-2">
              {canFinancial && (
                <Button
                  variant={activeMode === 'analytics' ? 'primary' : 'secondary'}
                  onClick={() => setActiveMode('analytics')}
                >
                  <TrendingUp className="h-4 w-4" /> Analytics Dashboard
                </Button>
              )}
              <Button
                variant={activeMode === 'reports' ? 'primary' : 'secondary'}
                onClick={() => setActiveMode('reports')}
              >
                <BarChart3 className="h-4 w-4" /> 12 Reports Explorer
              </Button>
            </div>
          }
        />
      </div>

      {/* Period & Date Range Filter Bar */}
      <Card className="p-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PERIOD_PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  setPeriod(p.key);
                  setFrom('');
                  setTo('');
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  period === p.key && !from && !to
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
              className="w-36"
            />
            <span className="text-xs text-slate-400">to</span>
            <Input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
              className="w-36"
            />
          </div>
        </div>
      </Card>

      {/* MODE 1: ANALYTICS DASHBOARD */}
      {activeMode === 'analytics' && canFinancial && (
        <div className="space-y-6">
          {analyticsLoading || !analytics ? (
            <LoadingSkeleton rows={6} />
          ) : (
            <>
              {/* Revenue Horizons */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-4">
                  <p className="text-xs font-medium uppercase text-slate-500">Daily Revenue</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{formatLkr(analytics.kpis.dailyRevenue)}</p>
                  <p className="text-xs text-slate-400">Today (Asia/Colombo)</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs font-medium uppercase text-slate-500">Weekly Revenue</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{formatLkr(analytics.kpis.weeklyRevenue)}</p>
                  <p className="text-xs text-slate-400">Last 7 days</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs font-medium uppercase text-slate-500">Monthly Revenue</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{formatLkr(analytics.kpis.monthlyRevenue)}</p>
                  <p className="text-xs text-slate-400">Month to date</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs font-medium uppercase text-slate-500">Yearly Revenue</p>
                  <p className="mt-1 text-2xl font-bold text-brand-700">{formatLkr(analytics.kpis.yearlyRevenue)}</p>
                  <p className="text-xs text-slate-400">Year to date</p>
                </Card>
              </div>

              {/* Profitability & Efficiency KPIs */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <Card className="p-4">
                  <p className="text-xs font-medium text-slate-500">Total Orders / AOV</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{analytics.kpis.totalOrders}</p>
                  <p className="text-xs text-slate-500">Avg: {formatLkr(analytics.kpis.averageOrderValue)}</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs font-medium text-slate-500">Est. Food Cost</p>
                  <p className="mt-1 text-xl font-bold text-amber-700">{formatLkr(analytics.kpis.foodCost)}</p>
                  <p className="text-xs text-slate-500">{analytics.kpis.foodCostPercent}% of Net Revenue</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs font-medium text-slate-500">Est. Gross Profit</p>
                  <p className="mt-1 text-xl font-bold text-emerald-700">
                    {formatLkr(analytics.kpis.estimatedGrossProfit)}
                  </p>
                  <p className="text-xs text-emerald-600">Margin: {analytics.kpis.grossMarginPercent}%</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs font-medium text-slate-500">Est. Operating Profit</p>
                  <p
                    className={`mt-1 text-xl font-bold ${
                      analytics.kpis.estimatedOperatingProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {formatLkr(analytics.kpis.estimatedOperatingProfit)}
                  </p>
                  <p className="text-xs text-slate-500">Op. Margin: {analytics.kpis.operatingMarginPercent}%</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs font-medium text-slate-500">Inventory Valuation</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {formatLkr(analytics.kpis.inventoryValuation)}
                  </p>
                  <p className="text-xs text-slate-400">Current stock at cost</p>
                </Card>
              </div>

              {/* Charts Row 1 */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card className="p-5">
                  <h3 className="mb-4 text-sm font-semibold text-slate-800">
                    Revenue Trend ({analytics.range.from} to {analytics.range.to})
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics.revenueTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#ffffff',
                            borderRadius: '12px',
                            border: '1px solid #e2e8f0',
                            boxShadow: '0 8px 24px -4px rgb(15 23 42 / 0.12)',
                            fontSize: '12px',
                          }}
                          formatter={(v) => formatLkr(v)}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke={DESIGN_TOKENS.colors.brand}
                          fill="#ffedd5"
                          strokeWidth={2.2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card className="p-5">
                  <h3 className="mb-4 text-sm font-semibold text-slate-800">Food Category Performance</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.foodCategoryPerformance}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v) => formatLkr(v)} />
                        <Bar dataKey="revenue" fill="#2563eb" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>

              {/* Charts Row 2 */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card className="p-5">
                  <h3 className="mb-4 text-sm font-semibold text-slate-800">Payment Method Distribution</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.paymentMethodDistribution}
                          dataKey="amount"
                          nameKey="method"
                          cx="50%"
                          cy="50%"
                          outerRadius={88}
                          label={(entry) => entry.method}
                        >
                          {analytics.paymentMethodDistribution.map((_, idx) => (
                            <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => formatLkr(v)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card className="p-5">
                  <h3 className="mb-4 text-sm font-semibold text-slate-800">Approved Expense Analysis by Category</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.expenseAnalysis} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" tick={{ fontSize: 11 }} />
                        <YAxis dataKey="category" type="category" width={110} tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v) => formatLkr(v)} />
                        <Bar dataKey="amount" fill="#d97706" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>

              {/* Best & Least Selling Items */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card className="p-5">
                  <h3 className="mb-3 text-sm font-semibold text-slate-800">Best-Selling Menu Items</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-xs">
                      <thead className="border-b border-slate-200 text-left text-slate-500">
                        <tr>
                          <th className="py-2">Item</th>
                          <th className="py-2 text-right">Qty</th>
                          <th className="py-2 text-right">Revenue</th>
                          <th className="py-2 text-right">Est. Profit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {analytics.bestSellingItems.map((it) => (
                          <tr key={it.menuItemId}>
                            <td className="py-2 font-medium text-slate-800">{it.name}</td>
                            <td className="py-2 text-right">{it.quantitySold}</td>
                            <td className="py-2 text-right">{formatLkr(it.revenue)}</td>
                            <td className="py-2 text-right text-emerald-700">{formatLkr(it.grossProfit)}</td>
                          </tr>
                        ))}
                        {analytics.bestSellingItems.length === 0 && (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-slate-400">
                              No sales recorded in this period.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <Card className="p-5">
                  <h3 className="mb-3 text-sm font-semibold text-slate-800">Least-Selling Active Menu Items</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-xs">
                      <thead className="border-b border-slate-200 text-left text-slate-500">
                        <tr>
                          <th className="py-2">Item</th>
                          <th className="py-2">Category</th>
                          <th className="py-2 text-right">Qty Sold</th>
                          <th className="py-2 text-right">Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {analytics.leastSellingItems.map((it) => (
                          <tr key={it.menuItemId}>
                            <td className="py-2 font-medium text-slate-800">{it.name}</td>
                            <td className="py-2 text-slate-500">{it.category}</td>
                            <td className="py-2 text-right">{it.quantitySold}</td>
                            <td className="py-2 text-right">{formatLkr(it.revenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* MODE 2: 12 REPORTS EXPLORER */}
      {activeMode === 'reports' && (
        <div className="space-y-4">
          {/* Report Selector Pills */}
          <div className="flex flex-wrap gap-2 print:hidden">
            {availableReports.map((rep) => (
              <button
                key={rep.key}
                type="button"
                onClick={() => {
                  setReportType(rep.key);
                  setSearch('');
                  setSortBy('');
                  setPage(1);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  reportType === rep.key
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {rep.label}
              </button>
            ))}
          </div>

          {/* Search & Export Toolbar */}
          <Card className="p-4 print:border-0 print:shadow-none">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{reportData?.title || 'Report'}</h2>
                {reportData?.range && (
                  <p className="text-xs text-slate-500">
                    Period: {reportData.range.from} to {reportData.range.to} (Asia/Colombo)
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search report..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    className="w-48 rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-brand-500 focus:outline-none"
                  />
                </div>
                {canExport && (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => handleExport('excel')}>
                      <FileSpreadsheet className="h-4 w-4" /> Excel
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => handleExport('csv')}>
                      <Download className="h-4 w-4" /> CSV
                    </Button>
                  </>
                )}
                <Button size="sm" variant="secondary" onClick={handlePrintPdf}>
                  <Printer className="h-4 w-4" /> PDF / Print
                </Button>
              </div>
            </div>

            {/* Summary Strip */}
            {reportData?.summary && Object.keys(reportData.summary).length > 0 && (
              <div className="mb-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-4">
                {Object.entries(reportData.summary)
                  .slice(0, 8)
                  .map(([k, v]) => (
                    <div key={k}>
                      <p className="text-[11px] font-medium uppercase text-slate-500">
                        {k.replace(/([A-Z])/g, ' $1')}
                      </p>
                      <p className="text-sm font-bold text-slate-900">{formatCellValue(k, v)}</p>
                    </div>
                  ))}
              </div>
            )}

            {/* Report Table */}
            {reportLoading ? (
              <LoadingSkeleton rows={5} />
            ) : !reportData?.items?.length ? (
              <EmptyState
                icon={FileText}
                title="No records for this period"
                description="Try adjusting the date range or search query."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      {reportData.columns.map((col) => (
                        <th
                          key={col.key}
                          onClick={() => handleSort(col.key)}
                          className="cursor-pointer whitespace-nowrap px-3 py-2.5 hover:text-slate-800"
                        >
                          <span className="inline-flex items-center gap-1">
                            {col.label}
                            {reportType !== 'profit-loss' && <ArrowDownUp className="h-3 w-3 opacity-50" />}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {reportData.items.map((row, idx) => (
                      <tr
                        key={idx}
                        className={
                          row.section === 'Gross Profit' || row.section === 'Operating Profit'
                            ? 'bg-emerald-50/60 font-semibold'
                            : 'hover:bg-slate-50/70'
                        }
                      >
                        {reportData.columns.map((col) => (
                          <td key={col.key} className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                            {col.key === 'status' ? (
                              <Badge variant="neutral">{String(row[col.key])}</Badge>
                            ) : (
                              formatCellValue(col.key, row[col.key])
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {reportData?.pagination && reportData.pagination.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600 print:hidden">
                <span>
                  Page {reportData.pagination.page} of {reportData.pagination.totalPages} ({reportData.pagination.total}{' '}
                  rows)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={reportData.pagination.page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={reportData.pagination.page >= reportData.pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
