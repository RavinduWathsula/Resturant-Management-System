import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Armchair,
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  LayoutGrid,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
  UtensilsCrossed,
  Wifi,
} from 'lucide-react';
import { ordersApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  PageContainer,
  StatusBadge,
} from '../../components/ui';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const ORDER_STEPS = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'];

const TABLE_STYLES = {
  AVAILABLE: {
    bar: 'bg-emerald-500',
    ring: 'border-emerald-200/90 hover:border-emerald-400 bg-white',
    pill: 'bg-emerald-50 text-emerald-700',
    label: 'Available',
  },
  OCCUPIED: {
    bar: 'bg-amber-500',
    ring: 'border-amber-200/90 hover:border-amber-400 bg-amber-50/25',
    pill: 'bg-amber-50 text-amber-800',
    label: 'Occupied',
  },
  RESERVED: {
    bar: 'bg-rose-500',
    ring: 'border-rose-200/90 hover:border-rose-400 bg-rose-50/25',
    pill: 'bg-rose-50 text-rose-700',
    label: 'Reserved',
  },
  CLEANING: {
    bar: 'bg-sky-500',
    ring: 'border-sky-200/90 hover:border-sky-400 bg-sky-50/25',
    pill: 'bg-sky-50 text-sky-700',
    label: 'Cleaning',
  },
  OUT_OF_SERVICE: {
    bar: 'bg-slate-400',
    ring: 'border-slate-200 bg-slate-50 opacity-75',
    pill: 'bg-slate-100 text-slate-600',
    label: 'Out of Service',
  },
};

function getColomboTimeString() {
  return new Intl.DateTimeFormat('en-LK', {
    timeZone: 'Asia/Colombo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date());
}

function getGreeting() {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Colombo',
      hour: '2-digit',
      hour12: false,
    }).format(new Date())
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function elapsedMinutes(dateStr) {
  if (!dateStr) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000));
}

function OrderProgressBar({ status }) {
  const currentIdx = Math.max(0, ORDER_STEPS.indexOf(status));
  return (
    <div className="flex items-center gap-1 mt-2.5" aria-label={`Order progress: ${status}`}>
      {ORDER_STEPS.map((step, idx) => {
        const done = idx <= currentIdx;
        const isReady = status === 'READY' && idx === currentIdx;
        return (
          <div key={step} className="flex-1 flex flex-col gap-1">
            <div
              className={`h-1.5 rounded-full transition-all ${
                isReady
                  ? 'bg-emerald-500'
                  : done
                  ? 'bg-brand-600'
                  : 'bg-slate-200'
              }`}
            />
          </div>
        );
      })}
    </div>
  );
}

export function WaiterDashboardPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tableTab, setTableTab] = useState('assigned'); // 'assigned' | 'available' | 'occupied'
  const [orderTab, setOrderTab] = useState('active'); // 'active' | 'completed'
  const [servingId, setServingId] = useState(null);
  const [clock, setClock] = useState(getColomboTimeString);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await ordersApi.waiterDashboard();
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load waiter dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Keep Colombo service clock fresh every 30s
  useEffect(() => {
    const t = setInterval(() => setClock(getColomboTimeString()), 30000);
    return () => clearInterval(t);
  }, []);

  // Auto-switch default table tab to 'available' if waiter has 0 assigned tables
  useEffect(() => {
    if (data && (data.myAssignedTables || []).length === 0 && tableTab === 'assigned') {
      setTableTab('available');
    }
  }, [data, tableTab]);

  // Real-time Socket.IO sync
  useEffect(() => {
    if (!socket) return undefined;
    const onRefresh = () => load();
    socket.on('order:created', onRefresh);
    socket.on('order:updated', onRefresh);
    socket.on('order:status_changed', onRefresh);
    socket.on('table:updated', onRefresh);
    return () => {
      socket.off('order:created', onRefresh);
      socket.off('order:updated', onRefresh);
      socket.off('order:status_changed', onRefresh);
      socket.off('table:updated', onRefresh);
    };
  }, [socket, load]);

  const handleMarkServed = async (order) => {
    setServingId(order.id);
    try {
      await ordersApi.updateStatus(order.id, { status: 'SERVED' });
      toast.success(`Order ${order.orderNumber} marked as Served`);
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update order status'));
    } finally {
      setServingId(null);
    }
  };

  const counts = data?.counts || {};
  const readyOrders = data?.readyOrders || [];
  const activeOrders = data?.myActiveOrders || [];
  const completedOrders = data?.completedOrders || [];
  const notifications = data?.recentNotifications || [];

  const totalFloorTables = (counts.availableTables || 0) + (counts.occupiedTables || 0);
  const occupancyPct =
    totalFloorTables > 0 ? Math.round(((counts.occupiedTables || 0) / totalFloorTables) * 100) : 0;

  const displayedTables = useMemo(() => {
    if (tableTab === 'assigned') return data?.myAssignedTables || [];
    if (tableTab === 'occupied') return data?.occupiedTables || [];
    return data?.availableTables || [];
  }, [data, tableTab]);

  const displayedOrders = orderTab === 'active' ? activeOrders : completedOrders;
  const waiterName = user?.staffProfile?.fullName || user?.email?.split('@')[0] || 'Service Team';

  return (
    <PageContainer>
      {/* Creative Floor Service Command Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-[#2a121a] to-[#5b0b28] text-white p-6 sm:p-7 shadow-lg border border-white/10">
        <div
          className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-rose-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold tracking-wider uppercase text-rose-200">
                <Wifi className="w-3 h-3 text-emerald-400" />
                Live Kitchen Sync
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/10 text-[11px] font-medium text-slate-200">
                <Clock className="w-3 h-3 text-amber-300" />
                {clock} • Asia/Colombo
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {getGreeting()}, {waiterName}
            </h1>
            <p className="text-sm text-rose-100/80 mt-1 max-w-xl">
              Your live floor service command center — take table orders, track kitchen prep, and
              deliver ready dishes seamlessly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={load}
              loading={loading}
              className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
            <Link to="/tables">
              <Button
                size="sm"
                variant="secondary"
                className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20"
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Floor Plan
              </Button>
            </Link>
            <Link to="/reservations">
              <Button
                size="sm"
                variant="secondary"
                className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20"
              >
                <CalendarClock className="w-3.5 h-3.5" /> Reservations
              </Button>
            </Link>
            <Link to="/orders/new">
              <Button
                size="sm"
                className="!bg-rose-600 hover:!bg-rose-500 !text-white shadow-md shadow-rose-950/40"
              >
                <Plus className="w-4 h-4" /> New Order
              </Button>
            </Link>
          </div>
        </div>

        {/* 4 Clean Operational KPI Strips Inside Command Header */}
        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5 backdrop-blur-sm">
            <div className="flex items-center justify-between text-xs text-rose-100/75">
              <span>Ready to Serve</span>
              <ChefHat className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-2xl font-bold text-white">
                {loading ? '—' : counts.readyOrders ?? 0}
              </span>
              {readyOrders.length > 0 && (
                <span className="text-[11px] font-semibold text-emerald-300 animate-pulse">
                  Pickup now
                </span>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5 backdrop-blur-sm">
            <div className="flex items-center justify-between text-xs text-rose-100/75">
              <span>My Active Orders</span>
              <Flame className="w-4 h-4 text-amber-400" />
            </div>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-2xl font-bold text-white">
                {loading ? '—' : counts.myActiveOrders ?? 0}
              </span>
              <span className="text-[11px] text-rose-100/70">
                {counts.waitingPreparation ?? 0} waiting prep
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5 backdrop-blur-sm">
            <div className="flex items-center justify-between text-xs text-rose-100/75">
              <span>Floor Occupancy</span>
              <Armchair className="w-4 h-4 text-sky-300" />
            </div>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-2xl font-bold text-white">
                {loading ? '—' : `${counts.occupiedTables ?? 0}/${totalFloorTables}`}
              </span>
              <span className="text-[11px] text-emerald-300">
                {counts.availableTables ?? 0} open
              </span>
            </div>
            <div className="h-1 rounded-full bg-white/15 mt-2 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-all duration-500"
                style={{ width: `${occupancyPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5 backdrop-blur-sm">
            <div className="flex items-center justify-between text-xs text-rose-100/75">
              <span>Completed Shift</span>
              <CheckCircle2 className="w-4 h-4 text-rose-300" />
            </div>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-2xl font-bold text-white">
                {loading ? '—' : counts.completedOrders ?? 0}
              </span>
              <span className="text-[11px] text-rose-100/70">orders closed</span>
            </div>
          </div>
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* Priority Ready-For-Pickup Kitchen Pass Rail */}
      {readyOrders.length > 0 && (
        <section className="rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
              <h2 className="text-sm font-bold text-emerald-950 uppercase tracking-wider">
                Kitchen Pass — Ready for Immediate Pickup ({readyOrders.length})
              </h2>
            </div>
            <span className="text-xs text-emerald-700 font-medium">
              Tap “Mark Served” once delivered to the table
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {readyOrders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl bg-white border border-emerald-200 p-3.5 flex flex-col justify-between gap-3 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 text-sm">
                      {order.tableNumber ? `Table ${order.tableNumber}` : order.orderType}
                    </span>
                    <Badge variant="success">{order.orderNumber}</Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {(order.items || [])
                      .map((it) => `${it.quantity}× ${it.itemName}`)
                      .join(', ')}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {elapsedMinutes(order.createdAt)}m ago
                  </span>
                  <Button
                    size="xs"
                    variant="success"
                    loading={servingId === order.id}
                    onClick={() => handleMarkServed(order)}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark Served
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Split Workspace: Interactive Table Grid (Left) + Live Orders & Alerts (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Floor Tables Grid */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Armchair className="w-4 h-4 text-brand-600" />
                Quick Floor Tables
              </h2>
              <p className="text-xs text-slate-500">
                Tap any table card to launch a new order immediately
              </p>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-slate-100 text-xs font-semibold">
              {[
                { id: 'assigned', label: `My Tables (${counts.myAssignedTables ?? 0})` },
                { id: 'available', label: `Open (${counts.availableTables ?? 0})` },
                { id: 'occupied', label: `Occupied (${counts.occupiedTables ?? 0})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTableTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    tableTab === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 flex-1">
            {loading ? (
              <LoadingSkeleton rows={4} />
            ) : displayedTables.length === 0 ? (
              <EmptyState
                icon={Armchair}
                title={
                  tableTab === 'assigned'
                    ? 'No tables specifically assigned to you'
                    : `No ${tableTab} tables right now`
                }
                description={
                  tableTab === 'assigned'
                    ? 'Switch to the Open tab to seat guests at any available table.'
                    : 'Table statuses update here in real time as guests arrive and depart.'
                }
              />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {displayedTables.map((t) => {
                  const style = TABLE_STYLES[t.status] || TABLE_STYLES.AVAILABLE;
                  return (
                    <Link
                      key={t.id}
                      to={`/orders/new?tableId=${t.id}`}
                      className={`group relative overflow-hidden rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-md ${style.ring}`}
                    >
                      <div className={`absolute top-0 inset-x-0 h-1 ${style.bar}`} />
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-lg font-extrabold text-slate-900 tracking-tight">
                          {t.tableNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${style.pill}`}
                        >
                          {style.label}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-500 mt-1 truncate">
                        {t.sectionName || 'Main Dining'}
                      </p>
                      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Users className="w-3.5 h-3.5 text-slate-400" /> {t.capacity} seats
                        </span>
                        <span className="inline-flex items-center gap-0.5 font-semibold text-brand-700 group-hover:translate-x-0.5 transition-transform">
                          Order <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Live Order Pipeline + Notifications */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Active / Completed Order Tracker */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setOrderTab('active')}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    orderTab === 'active'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Active ({activeOrders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setOrderTab('completed')}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    orderTab === 'completed'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Completed ({completedOrders.length})
                </button>
              </div>
              <Link
                to="/orders/my"
                className="text-xs font-semibold text-brand-700 hover:text-brand-800 inline-flex items-center gap-1"
              >
                All orders <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100 max-h-[26rem] overflow-y-auto">
              {loading ? (
                <div className="p-4">
                  <LoadingSkeleton rows={3} />
                </div>
              ) : displayedOrders.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={UtensilsCrossed}
                    title={orderTab === 'active' ? 'No active orders yet' : 'No completed orders yet'}
                    description={
                      orderTab === 'active'
                        ? 'Tap any table or click “New Order” to send a ticket to the kitchen.'
                        : 'Orders you serve and close today will appear here.'
                    }
                  />
                </div>
              ) : (
                displayedOrders.map((o) => (
                  <div key={o.id} className="px-5 py-3.5 hover:bg-slate-50/70 transition">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <span>{o.orderNumber}</span>
                          <span className="text-xs font-medium text-slate-500">
                            {o.tableNumber ? `• Table ${o.tableNumber}` : `• ${o.orderType}`}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {(o.items || []).length} item(s) • {elapsedMinutes(o.createdAt)}m ago
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <StatusBadge status={o.status} />
                        <p className="text-xs font-bold text-slate-900 mt-1 tabular-nums">
                          {formatCurrency(o.totalAmount, 'Rs.')}
                        </p>
                      </div>
                    </div>

                    {orderTab === 'active' && <OrderProgressBar status={o.status} />}

                    {o.status === 'READY' && (
                      <div className="mt-2.5 flex justify-end">
                        <Button
                          size="xs"
                          variant="success"
                          loading={servingId === o.id}
                          onClick={() => handleMarkServed(o)}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mark Served
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Live Floor & Kitchen Notifications */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-brand-600" />
                Live Service Alerts
              </h2>
              <Sparkles className="w-4 h-4 text-slate-300" />
            </div>
            <div className="p-4 max-h-64 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  All caught up — kitchen ready alerts and table updates will appear here.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {notifications.slice(0, 6).map((n) => (
                    <div
                      key={n.id}
                      className="p-3 rounded-xl bg-slate-50/90 border border-slate-200/80 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900">{n.title}</p>
                        {n.createdAt && (
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatDateTime(n.createdAt)}
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </PageContainer>
  );
}
