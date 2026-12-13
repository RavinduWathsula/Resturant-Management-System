import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Armchair,
  Plus,
  Clock,
  CheckCircle2,
  Bell,
  Flame,
  RefreshCw,
} from 'lucide-react';
import { ordersApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useSocket } from '../../context/SocketContext';
import {
  Button,
  Badge,
  StatusBadge,
  Card,
  CardHeader,
  StatCard,
  PageContainer,
  PageHeader,
  EmptyState,
  LoadingSkeleton,
  ErrorBanner,
} from '../../components/ui';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

export function WaiterDashboardPage() {
  const { socket } = useSocket();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  const counts = data?.counts || {};

  return (
    <PageContainer>
      <PageHeader
        title="Waiter Service Dashboard"
        subtitle="Manage your assigned tables, live order queue, ready kitchen pickups, and guest service."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={load} loading={loading}>
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
            <Link to="/orders/new">
              <Button size="sm">
                <Plus className="w-4 h-4" /> New Order
              </Button>
            </Link>
          </>
        }
      />

      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <StatCard title="My Tables" value={loading ? '—' : counts.myAssignedTables ?? 0} icon={Armchair} accent="brand" />
        <StatCard title="Available" value={loading ? '—' : counts.availableTables ?? 0} icon={Armchair} accent="emerald" />
        <StatCard title="Occupied" value={loading ? '—' : counts.occupiedTables ?? 0} icon={Armchair} accent="amber" />
        <StatCard title="Active Orders" value={loading ? '—' : counts.myActiveOrders ?? 0} icon={Flame} accent="blue" />
        <StatCard title="Waiting Prep" value={loading ? '—' : counts.waitingPreparation ?? 0} icon={Clock} accent="amber" />
        <StatCard title="Ready Pickup" value={loading ? '—' : counts.readyOrders ?? 0} icon={CheckCircle2} accent="emerald" />
        <StatCard title="Completed" value={loading ? '—' : counts.completedOrders ?? 0} icon={CheckCircle2} accent="brand" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Ready for Pickup */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Ready Orders (Pickup Now)"
            subtitle="Dishes marked READY by the kitchen"
            action={<Badge variant="success">{(data?.readyOrders || []).length} ready</Badge>}
          />
          <div className="p-4">
            {loading ? (
              <LoadingSkeleton rows={3} />
            ) : (data?.readyOrders || []).length === 0 ? (
              <EmptyState title="No orders waiting for pickup" description="Orders ready from the kitchen will highlight here instantly." />
            ) : (
              <div className="space-y-2.5">
                {data.readyOrders.map((o) => (
                  <div key={o.id} className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-emerald-950">
                        {o.orderNumber} {o.tableNumber ? `• Table ${o.tableNumber}` : ''}
                      </p>
                      <p className="text-xs text-emerald-700">{o.items.length} item(s) ready to serve</p>
                    </div>
                    <Link to="/orders/my">
                      <Button size="xs" variant="success">Serve</Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* My Assigned Tables */}
        <Card className="lg:col-span-6">
          <CardHeader title="My Assigned Tables" subtitle="Tap any table to start an order" />
          <div className="p-4">
            {loading ? (
              <LoadingSkeleton rows={3} />
            ) : (data?.myAssignedTables || []).length === 0 ? (
              <EmptyState title="No assigned tables yet" description="Ask your manager to assign tables or pick any available table when creating an order." />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {data.myAssignedTables.map((t) => (
                  <Link
                    key={t.id}
                    to={`/orders/new?tableId=${t.id}`}
                    className="p-3 rounded-xl border border-slate-200 hover:border-brand-400 bg-white transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{t.tableNumber}</span>
                      <StatusBadge status={t.status} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">{t.sectionName} • {t.capacity} seats</p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* My Active Orders */}
        <Card className="lg:col-span-8">
          <CardHeader
            title="My Active Orders"
            action={<Link to="/orders/my" className="text-xs font-medium text-brand-600">View all →</Link>}
          />
          <div className="divide-y divide-slate-100">
            {(data?.myActiveOrders || []).length === 0 ? (
              <EmptyState title="No active orders" description="Your submitted orders will appear here." />
            ) : (
              data.myActiveOrders.map((o) => (
                <div key={o.id} className="px-5 py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-slate-900">
                      {o.orderNumber} {o.tableNumber ? `• Table ${o.tableNumber}` : `• ${o.orderType}`}
                    </p>
                    <p className="text-slate-500">{o.items.length} item(s) • {formatDateTime(o.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={o.status} />
                    <span className="font-bold">{formatCurrency(o.totalAmount, 'Rs.')}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Recent Notifications */}
        <Card className="lg:col-span-4">
          <CardHeader title="Recent Notifications" action={<Bell className="w-4 h-4 text-slate-400" />} />
          <div className="p-4">
            {(data?.recentNotifications || []).length === 0 ? (
              <EmptyState title="All caught up" description="Kitchen ready alerts and table notifications appear here." />
            ) : (
              <div className="space-y-2.5">
                {data.recentNotifications.map((n) => (
                  <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <p className="font-semibold text-slate-900">{n.title}</p>
                    <p className="text-slate-600 mt-0.5">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>
    </PageContainer>
  );
}
