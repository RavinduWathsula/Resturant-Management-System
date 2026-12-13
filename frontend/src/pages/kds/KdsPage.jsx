import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChefHat,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Flame,
  RefreshCw,
  Check,
  Play,
  Flag,
} from 'lucide-react';
import { kdsApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import {
  Button,
  Badge,
  Card,
  Input,
  Select,
  Modal,
  PageContainer,
  EmptyState,
  LoadingSkeleton,
  ErrorBanner,
} from '../../components/ui';
import { formatDateTime } from '../../utils/formatters';

function formatElapsed(createdAt, nowMs) {
  const sec = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 1000));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const STATUS_STYLE = {
  QUEUED: { label: 'Incoming', header: 'bg-slate-800 text-white', badge: 'bg-slate-100 text-slate-800' },
  ACCEPTED: { label: 'Accepted', header: 'bg-blue-700 text-white', badge: 'bg-blue-100 text-blue-800' },
  PREPARING: { label: 'Preparing', header: 'bg-amber-600 text-white', badge: 'bg-amber-100 text-amber-800' },
  READY: { label: 'Ready', header: 'bg-emerald-600 text-white', badge: 'bg-emerald-100 text-emerald-800' },
  BUMPED: { label: 'Completed', header: 'bg-slate-600 text-white', badge: 'bg-slate-100 text-slate-700' },
};

export function KdsPage() {
  const toast = useToast();
  const { hasPermission } = useAuth();
  const { socket, connected } = useSocket();
  const canEdit = hasPermission('kds.edit');

  const [stations, setStations] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [activeStation, setActiveStation] = useState('ALL');
  const [queueTab, setQueueTab] = useState('ACTIVE'); // ACTIVE | COMPLETED
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());

  // Issue reporting modal
  const [issueTicket, setIssueTicket] = useState(null);
  const [issueType, setIssueType] = useState('PREPARATION_ISSUE');
  const [issueMenuItemId, setIssueMenuItemId] = useState('');
  const [markSoldOut, setMarkSoldOut] = useState(false);
  const [issueMessage, setIssueMessage] = useState('');
  const [submittingIssue, setSubmittingIssue] = useState(false);

  // Live 1-second preparation timer tick
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadKds = useCallback(async () => {
    setError('');
    try {
      const [stRes, tkRes] = await Promise.all([
        kdsApi.stations(),
        kdsApi.tickets({
          station: activeStation,
          status: queueTab === 'COMPLETED' ? 'COMPLETED' : 'ACTIVE',
        }),
      ]);
      setStations(stRes.data || []);
      setTickets(tkRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load kitchen display queue'));
    } finally {
      setLoading(false);
    }
  }, [activeStation, queueTab]);

  useEffect(() => {
    setLoading(true);
    loadKds();
  }, [loadKds]);

  // Authenticated Socket.IO station room subscription + live updates
  useEffect(() => {
    if (!socket) return undefined;
    socket.emit('kds:join_station', activeStation);

    const onNewTicket = () => {
      toast.info('New kitchen order received!', 'Kitchen Queue');
      loadKds();
    };
    const onUpdated = () => loadKds();

    socket.on('kds:ticket_created', onNewTicket);
    socket.on('kds:ticket_updated', onUpdated);
    socket.on('order:created', onUpdated);
    socket.on('order:updated', onUpdated);

    return () => {
      socket.off('kds:ticket_created', onNewTicket);
      socket.off('kds:ticket_updated', onUpdated);
      socket.off('order:created', onUpdated);
      socket.off('order:updated', onUpdated);
    };
  }, [socket, activeStation, loadKds, toast]);

  const statusCounts = useMemo(() => {
    const counts = { QUEUED: 0, ACCEPTED: 0, PREPARING: 0, READY: 0 };
    for (const t of tickets) {
      if (counts[t.status] !== undefined) counts[t.status] += 1;
    }
    return counts;
  }, [tickets]);

  const visibleTickets = useMemo(() => {
    if (queueTab === 'COMPLETED' || statusFilter === 'ALL') return tickets;
    return tickets.filter((t) => t.status === statusFilter);
  }, [tickets, queueTab, statusFilter]);

  const handleTicketStatus = async (ticket, nextStatus) => {
    try {
      await kdsApi.updateTicketStatus(ticket.id, nextStatus);
      toast.success(`${ticket.orderNumber} → ${STATUS_STYLE[nextStatus]?.label || nextStatus}`);
      loadKds();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleItemToggle = async (item) => {
    if (!canEdit || queueTab === 'COMPLETED') return;
    const next =
      item.status === 'PENDING' ? 'PREPARING' : item.status === 'PREPARING' ? 'READY' : 'PREPARING';
    try {
      await kdsApi.updateItemStatus(item.id, next);
      loadKds();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openIssueModal = (ticket) => {
    setIssueTicket(ticket);
    setIssueType('PREPARATION_ISSUE');
    setIssueMenuItemId(ticket.items?.[0]?.menuItemId ? String(ticket.items[0].menuItemId) : '');
    setMarkSoldOut(false);
    setIssueMessage('');
  };

  const handleReportIssue = async (e) => {
    e.preventDefault();
    setSubmittingIssue(true);
    try {
      await kdsApi.reportIssue({
        ticketId: issueTicket?.id || null,
        issueType,
        menuItemId: issueMenuItemId ? Number(issueMenuItemId) : null,
        markSoldOut: issueType === 'UNAVAILABLE_INGREDIENT' ? markSoldOut : false,
        message: issueMessage.trim(),
      });
      toast.success('Issue reported to waiter & management');
      setIssueTicket(null);
      loadKds();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmittingIssue(false);
    }
  };

  return (
    <PageContainer>
      {/* High-Contrast Touchscreen Command Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 space-y-4 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-brand-600 flex items-center justify-center shrink-0">
              <ChefHat className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Kitchen Display System (KDS)</h1>
              <p className="text-xs text-slate-400">
                Real-time station routing • Touch any item to update prep progress
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                connected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              {connected ? '● Live Socket Sync' : '○ Reconnecting...'}
            </span>
            <button
              type="button"
              onClick={() => setQueueTab(queueTab === 'ACTIVE' ? 'COMPLETED' : 'ACTIVE')}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition"
            >
              {queueTab === 'ACTIVE' ? 'View Completed Tickets' : 'Back to Active Queue'}
            </button>
            <button
              type="button"
              onClick={loadKds}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 transition"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Configurable Kitchen Station Selector */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setActiveStation('ALL')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              activeStation === 'ALL'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            All Stations
          </button>
          {stations.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveStation(st.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                activeStation === st.id
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <span>{st.name}</span>
              {st.activeCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px]">
                  {st.activeCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Queue Status Filter Pills */}
        {queueTab === 'ACTIVE' && (
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800">
            {[
              { id: 'ALL', label: `All Active (${tickets.length})` },
              { id: 'QUEUED', label: `Incoming (${statusCounts.QUEUED})` },
              { id: 'ACCEPTED', label: `Accepted (${statusCounts.ACCEPTED})` },
              { id: 'PREPARING', label: `Preparing (${statusCounts.PREPARING})` },
              { id: 'READY', label: `Ready (${statusCounts.READY})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  statusFilter === pill.id
                    ? 'bg-white text-slate-900'
                    : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadKds} />}

      {/* Ticket Grid (Optimized for Large Monitors & Tablets) */}
      {loading ? (
        <Card className="p-6">
          <LoadingSkeleton rows={6} />
        </Card>
      ) : visibleTickets.length === 0 ? (
        <Card>
          <EmptyState
            icon={Flame}
            title={queueTab === 'COMPLETED' ? 'No completed tickets yet' : 'Kitchen queue is clear'}
            description="New waiter orders will appear here automatically in real time."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visibleTickets.map((ticket) => {
            const elapsedSec = Math.max(0, Math.floor((nowMs - new Date(ticket.createdAt).getTime()) / 1000));
            const targetSec = (ticket.targetPrepMins || 15) * 60;
            const isDelayed = queueTab === 'ACTIVE' && ticket.status !== 'READY' && elapsedSec >= targetSec;
            const isWarning = !isDelayed && queueTab === 'ACTIVE' && ticket.status !== 'READY' && elapsedSec >= targetSec * 0.8;

            const style = STATUS_STYLE[ticket.status] || STATUS_STYLE.QUEUED;
            const headerClass = isDelayed
              ? 'bg-rose-600 text-white'
              : isWarning
              ? 'bg-amber-600 text-white'
              : style.header;

            return (
              <div
                key={ticket.id}
                className={`bg-white rounded-2xl border-2 shadow-sm overflow-hidden flex flex-col justify-between ${
                  isDelayed
                    ? 'border-rose-500 ring-2 ring-rose-500/20'
                    : isWarning
                    ? 'border-amber-400'
                    : 'border-slate-200'
                }`}
              >
                <div>
                  {/* Ticket Header */}
                  <div className={`px-4 py-3 ${headerClass} flex items-start justify-between gap-2`}>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-extrabold tracking-tight">{ticket.orderNumber}</span>
                        {isDelayed && (
                          <span className="px-2 py-0.5 rounded-full bg-white text-rose-700 text-[10px] font-black uppercase animate-pulse">
                            DELAYED
                          </span>
                        )}
                      </div>
                      <p className="text-xs opacity-90 font-medium mt-0.5">
                        {ticket.tableNumber ? `Table ${ticket.tableNumber}` : ticket.orderType.replace('_', ' ')} •{' '}
                        {ticket.station.replace(/_/g, ' ')}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/20 font-mono text-sm font-bold">
                        <Clock className="w-3.5 h-3.5" />
                        {formatElapsed(ticket.createdAt, nowMs)}
                      </div>
                      <p className="text-[10px] opacity-80 mt-0.5">{style.label}</p>
                    </div>
                  </div>

                  {/* Ticket Meta */}
                  <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                    <span>Waiter: <strong>{ticket.waiterName}</strong></span>
                    <span>{formatDateTime(ticket.createdAt)}</span>
                  </div>

                  {ticket.issueNotes && (
                    <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-xs font-medium text-rose-800 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{ticket.issueNotes}</span>
                    </div>
                  )}

                  {/* Food Item List (Touch-Interactive) */}
                  <div className="p-3 space-y-2">
                    {ticket.items.map((item) => {
                      const isReady = item.status === 'READY';
                      const isPrep = item.status === 'PREPARING';
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={!canEdit || queueTab === 'COMPLETED'}
                          onClick={() => handleItemToggle(item)}
                          className={`w-full text-left p-3 rounded-xl border-2 transition flex items-start justify-between gap-3 ${
                            isReady
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                              : isPrep
                              ? 'bg-amber-50 border-amber-300 text-amber-950'
                              : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className={`text-sm font-bold ${isReady ? 'line-through opacity-75' : ''}`}>
                              <span className="inline-block w-7 text-brand-700">{item.quantity}×</span>
                              {item.itemName} {item.variantName ? `(${item.variantName})` : ''}
                            </p>
                            {item.modifiers?.length > 0 && (
                              <p className="text-xs text-brand-700 font-medium pl-7">
                                + {item.modifiers.join(', ')}
                              </p>
                            )}
                            {item.notes && (
                              <p className="text-xs text-rose-700 font-semibold pl-7 mt-0.5">
                                NOTE: {item.notes}
                              </p>
                            )}
                          </div>
                          <span
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase shrink-0 ${
                              isReady
                                ? 'bg-emerald-600 text-white'
                                : isPrep
                                ? 'bg-amber-500 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.status}
                          </span>
                        </button>
                      );
                    })}

                    {ticket.orderNotes && (
                      <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 text-xs text-amber-900">
                        <strong>Order Note:</strong> {ticket.orderNotes}
                      </div>
                    )}
                  </div>
                </div>

                {/* Large Touchscreen Action Footer */}
                {canEdit && queueTab === 'ACTIVE' && (
                  <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openIssueModal(ticket)}
                      className="p-3 rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 transition"
                      title="Report issue or unavailable ingredient"
                    >
                      <Flag className="w-4 h-4" />
                    </button>

                    {ticket.status === 'QUEUED' && (
                      <Button
                        size="lg"
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                        onClick={() => handleTicketStatus(ticket, 'ACCEPTED')}
                      >
                        <Check className="w-4 h-4" />
                        Accept Order
                      </Button>
                    )}

                    {ticket.status === 'ACCEPTED' && (
                      <Button
                        size="lg"
                        className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
                        onClick={() => handleTicketStatus(ticket, 'PREPARING')}
                      >
                        <Play className="w-4 h-4" />
                        Start Preparation
                      </Button>
                    )}

                    {ticket.status === 'PREPARING' && (
                      <Button
                        size="lg"
                        variant="success"
                        className="flex-1"
                        onClick={() => handleTicketStatus(ticket, 'READY')}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Mark Ticket Ready
                      </Button>
                    )}

                    {ticket.status === 'READY' && (
                      <Button
                        size="lg"
                        variant="secondary"
                        className="flex-1"
                        onClick={() => handleTicketStatus(ticket, 'BUMPED')}
                      >
                        Complete / Bump Ticket
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Report Unavailable Ingredient / Preparation Issue Modal */}
      <Modal
        open={Boolean(issueTicket)}
        onClose={() => setIssueTicket(null)}
        title={`Report Kitchen Issue — ${issueTicket?.orderNumber || ''}`}
        description="Immediately notifies the assigned waiter, managers, and inventory team."
      >
        <form onSubmit={handleReportIssue} className="space-y-4">
          <Select
            label="Issue Type"
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
          >
            <option value="PREPARATION_ISSUE">Preparation Delay / Equipment Issue</option>
            <option value="UNAVAILABLE_INGREDIENT">Unavailable Ingredient (86 Item)</option>
          </Select>

          {issueType === 'UNAVAILABLE_INGREDIENT' && (
            <>
              <Select
                label="Affected Food Item"
                value={issueMenuItemId}
                onChange={(e) => setIssueMenuItemId(e.target.value)}
              >
                <option value="">Select item...</option>
                {(issueTicket?.items || []).map((i) => (
                  <option key={i.id} value={i.menuItemId}>
                    {i.itemName}
                  </option>
                ))}
              </Select>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={markSoldOut}
                  onChange={(e) => setMarkSoldOut(e.target.checked)}
                />
                <span>Immediately mark this food item as Sold Out on the menu</span>
              </label>
            </>
          )}

          <Input
            label="Details"
            required
            value={issueMessage}
            onChange={(e) => setIssueMessage(e.target.value)}
            placeholder="e.g. Out of fresh cuttlefish — 10 min delay on grill"
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setIssueTicket(null)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={submittingIssue}>
              Submit Alert
            </Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
