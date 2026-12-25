import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Banknote,
  ShoppingBag,
  Clock,
  CheckCircle2,
  XCircle,
  Armchair,
  Users,
  AlertTriangle,
  TrendingDown,
  RefreshCw,
  Flame,
  UserCheck,
  CalendarCheck2,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { dashboardApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  StatCard,
  StatusBadge,
  PageContainer,
  PageHeader,
  DataTable,
  AreaTrendChart,
  BarMetricChart,
  DonutBreakdownChart,
  Tabs,
  ErrorBanner,
  EmptyState,
  LoadingSkeleton,
} from '../../components/ui';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const VIEW_LABELS = {
  pos: 'Cashier & POS Workspace',
  service: 'Floor Service & Waiter Workspace',
  kitchen: 'Kitchen & KDS Workspace',
  inventory: 'Inventory & Purchasing Workspace',
  finance: 'Finance & Accounting Workspace',
  hr: 'Human Resources & Payroll Workspace',
  frontdesk: 'Reception & Reservations Workspace',
};

export function DashboardPage() {
  const { user, hasPermission } = useAuth();
  const { socket } = useSocket();
  const [searchParams] = useSearchParams();
  const activeView = searchParams.get('view');
  const workspaceLabel = VIEW_LABELS[activeView] || 'Admin Operations Dashboard';

  const [salesRange, setSalesRange] = useState('weekly');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardApi.overview();
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load live dashboard metrics'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!socket) return undefined;
    const onReservationUpdated = () => loadOverview();
    socket.on('reservation:updated', onReservationUpdated);
    return () => socket.off('reservation:updated', onReservationUpdated);
  }, [socket, loadOverview]);

  const stats = data?.stats || {};
  const charts = data?.charts || {};
  const sections = data?.sections || {};
  const symbol = data?.restaurant?.currencySymbol || 'Rs.';
  const greetingName = user?.staffProfile?.fullName || user?.email;

  const salesChartData =
    salesRange === 'daily'
      ? charts.dailySales || []
      : salesRange === 'monthly'
      ? charts.monthlyRevenue || []
      : charts.weeklySales || [];

  const recentOrderColumns = [
    { key: 'orderNumber', label: 'Order #', render: (r) => <span className="font-semibold text-slate-900">{r.orderNumber}</span> },
    { key: 'orderType', label: 'Type', render: (r) => <Badge variant="neutral">{r.orderType.replace('_', ' ')}</Badge> },
    { key: 'tableNumber', label: 'Table' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'totalAmount', label: 'Total', align: 'right', render: (r) => <span className="font-semibold">{formatCurrency(r.totalAmount, symbol)}</span> },
  ];

  const recentPaymentColumns = [
    { key: 'receiptNumber', label: 'Receipt #', render: (r) => <span className="font-semibold text-slate-900">{r.receiptNumber}</span> },
    { key: 'orderNumber', label: 'Order #' },
    { key: 'method', label: 'Method', render: (r) => <Badge variant="info">{r.method.replace('_', ' ')}</Badge> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'amount', label: 'Amount', align: 'right', render: (r) => <span className="font-semibold text-emerald-700">{formatCurrency(r.amount, symbol)}</span> },
  ];

  const activityColumns = [
    { key: 'action', label: 'Action', render: (r) => <Badge variant="brand">{r.action}</Badge> },
    { key: 'module', label: 'Module' },
    { key: 'actor', label: 'Staff' },
    { key: 'createdAt', label: 'Time (Asia/Colombo)', align: 'right', render: (r) => <span className="text-xs text-slate-500">{formatDateTime(r.createdAt)}</span> },
  ];

  const reservationColumns = [
    {
      key: 'customerName',
      label: 'Customer',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.customerName}</p>
          <p className="text-xs text-slate-500">{r.customerPhone}{r.customerEmail ? ` • ${r.customerEmail}` : ''}</p>
        </div>
      ),
    },
    {
      key: 'reservationTime',
      label: 'Booking Date & Time',
      render: (r) => <span className="text-xs font-medium text-slate-700">{formatDateTime(r.reservationTime)}</span>,
    },
    {
      key: 'partySize',
      label: 'Guests',
      render: (r) => <Badge variant="info">{r.partySize} {r.partySize === 1 ? 'guest' : 'guests'}</Badge>,
    },
    { key: 'tableNumber', label: 'Table' },
    {
      key: 'specialRequests',
      label: 'Notes',
      render: (r) => <span className="text-xs text-slate-500 line-clamp-1 max-w-[200px]">{r.specialRequests || '—'}</span>,
    },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <PageContainer>
      <PageHeader
        title={`Welcome back, ${greetingName}`}
        subtitle={`${data?.restaurant?.name || 'Ceylon Spice Kitchen & Grill'} • ${workspaceLabel} • Role: ${user?.role?.name}`}
        actions={
          <>
            <Badge variant="success">Asia/Colombo • {data?.restaurant?.currencyCode || 'LKR'}</Badge>
            <Button size="sm" variant="secondary" onClick={loadOverview} loading={loading}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </Button>
          </>
        }
      />

      {error && <ErrorBanner message={error} onRetry={loadOverview} />}

      {/* 10 Live MySQL KPI Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Today's Revenue"
          value={
            loading
              ? '—'
              : stats.todayRevenue !== null && stats.todayRevenue !== undefined
              ? formatCurrency(stats.todayRevenue, symbol)
              : 'Restricted'
          }
          subtitle="Completed payments today"
          icon={Banknote}
          accent="emerald"
        />
        <StatCard
          title="Total Orders"
          value={loading ? '—' : stats.totalOrders ?? 0}
          subtitle="All recorded orders"
          icon={ShoppingBag}
          accent="brand"
        />
        <StatCard
          title="Pending Orders"
          value={loading ? '—' : stats.pendingOrders ?? 0}
          subtitle="Active in kitchen/floor"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Completed Orders"
          value={loading ? '—' : stats.completedOrders ?? 0}
          subtitle="Served & settled"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Cancelled Orders"
          value={loading ? '—' : stats.cancelledOrders ?? 0}
          subtitle="Voided or cancelled"
          icon={XCircle}
          accent="rose"
        />

        <StatCard
          title="Available Tables"
          value={loading ? '—' : stats.availableTables ?? 0}
          subtitle="Ready to seat guests"
          icon={Armchair}
          accent="emerald"
        />
        <StatCard
          title="Occupied Tables"
          value={loading ? '—' : stats.occupiedTables ?? 0}
          subtitle="Currently dining"
          icon={Armchair}
          accent="amber"
        />
        <StatCard
          title="Total Employees"
          value={loading ? '—' : stats.totalEmployees ?? 0}
          subtitle="Active staff roster"
          icon={Users}
          accent="blue"
        />
        <StatCard
          title="Low Stock Items"
          value={loading ? '—' : stats.lowStockItems ?? 0}
          subtitle="At or below reorder level"
          icon={AlertTriangle}
          accent="rose"
        />
        <StatCard
          title="Today's Expenses"
          value={
            loading
              ? '—'
              : stats.todayExpenses !== null && stats.todayExpenses !== undefined
              ? formatCurrency(stats.todayExpenses, symbol)
              : 'Restricted'
          }
          subtitle="Recorded today"
          icon={TrendingDown}
          accent="rose"
        />
      </div>

      {/* Charts Row 1: Daily / Weekly / Monthly Sales + Order Type Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8">
          <CardHeader
            title="Sales & Revenue Analytics"
            subtitle="Live payment totals from MySQL"
            action={
              <Tabs
                activeTab={salesRange}
                onChange={setSalesRange}
                className="border-b-0"
                tabs={[
                  { id: 'daily', label: 'Daily' },
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'monthly', label: 'Monthly' },
                ]}
              />
            }
          />
          <div className="p-5">
            {loading ? (
              <LoadingSkeleton rows={4} />
            ) : (
              <AreaTrendChart data={salesChartData} valuePrefix={`${symbol} `} height={260} />
            )}
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader title="Order Type Distribution" subtitle="Dine-In vs Takeaway vs Delivery" />
          <div className="p-5">
            {loading ? (
              <LoadingSkeleton rows={4} />
            ) : (charts.orderTypeDistribution || []).length === 0 ? (
              <EmptyState title="No order data yet" description="Order channel breakdown will appear once orders are placed." />
            ) : (
              <DonutBreakdownChart data={charts.orderTypeDistribution} height={260} />
            )}
          </div>
        </Card>
      </div>

      {/* Charts Row 2: Top-Selling Food Items + Payment Method Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader title="Top-Selling Food Items" subtitle="Ranked by total units ordered" />
          <div className="p-5">
            {loading ? (
              <LoadingSkeleton rows={4} />
            ) : (charts.topSellingItems || []).length === 0 ? (
              <EmptyState title="No sales items yet" description="Top-selling dishes will populate automatically from orders." />
            ) : (
              <BarMetricChart data={charts.topSellingItems} height={240} />
            )}
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="Payment Method Distribution" subtitle="Completed payment volume by method" />
          <div className="p-5">
            {loading ? (
              <LoadingSkeleton rows={4} />
            ) : (charts.paymentMethodDistribution || []).length === 0 ? (
              <EmptyState title="No payments recorded" description="Payment channel mix will appear after bills are settled." />
            ) : (
              <DonutBreakdownChart data={charts.paymentMethodDistribution} height={240} />
            )}
          </div>
        </Card>
      </div>

      {/* Additional Live Operational Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Customer Table Bookings (Live from Website & Reception) */}
        <Card className="lg:col-span-12 overflow-hidden">
          <CardHeader
            title="Customer Table Bookings"
            subtitle="Live online & reception reservation requests"
            action={
              <div className="flex items-center gap-2.5">
                {stats.pendingReservations > 0 && (
                  <Badge variant="warning">
                    <CalendarCheck2 className="w-3.5 h-3.5 mr-1 inline" />
                    {stats.pendingReservations} pending
                  </Badge>
                )}
                <Link
                  to="/reservations"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
                >
                  Manage all <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            }
          />
          <DataTable
            columns={reservationColumns}
            data={sections.recentReservations || []}
            loading={loading}
            emptyTitle="No customer bookings yet"
            emptyDescription="Table reservations submitted from the restaurant website will appear here in real time."
          />
        </Card>

        {/* Recent Orders */}
        <Card className="lg:col-span-6 overflow-hidden">
          <CardHeader title="Recent Orders" subtitle="Latest restaurant orders" />
          <DataTable
            columns={recentOrderColumns}
            data={sections.recentOrders || []}
            loading={loading}
            emptyTitle="No orders yet"
            emptyDescription="New dine-in, takeaway, and delivery orders will appear here."
          />
        </Card>

        {/* Recent Payments */}
        <Card className="lg:col-span-6 overflow-hidden">
          <CardHeader title="Recent Payments" subtitle="Latest settled receipts" />
          <DataTable
            columns={recentPaymentColumns}
            data={sections.recentPayments || []}
            loading={loading}
            emptyTitle="No payments yet"
            emptyDescription="Settled POS receipts will appear here in real time."
          />
        </Card>

        {/* Low Stock Alerts */}
        <Card className="lg:col-span-4">
          <CardHeader
            title="Low Stock Alerts"
            subtitle="Ingredients at or below reorder threshold"
            action={<Badge variant="danger">{(sections.lowStockAlerts || []).length} alerts</Badge>}
          />
          <div className="p-4">
            {loading ? (
              <LoadingSkeleton rows={4} />
            ) : (sections.lowStockAlerts || []).length === 0 ? (
              <EmptyState title="Stock levels healthy" description="All tracked ingredients are above reorder levels." />
            ) : (
              <div className="space-y-2.5">
                {sections.lowStockAlerts.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-rose-50/50 border border-rose-200/70 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      <p className="text-slate-500">Reorder at {item.reorderLevel} {item.unit}</p>
                    </div>
                    <Badge variant="danger">
                      {item.quantityAvailable} {item.unit}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Employee Attendance Overview */}
        <Card className="lg:col-span-4">
          <CardHeader title="Employee Attendance Today" subtitle="Live daily workforce snapshot" />
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-[11px] font-semibold text-emerald-700 uppercase">Present</p>
                <p className="text-2xl font-bold text-emerald-900 mt-1">
                  {sections.attendanceOverview?.present ?? 0}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                <p className="text-[11px] font-semibold text-amber-700 uppercase">Late</p>
                <p className="text-2xl font-bold text-amber-900 mt-1">
                  {sections.attendanceOverview?.late ?? 0}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200">
                <p className="text-[11px] font-semibold text-blue-700 uppercase">On Leave</p>
                <p className="text-2xl font-bold text-blue-900 mt-1">
                  {sections.attendanceOverview?.onLeave ?? 0}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200">
                <p className="text-[11px] font-semibold text-slate-600 uppercase">Not Clocked In</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {sections.attendanceOverview?.absent ?? 0}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
              <span className="inline-flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-slate-400" />
                Active Staff Roster
              </span>
              <span className="font-semibold text-slate-900">
                {sections.attendanceOverview?.totalActive ?? 0} employees
              </span>
            </div>
          </div>
        </Card>

        {/* Popular Food Items */}
        <Card className="lg:col-span-4">
          <CardHeader title="Popular Food Items" subtitle="Top performers by units & LKR revenue" />
          <div className="p-4">
            {loading ? (
              <LoadingSkeleton rows={4} />
            ) : (sections.popularItems || []).length === 0 ? (
              <EmptyState icon={Flame} title="No popular items yet" description="Item rankings appear automatically as orders complete." />
            ) : (
              <div className="divide-y divide-slate-100">
                {sections.popularItems.map((item, idx) => (
                  <div key={item.menuItemId} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-brand-50 text-brand-700 font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{item.label}</p>
                        <p className="text-slate-500">{item.value} units sold</p>
                      </div>
                    </div>
                    <span className="font-semibold text-slate-800 shrink-0">
                      {formatCurrency(item.revenue, symbol)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Latest Activities */}
        <Card className="lg:col-span-12 overflow-hidden">
          <CardHeader
            title="Latest System Activities"
            subtitle="Real-time audit trail of staff actions"
            action={
              hasPermission('audit.view') && (
                <Link to="/audit-logs" className="text-xs font-medium text-brand-600 hover:text-brand-700">
                  View all audit logs →
                </Link>
              )
            }
          />
          <DataTable
            columns={activityColumns}
            data={sections.latestActivities || []}
            loading={loading}
            emptyTitle="No activity recorded yet"
            emptyDescription={
              hasPermission('audit.view')
                ? 'System activity logs will appear here automatically.'
                : 'Audit trail visibility is restricted to management roles.'
            }
          />
        </Card>
      </div>
    </PageContainer>
  );
}
