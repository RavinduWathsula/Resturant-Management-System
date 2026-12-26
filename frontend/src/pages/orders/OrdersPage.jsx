import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Eye,
  Printer,
  ArrowRightLeft,
  GitMerge,
  Scissors,
  XCircle,
  Trash2,
  Armchair,
  CalendarClock,
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  Flame,
  LayoutGrid,
  List,
  Wifi,
} from 'lucide-react';
import { ordersApi, tablesApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import {
  Button,
  Badge,
  StatusBadge,
  Card,
  Input,
  Select,
  SearchBar,
  Modal,
  DataTable,
  PageContainer,
  PageHeader,
  ErrorBanner,
} from '../../components/ui';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const NEXT_STATUS = {
  PENDING: 'CONFIRMED',
  CONFIRMED: 'PREPARING',
  PREPARING: 'READY',
  READY: 'SERVED',
  SERVED: 'COMPLETED',
};

const ORDER_PROGRESS_STEPS = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED'];

function OrderStepBar({ status }) {
  if (status === 'CANCELLED') {
    return <div className="h-1.5 w-full rounded-full bg-rose-200 mt-2.5" />;
  }
  const idx = Math.max(0, ORDER_PROGRESS_STEPS.indexOf(status));
  return (
    <div className="flex items-center gap-1 mt-2.5">
      {ORDER_PROGRESS_STEPS.map((step, i) => (
        <div
          key={step}
          className={`h-1.5 flex-1 rounded-full transition-all ${
            i <= idx
              ? status === 'READY'
                ? 'bg-emerald-500'
                : 'bg-brand-600'
              : 'bg-slate-200'
          }`}
        />
      ))}
    </div>
  );
}

export function OrdersPage({ defaultFilter = '', mineOnly = false, title = 'Order Management' }) {
  const toast = useToast();
  const { hasPermission } = useAuth();
  const { socket } = useSocket();

  const canCreate = hasPermission('orders.create');
  const canEdit = hasPermission('orders.edit');
  const canCancel = hasPermission('orders.delete');
  const canBill = hasPermission('pos.view');

  const [orders, setOrders] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState(defaultFilter);
  const [orderTypeFilter, setOrderTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [displayMode, setDisplayMode] = useState(mineOnly ? 'cards' : 'table');

  // Modals
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [kotOrder, setKotOrder] = useState(null);
  const [cancelModalOrder, setCancelModalOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [transferOrder, setTransferOrder] = useState(null);
  const [transferToTableId, setTransferToTableId] = useState('');
  const [mergeSource, setMergeSource] = useState(null);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [splitTarget, setSplitTarget] = useState(null);
  const [splitItemIds, setSplitItemIds] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ordRes, tblRes] = await Promise.all([
        ordersApi.list({
          status: statusFilter || undefined,
          orderType: orderTypeFilter || undefined,
          mine: mineOnly ? 'true' : undefined,
          search: search.trim() || undefined,
          limit: 50,
        }),
        tablesApi.list().catch(() => ({ data: [] })),
      ]);
      setOrders(ordRes.data || []);
      setTables(tblRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load orders'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, orderTypeFilter, mineOnly, search]);

  useEffect(() => {
    const t = setTimeout(loadOrders, 200);
    return () => clearTimeout(t);
  }, [loadOrders]);

  useEffect(() => {
    if (!socket) return undefined;
    const onRefresh = () => loadOrders();
    socket.on('order:created', onRefresh);
    socket.on('order:updated', onRefresh);
    socket.on('order:status_changed', onRefresh);
    return () => {
      socket.off('order:created', onRefresh);
      socket.off('order:updated', onRefresh);
      socket.off('order:status_changed', onRefresh);
    };
  }, [socket, loadOrders]);

  const refreshSelected = async (id) => {
    const res = await ordersApi.get(id);
    setSelectedOrder(res.data);
  };

  const handleAdvanceStatus = async (order, nextStatus) => {
    setSaving(true);
    try {
      await ordersApi.updateStatus(order.id, { status: nextStatus });
      toast.success(`Order ${order.orderNumber} updated to ${nextStatus}`);
      loadOrders();
      if (selectedOrder?.id === order.id) await refreshSelected(order.id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveItem = async (orderId, itemId) => {
    setSaving(true);
    try {
      const res = await ordersApi.removeItem(orderId, itemId);
      setSelectedOrder(res.data);
      toast.success('Pending item removed');
      loadOrders();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCancelSubmit = async (e) => {
    e.preventDefault();
    if (!cancelModalOrder) return;
    setSaving(true);
    try {
      await ordersApi.cancel(cancelModalOrder.id, cancelReason.trim());
      toast.success(`Order ${cancelModalOrder.orderNumber} cancelled`);
      setCancelModalOrder(null);
      setCancelReason('');
      setSelectedOrder(null);
      loadOrders();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    if (!transferOrder) return;
    setSaving(true);
    try {
      await ordersApi.transferTable(transferOrder.id, { toTableId: Number(transferToTableId) });
      toast.success('Order transferred to new table');
      setTransferOrder(null);
      setTransferToTableId('');
      loadOrders();
      if (selectedOrder?.id === transferOrder.id) await refreshSelected(transferOrder.id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleMergeSubmit = async (e) => {
    e.preventDefault();
    if (!mergeSource || !mergeTargetId) return;
    setSaving(true);
    try {
      await ordersApi.merge({ sourceOrderId: mergeSource.id, targetOrderId: Number(mergeTargetId) });
      toast.success('Orders merged successfully');
      setMergeSource(null);
      setMergeTargetId('');
      setSelectedOrder(null);
      loadOrders();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSplitSubmit = async (e) => {
    e.preventDefault();
    if (!splitTarget) return;
    setSaving(true);
    try {
      const res = await ordersApi.split(splitTarget.id, { itemIds: splitItemIds });
      toast.success(`Created split order ${res.data.splitOrder.orderNumber}`);
      setSplitTarget(null);
      setSplitItemIds([]);
      setSelectedOrder(null);
      loadOrders();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openOrdersForMerge = orders.filter(
    (o) => !['COMPLETED', 'CANCELLED'].includes(o.status) && o.id !== mergeSource?.id
  );

  const columns = [
    {
      key: 'orderNumber',
      label: 'Order #',
      render: (o) => (
        <div>
          <p className="font-bold text-slate-900">{o.orderNumber}</p>
          <p className="text-[11px] text-slate-500">{formatDateTime(o.createdAt)}</p>
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Type & Table',
      render: (o) => (
        <div className="flex items-center gap-1.5">
          <Badge variant="neutral">{o.orderType.replace('_', ' ')}</Badge>
          {o.tableNumber && <Badge variant="brand">{o.tableNumber}</Badge>}
        </div>
      ),
    },
    { key: 'waiterName', label: 'Waiter' },
    {
      key: 'items',
      label: 'Items',
      render: (o) => <span className="text-xs font-medium">{o.items.filter((i) => i.status !== 'CANCELLED').length} item(s)</span>,
    },
    { key: 'status', label: 'Status', render: (o) => <StatusBadge status={o.status} /> },
    {
      key: 'total',
      label: 'Total (LKR)',
      align: 'right',
      render: (o) => <span className="font-bold text-slate-900">{formatCurrency(o.totalAmount, 'Rs.')}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (o) => (
        <div className="inline-flex items-center gap-1">
          <Button size="xs" variant="ghost" onClick={() => setSelectedOrder(o)} title="View details">
            <Eye className="w-3.5 h-3.5" />
          </Button>
          <Button size="xs" variant="ghost" onClick={() => setKotOrder(o)} title="Print Kitchen Ticket">
            <Printer className="w-3.5 h-3.5" />
          </Button>
          {canBill && o.paymentStatus !== 'PAID' && o.status !== 'CANCELLED' && (
            <Link to={`/pos?orderId=${o.id}`}>
              <Button size="xs" variant="success" title="Collect Payment / Bill">
                <CreditCard className="w-3.5 h-3.5" /> Pay
              </Button>
            </Link>
          )}
          {canEdit && NEXT_STATUS[o.status] && (
            <Button
              size="xs"
              variant="secondary"
              onClick={() => handleAdvanceStatus(o, NEXT_STATUS[o.status])}
            >
              → {NEXT_STATUS[o.status]}
            </Button>
          )}
        </div>
      ),
    },
  ];

  const orderMetrics = useMemo(() => {
    const active = orders.filter((o) =>
      ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'].includes(o.status)
    ).length;
    const ready = orders.filter((o) => o.status === 'READY').length;
    const completed = orders.filter((o) => o.status === 'COMPLETED').length;
    const totalLkr = orders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
    return { active, ready, completed, totalLkr };
  }, [orders]);

  return (
    <PageContainer>
      {/* Unified Floor Orders Command Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-[#25131c] to-[#5a0b28] text-white p-6 shadow-lg border border-white/10">
        <div
          className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-rose-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-wider text-emerald-300 mb-2">
              <Wifi className="w-3 h-3" /> Live Order Stream
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{title}</h1>
            <p className="text-sm text-rose-100/80 mt-1">
              Real-time order tracking, kitchen tickets, table transfers, merge/split, and instant status progression.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/tables">
              <Button
                size="sm"
                variant="secondary"
                className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20"
              >
                <Armchair className="w-3.5 h-3.5" /> Tables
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
            {canBill && (
              <Link to="/pos">
                <Button
                  size="sm"
                  variant="secondary"
                  className="!bg-emerald-500/20 !text-emerald-200 !border-emerald-400/30 hover:!bg-emerald-500/30"
                >
                  <CreditCard className="w-3.5 h-3.5" /> POS &amp; Billing
                </Button>
              </Link>
            )}
            {canCreate && (
              <Link to="/orders/new">
                <Button
                  size="sm"
                  className="!bg-rose-600 hover:!bg-rose-500 !text-white shadow-md shadow-rose-950/40"
                >
                  <Plus className="w-4 h-4" /> New Order
                </Button>
              </Link>
            )}
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-4 border-t border-white/10">
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
            <div className="flex items-center justify-between text-xs text-rose-100/75">
              <span>Active Orders</span>
              <Flame className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-xl font-bold mt-1">{orderMetrics.active}</p>
          </div>
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
            <div className="flex items-center justify-between text-xs text-rose-100/75">
              <span>Ready to Serve</span>
              <ChefHat className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-xl font-bold mt-1">{orderMetrics.ready}</p>
          </div>
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
            <div className="flex items-center justify-between text-xs text-rose-100/75">
              <span>Completed</span>
              <CheckCircle2 className="w-4 h-4 text-sky-300" />
            </div>
            <p className="text-xl font-bold mt-1">{orderMetrics.completed}</p>
          </div>
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
            <div className="flex items-center justify-between text-xs text-rose-100/75">
              <span>Order Value</span>
              <Clock className="w-4 h-4 text-rose-300" />
            </div>
            <p className="text-xl font-bold mt-1 tabular-nums">
              {formatCurrency(orderMetrics.totalLkr, 'Rs.')}
            </p>
          </div>
        </div>
      </section>

      <Card className="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
            <SearchBar value={search} onChange={setSearch} placeholder="Search order #, table, or notes..." />
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="ACTIVE">All Active Open Orders</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PREPARING">Preparing</option>
              <option value="READY">Ready</option>
              <option value="SERVED">Served</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
            <Select value={orderTypeFilter} onChange={(e) => setOrderTypeFilter(e.target.value)}>
              <option value="">All Order Types</option>
              <option value="DINE_IN">Dine-In</option>
              <option value="TAKEAWAY">Takeaway</option>
              <option value="DELIVERY">Delivery</option>
              <option value="PICKUP">Pickup</option>
            </Select>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-slate-100 text-xs font-semibold shrink-0 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setDisplayMode('cards')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                displayMode === 'cards'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Cards
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                displayMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" /> Table
            </button>
          </div>
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadOrders} />}

      {displayMode === 'cards' ? (
        loading ? (
          <Card className="p-6 text-sm text-slate-500">Loading orders...</Card>
        ) : orders.length === 0 ? (
          <Card className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-900">No orders found</p>
            <p className="text-xs text-slate-500 mt-1">Submit a new order or adjust your status filter.</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {orders.map((o) => (
              <article
                key={o.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div
                    className={`h-1.5 w-full ${
                      o.status === 'READY'
                        ? 'bg-emerald-500'
                        : o.status === 'CANCELLED'
                        ? 'bg-rose-400'
                        : o.status === 'COMPLETED'
                        ? 'bg-slate-400'
                        : 'bg-brand-600'
                    }`}
                  />
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-slate-900">{o.orderNumber}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {formatDateTime(o.createdAt)}
                        </p>
                      </div>
                      <StatusBadge status={o.status} />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 mt-3">
                      <Badge variant="neutral">{o.orderType.replace('_', ' ')}</Badge>
                      {o.tableNumber && <Badge variant="brand">Table {o.tableNumber}</Badge>}
                      <Badge variant="info">{o.items?.length || 0} item(s)</Badge>
                    </div>

                    {o.items?.length > 0 && (
                      <p className="text-xs text-slate-600 mt-2.5 line-clamp-2">
                        {o.items.map((it) => `${it.quantity}× ${it.itemName}`).join(', ')}
                      </p>
                    )}

                    <OrderStepBar status={o.status} />
                  </div>
                </div>

                <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                    {formatCurrency(o.totalAmount, 'Rs.')}
                  </span>
                  <div className="inline-flex items-center gap-1">
                    <Button size="xs" variant="ghost" onClick={() => setSelectedOrder(o)} title="View details">
                      <Eye className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="xs" variant="ghost" onClick={() => setKotOrder(o)} title="Print Kitchen Ticket">
                      <Printer className="w-3.5 h-3.5" />
                    </Button>
                    {canBill && o.paymentStatus !== 'PAID' && o.status !== 'CANCELLED' && (
                      <Link to={`/pos?orderId=${o.id}`}>
                        <Button size="xs" variant="success" title="Collect Payment / Bill">
                          <CreditCard className="w-3.5 h-3.5" /> Pay
                        </Button>
                      </Link>
                    )}
                    {canEdit && NEXT_STATUS[o.status] && (
                      <Button
                        size="xs"
                        variant={o.status === 'READY' ? 'success' : 'secondary'}
                        onClick={() => handleAdvanceStatus(o, NEXT_STATUS[o.status])}
                      >
                        → {NEXT_STATUS[o.status]}
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      ) : (
        <Card className="overflow-hidden">
          <DataTable
            columns={columns}
            data={orders}
            loading={loading}
            emptyTitle="No orders found"
            emptyDescription="Submit a new order or adjust your status filter."
          />
        </Card>
      )}

      {/* Order Detail Modal */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Order ${selectedOrder.orderNumber}` : ''}
        description={
          selectedOrder
            ? `${selectedOrder.orderType.replace('_', ' ')} ${selectedOrder.tableNumber ? `• Table ${selectedOrder.tableNumber}` : ''} • Waiter: ${selectedOrder.waiterName}`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {selectedOrder && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <StatusBadge status={selectedOrder.status} />
                <StatusBadge status={selectedOrder.paymentStatus} />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button size="xs" variant="secondary" onClick={() => setKotOrder(selectedOrder)}>
                  <Printer className="w-3.5 h-3.5" /> KOT
                </Button>
                {canEdit && !['COMPLETED', 'CANCELLED'].includes(selectedOrder.status) && (
                  <>
                    <Link to={`/orders/new?orderId=${selectedOrder.id}`}>
                      <Button size="xs" variant="secondary">+ Add Items</Button>
                    </Link>
                    {selectedOrder.orderType === 'DINE_IN' && (
                      <Button
                        size="xs"
                        variant="secondary"
                        onClick={() => setTransferOrder(selectedOrder)}
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" /> Transfer
                      </Button>
                    )}
                    <Button size="xs" variant="secondary" onClick={() => setMergeSource(selectedOrder)}>
                      <GitMerge className="w-3.5 h-3.5" /> Merge
                    </Button>
                    <Button
                      size="xs"
                      variant="secondary"
                      onClick={() => {
                        setSplitTarget(selectedOrder);
                        setSplitItemIds([]);
                      }}
                    >
                      <Scissors className="w-3.5 h-3.5" /> Split
                    </Button>
                  </>
                )}
                {canCancel && !['COMPLETED', 'CANCELLED'].includes(selectedOrder.status) && (
                  <Button
                    size="xs"
                    variant="danger"
                    onClick={() => setCancelModalOrder(selectedOrder)}
                  >
                    <XCircle className="w-3.5 h-3.5" /> Cancel
                  </Button>
                )}
              </div>
            </div>

            {selectedOrder.cancellationReason && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                <strong>Cancellation Reason:</strong> {selectedOrder.cancellationReason}
              </div>
            )}

            {/* Items */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-slate-400">Ordered Items</p>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {selectedOrder.items.map((it) => (
                  <div
                    key={it.id}
                    className={`p-3 flex items-center justify-between gap-3 text-xs ${
                      it.status === 'CANCELLED' ? 'bg-slate-50 opacity-50 line-through' : 'bg-white'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {it.quantity}× {it.itemName} {it.variantName ? `(${it.variantName})` : ''}
                      </p>
                      {it.modifiers.length > 0 && (
                        <p className="text-brand-700">+ {it.modifiers.map((m) => m.name).join(', ')}</p>
                      )}
                      {it.notes && <p className="text-slate-500 italic">“{it.notes}”</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status={it.status} />
                      <span className="font-bold text-slate-900">{formatCurrency(it.lineTotal, 'Rs.')}</span>
                      {canEdit && it.status === 'PENDING' && !['COMPLETED', 'CANCELLED'].includes(selectedOrder.status) && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(selectedOrder.id, it.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="Remove pending item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(selectedOrder.subtotal, 'Rs.')}</span></div>
              <div className="flex justify-between"><span>Service Charge</span><span>{formatCurrency(selectedOrder.serviceCharge, 'Rs.')}</span></div>
              <div className="flex justify-between"><span>Tax</span><span>{formatCurrency(selectedOrder.taxAmount, 'Rs.')}</span></div>
              <div className="flex justify-between font-bold text-sm text-slate-900 pt-1.5 border-t border-slate-200">
                <span>Grand Total</span><span>{formatCurrency(selectedOrder.totalAmount, 'Rs.')}</span>
              </div>
            </div>

            {/* Status History */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-slate-400">Order Status History</p>
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 text-xs">
                {selectedOrder.statusHistory.map((h) => (
                  <div key={h.id} className="py-2 flex justify-between gap-3">
                    <div>
                      <span className="font-semibold text-slate-800">{h.toStatus}</span>
                      <span className="text-slate-500"> — {h.reason || 'Updated'} (by {h.changedBy})</span>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">{formatDateTime(h.createdAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Printable Kitchen Ticket (KOT) Modal */}
      <Modal
        open={Boolean(kotOrder)}
        onClose={() => setKotOrder(null)}
        title="Kitchen Order Ticket (KOT)"
        maxWidth="max-w-md"
      >
        {kotOrder && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border-2 border-dashed border-slate-300 font-mono text-xs space-y-3 bg-white">
              <div className="text-center border-b border-dashed border-slate-300 pb-2">
                <p className="font-bold text-sm">KITCHEN ORDER TICKET</p>
                <p>{kotOrder.orderNumber} • {kotOrder.orderType}</p>
                {kotOrder.tableNumber && <p className="font-bold">TABLE: {kotOrder.tableNumber}</p>}
                <p>{formatDateTime(kotOrder.createdAt)}</p>
              </div>
              <div className="space-y-2">
                {kotOrder.items
                  .filter((i) => i.status !== 'CANCELLED')
                  .map((i) => (
                    <div key={i.id}>
                      <p className="font-bold">
                        {i.quantity} x {i.itemName} {i.variantName ? `[${i.variantName}]` : ''}
                      </p>
                      {i.modifiers.length > 0 && (
                        <p className="pl-3">+ {i.modifiers.map((m) => m.name).join(', ')}</p>
                      )}
                      {i.notes && <p className="pl-3">NOTE: {i.notes}</p>}
                    </div>
                  ))}
              </div>
              {kotOrder.notes && (
                <div className="border-t border-dashed border-slate-300 pt-2">
                  <p>ORDER NOTE: {kotOrder.notes}</p>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setKotOrder(null)}>Close</Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-4 h-4" /> Print Ticket
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Cancel Order Modal */}
      <Modal
        open={Boolean(cancelModalOrder)}
        onClose={() => setCancelModalOrder(null)}
        title={`Cancel ${cancelModalOrder?.orderNumber || 'Order'}`}
        description="Submitted orders are never silently deleted. Record an authorized cancellation reason."
      >
        <form onSubmit={handleCancelSubmit} className="space-y-4">
          <Input
            label="Cancellation Reason"
            required
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="e.g. Guest changed mind before cooking"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCancelModalOrder(null)}>Back</Button>
            <Button type="submit" variant="danger" loading={saving}>Confirm Cancel</Button>
          </div>
        </form>
      </Modal>

      {/* Transfer Table Modal */}
      <Modal
        open={Boolean(transferOrder)}
        onClose={() => setTransferOrder(null)}
        title={`Transfer ${transferOrder?.orderNumber || ''}`}
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          <Select
            label="Destination Table"
            required
            value={transferToTableId}
            onChange={(e) => setTransferToTableId(e.target.value)}
          >
            <option value="">Select table...</option>
            {tables.map((t) => (
              <option key={t.id} value={t.id}>
                {t.tableNumber} ({t.sectionName} • {t.status})
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTransferOrder(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>Transfer</Button>
          </div>
        </form>
      </Modal>

      {/* Merge Order Modal */}
      <Modal
        open={Boolean(mergeSource)}
        onClose={() => setMergeSource(null)}
        title={`Merge ${mergeSource?.orderNumber || ''}`}
        description="Moves all active items into the target open order."
      >
        <form onSubmit={handleMergeSubmit} className="space-y-4">
          <Select
            label="Target Open Order"
            required
            value={mergeTargetId}
            onChange={(e) => setMergeTargetId(e.target.value)}
          >
            <option value="">Select target order...</option>
            {openOrdersForMerge.map((o) => (
              <option key={o.id} value={o.id}>
                {o.orderNumber} {o.tableNumber ? `(Table ${o.tableNumber})` : ''} — {formatCurrency(o.totalAmount, 'Rs.')}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setMergeSource(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>Merge Orders</Button>
          </div>
        </form>
      </Modal>

      {/* Split Order Modal */}
      <Modal
        open={Boolean(splitTarget)}
        onClose={() => setSplitTarget(null)}
        title={`Split ${splitTarget?.orderNumber || ''}`}
        description="Select items to move into a new separate order."
      >
        {splitTarget && (
          <form onSubmit={handleSplitSubmit} className="space-y-4">
            <div className="space-y-2">
              {splitTarget.items
                .filter((i) => i.status !== 'CANCELLED')
                .map((it) => {
                  const checked = splitItemIds.includes(it.id);
                  return (
                    <label
                      key={it.id}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 text-xs cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSplitItemIds((prev) =>
                              checked ? prev.filter((id) => id !== it.id) : [...prev, it.id]
                            )
                          }
                        />
                        <span>{it.quantity}× {it.itemName}</span>
                      </span>
                      <span className="font-semibold">{formatCurrency(it.lineTotal, 'Rs.')}</span>
                    </label>
                  );
                })}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setSplitTarget(null)}>Cancel</Button>
              <Button type="submit" loading={saving} disabled={splitItemIds.length === 0}>
                Split Selected Items
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </PageContainer>
  );
}
