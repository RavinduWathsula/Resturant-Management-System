import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Users,
  ArrowRightLeft,
  Link2,
  Unlink,
  History,
  Edit2,
  Trash2,
  Armchair,
  UserCheck,
  Layers,
  CalendarPlus,
  UtensilsCrossed,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { reservationsApi, tablesApi } from '../../api/endpoints';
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
  ConfirmDialog,
  PageContainer,
  PageHeader,
  EmptyState,
  LoadingSkeleton,
  ErrorBanner,
} from '../../components/ui';
import { formatDateTime } from '../../utils/formatters';

const STATUS_META = {
  AVAILABLE: {
    label: 'Available',
    dot: 'bg-emerald-500',
    border: 'border-emerald-300 hover:border-emerald-400',
    topBar: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  OCCUPIED: {
    label: 'Occupied',
    dot: 'bg-amber-500',
    border: 'border-amber-300 hover:border-amber-400',
    topBar: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  RESERVED: {
    label: 'Reserved',
    dot: 'bg-blue-500',
    border: 'border-blue-300 hover:border-blue-400',
    topBar: 'bg-blue-500',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  CLEANING: {
    label: 'Cleaning',
    dot: 'bg-purple-500',
    border: 'border-purple-300 hover:border-purple-400',
    topBar: 'bg-purple-500',
    badge: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  OUT_OF_SERVICE: {
    label: 'Out of Service',
    dot: 'bg-rose-500',
    border: 'border-rose-300 hover:border-rose-400',
    topBar: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

function getTodayColombo() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function SeatVisual({ capacity = 4, status }) {
  const seats = Math.min(Math.max(Number(capacity) || 2, 2), 8);
  const topSeats = Math.ceil(seats / 2);
  const bottomSeats = Math.floor(seats / 2);
  const dotColor =
    status === 'AVAILABLE'
      ? 'bg-emerald-400'
      : status === 'OCCUPIED'
      ? 'bg-amber-400'
      : status === 'RESERVED'
      ? 'bg-blue-400'
      : status === 'CLEANING'
      ? 'bg-purple-400'
      : 'bg-rose-400';

  return (
    <div className="flex flex-col items-center gap-1 py-1.5" aria-hidden="true">
      <div className="flex items-center gap-1.5">
        {Array.from({ length: topSeats }).map((_, i) => (
          <span key={`t-${i}`} className={`w-2.5 h-1.5 rounded-full ${dotColor}`} />
        ))}
      </div>
      <div className="w-16 h-6 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center text-[10px] font-bold text-slate-600">
        {capacity}p
      </div>
      <div className="flex items-center gap-1.5">
        {Array.from({ length: bottomSeats }).map((_, i) => (
          <span key={`b-${i}`} className={`w-2.5 h-1.5 rounded-full ${dotColor}`} />
        ))}
      </div>
    </div>
  );
}

export function TablesPage() {
  const toast = useToast();
  const { hasAnyPermission } = useAuth();
  const { socket } = useSocket();

  const canCreate = hasAnyPermission(['tables.create', 'tables.manage']);
  const canEdit = hasAnyPermission(['tables.edit', 'tables.manage']);
  const canDelete = hasAnyPermission(['tables.delete', 'tables.manage']);
  const canBook = hasAnyPermission(['reservations.create', 'reservations.manage']);
  const canOrder = hasAnyPermission(['orders.create', 'orders.manage']);

  const [sections, setSections] = useState([]);
  const [tables, setTables] = useState([]);
  const [waiters, setWaiters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeSection, setActiveSection] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('');

  // Combine mode
  const [combineMode, setCombineMode] = useState(false);
  const [selectedForCombine, setSelectedForCombine] = useState([]);

  // Modals
  const [selectedTable, setSelectedTable] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [sectionForm, setSectionForm] = useState({ name: '', description: '' });

  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState(null);
  const [tableForm, setTableForm] = useState({
    sectionId: '',
    tableNumber: '',
    capacity: '4',
    assignedWaiterId: '',
  });

  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferForm, setTransferForm] = useState({ fromTableId: '', toTableId: '', notes: '' });

  // Quick Table Booking modal (available to Waiters, Cashiers, Receptionists, Managers, Owners)
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [bookingForm, setBookingForm] = useState({
    tableId: '',
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    date: getTodayColombo(),
    time: '19:30',
    partySize: '2',
    durationMins: '90',
    specialRequests: '',
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [secRes, tblRes, wtrRes] = await Promise.all([
        tablesApi.listSections(),
        tablesApi.list(),
        tablesApi.listWaiters(),
      ]);
      setSections(secRes.data || []);
      setTables(tblRes.data || []);
      setWaiters(wtrRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load restaurant floor plan'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!socket) return undefined;
    const onRefresh = () => loadData();
    socket.on('table:updated', onRefresh);
    socket.on('table:deleted', onRefresh);
    socket.on('tables:refresh', onRefresh);
    return () => {
      socket.off('table:updated', onRefresh);
      socket.off('table:deleted', onRefresh);
      socket.off('tables:refresh', onRefresh);
    };
  }, [socket, loadData]);

  const statusCounts = useMemo(() => {
    const counts = { AVAILABLE: 0, OCCUPIED: 0, RESERVED: 0, CLEANING: 0, OUT_OF_SERVICE: 0 };
    for (const t of tables) counts[t.status] = (counts[t.status] || 0) + 1;
    return counts;
  }, [tables]);

  const visibleTables = useMemo(() => {
    return tables.filter((t) => {
      if (activeSection !== 'ALL' && String(t.sectionId) !== String(activeSection)) return false;
      if (statusFilter && t.status !== statusFilter) return false;
      return true;
    });
  }, [tables, activeSection, statusFilter]);

  const groupedBySection = useMemo(() => {
    const map = new Map();
    for (const t of visibleTables) {
      if (!map.has(t.sectionName)) map.set(t.sectionName, []);
      map.get(t.sectionName).push(t);
    }
    return Array.from(map.entries());
  }, [visibleTables]);

  const openTableDrawer = async (table) => {
    if (combineMode) {
      setSelectedForCombine((prev) =>
        prev.includes(table.id) ? prev.filter((id) => id !== table.id) : [...prev, table.id]
      );
      return;
    }
    setSelectedTable(table);
    setHistoryLoading(true);
    try {
      const res = await tablesApi.history(table.id);
      setHistoryItems(res.data || []);
    } catch {
      setHistoryItems([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleCreateSection = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await tablesApi.createSection(sectionForm);
      toast.success('Dining section created');
      setSectionModalOpen(false);
      setSectionForm({ name: '', description: '' });
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openAddTable = () => {
    setEditingTable(null);
    setTableForm({
      sectionId: sections[0]?.id ? String(sections[0].id) : '',
      tableNumber: '',
      capacity: '4',
      assignedWaiterId: '',
    });
    setTableModalOpen(true);
  };

  const openEditTable = (table) => {
    setEditingTable(table);
    setTableForm({
      sectionId: String(table.sectionId),
      tableNumber: table.tableNumber,
      capacity: String(table.capacity),
      assignedWaiterId: table.assignedWaiter?.id ? String(table.assignedWaiter.id) : '',
    });
    setSelectedTable(null);
    setTableModalOpen(true);
  };

  const handleSaveTable = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        sectionId: Number(tableForm.sectionId),
        tableNumber: tableForm.tableNumber.trim(),
        capacity: Number(tableForm.capacity),
        assignedWaiterId: tableForm.assignedWaiterId ? Number(tableForm.assignedWaiterId) : null,
      };
      if (editingTable) {
        await tablesApi.update(editingTable.id, payload);
        toast.success('Table updated successfully');
      } else {
        await tablesApi.create(payload);
        toast.success('Table added to floor plan');
      }
      setTableModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (tableId, nextStatus) => {
    setSaving(true);
    try {
      const res = await tablesApi.updateStatus(tableId, { status: nextStatus });
      toast.success(`Table ${res.data.tableNumber} marked as ${STATUS_META[nextStatus].label}`);
      setSelectedTable(res.data);
      loadData();
      const hist = await tablesApi.history(tableId);
      setHistoryItems(hist.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAssignWaiter = async (tableId, waiterId) => {
    setSaving(true);
    try {
      const res = await tablesApi.assignWaiter(tableId, waiterId ? Number(waiterId) : null);
      toast.success('Waiter assignment updated');
      setSelectedTable(res.data);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCombineConfirm = async () => {
    if (selectedForCombine.length < 2) {
      toast.error('Select at least 2 tables to combine.');
      return;
    }
    setSaving(true);
    try {
      await tablesApi.combine(selectedForCombine);
      toast.success('Tables combined successfully');
      setCombineMode(false);
      setSelectedForCombine([]);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSeparateGroup = async (groupId) => {
    setSaving(true);
    try {
      await tablesApi.separate(groupId);
      toast.success(`Separated combined group ${groupId}`);
      setSelectedTable(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await tablesApi.transfer({
        fromTableId: Number(transferForm.fromTableId),
        toTableId: Number(transferForm.toTableId),
        notes: transferForm.notes.trim() || null,
      });
      toast.success('Customers and open orders transferred successfully');
      setTransferModalOpen(false);
      setTransferForm({ fromTableId: '', toTableId: '', notes: '' });
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await tablesApi.remove(deleteTarget.id);
      toast.success(`Table ${deleteTarget.tableNumber} archived`);
      setDeleteTarget(null);
      setSelectedTable(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openQuickBook = (table = null) => {
    setBookingForm({
      tableId: table ? String(table.id) : '',
      customerName: '',
      customerPhone: '',
      customerEmail: '',
      date: getTodayColombo(),
      time: '19:30',
      partySize: table ? String(Math.min(2, table.capacity || 2)) : '2',
      durationMins: '90',
      specialRequests: '',
    });
    setBookModalOpen(true);
  };

  const handleBookTableSubmit = async (e) => {
    e.preventDefault();
    if (!bookingForm.customerName.trim() || !bookingForm.customerPhone.trim()) {
      toast.error('Customer name and phone number are required');
      return;
    }
    const isoTime = new Date(`${bookingForm.date}T${bookingForm.time}:00+05:30`).toISOString();
    setSaving(true);
    try {
      await reservationsApi.create({
        tableId: bookingForm.tableId ? Number(bookingForm.tableId) : null,
        customerName: bookingForm.customerName.trim(),
        customerPhone: bookingForm.customerPhone.trim(),
        customerEmail: bookingForm.customerEmail.trim() || undefined,
        partySize: Number(bookingForm.partySize) || 2,
        reservationTime: isoTime,
        durationMins: Number(bookingForm.durationMins) || 90,
        status: 'CONFIRMED',
        specialRequests: bookingForm.specialRequests.trim() || undefined,
      });
      toast.success('Table booked and confirmed!');
      setBookModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not book table'));
    } finally {
      setSaving(false);
    }
  };

  const occupiedTables = tables.filter((t) => t.status === 'OCCUPIED');
  const availableTables = tables.filter((t) => t.status === 'AVAILABLE');
  const occupancyPct = tables.length > 0 ? Math.round((occupiedTables.length / tables.length) * 100) : 0;

  return (
    <PageContainer>
      {/* Creative Floor Plan Command Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-[#24131c] to-[#5a0b28] text-white p-6 shadow-lg border border-white/10">
        <div
          className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-rose-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                <Wifi className="w-3 h-3" /> Live Floor Sync
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-medium text-rose-100">
                <Sparkles className="w-3 h-3 text-amber-300" /> {occupancyPct}% Occupied
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Table Management &amp; Live Floor Plan
            </h1>
            <p className="text-sm text-rose-100/80 mt-1">
              Visual real-time seating map, direct table booking for staff, waiter assignments, transfers &amp; combinations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canBook && (
              <Button
                size="sm"
                onClick={() => openQuickBook(null)}
                className="!bg-rose-600 hover:!bg-rose-500 !text-white shadow-md shadow-rose-950/40"
              >
                <CalendarPlus className="w-4 h-4" />
                Book Table
              </Button>
            )}
            {canEdit && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setTransferModalOpen(true)}
                  disabled={occupiedTables.length === 0 || availableTables.length === 0}
                  className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  Transfer
                </Button>
                <Button
                  size="sm"
                  variant={combineMode ? 'primary' : 'secondary'}
                  onClick={() => {
                    setCombineMode((m) => !m);
                    setSelectedForCombine([]);
                  }}
                  className={combineMode ? '' : '!bg-white/10 !text-white !border-white/20 hover:!bg-white/20'}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  {combineMode ? `Combining (${selectedForCombine.length})` : 'Combine'}
                </Button>
              </>
            )}
            {canCreate && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setSectionModalOpen(true)}
                  className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Add Section
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={openAddTable}
                  className="!bg-white !text-slate-900 hover:!bg-rose-50"
                >
                  <Plus className="w-4 h-4" />
                  Add Table
                </Button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Status Legend Bar */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStatusFilter('')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                statusFilter === ''
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              All Tables ({tables.length})
            </button>
            {Object.entries(STATUS_META).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(statusFilter === key ? '' : key)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                  statusFilter === key
                    ? 'ring-2 ring-brand-500/40 ' + meta.badge
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${meta.dot}`} />
                <span>{meta.label}</span>
                <span className="font-bold">({statusCounts[key] || 0})</span>
              </button>
            ))}
          </div>

          {combineMode && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600">
                Click tables to select ({selectedForCombine.length} selected)
              </span>
              <Button size="sm" onClick={handleCombineConfirm} loading={saving}>
                Confirm Combine
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Section Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveSection('ALL')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
            activeSection === 'ALL'
              ? 'bg-brand-600 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          All Sections
        </button>
        {sections.map((sec) => (
          <button
            key={sec.id}
            type="button"
            onClick={() => setActiveSection(String(sec.id))}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
              String(activeSection) === String(sec.id)
                ? 'bg-brand-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {sec.name} ({sec._count?.tables ?? 0})
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {/* Visual Floor Plan Grid */}
      {loading ? (
        <Card className="p-6">
          <LoadingSkeleton rows={5} />
        </Card>
      ) : groupedBySection.length === 0 ? (
        <Card>
          <EmptyState
            icon={Armchair}
            title="No tables found"
            description="Create a dining section and add restaurant tables to build your visual floor plan."
            action={canCreate ? <Button onClick={openAddTable}>Add First Table</Button> : null}
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {groupedBySection.map(([sectionName, sectionTables]) => (
            <div key={sectionName} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                  {sectionName} ({sectionTables.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {sectionTables.map((table) => {
                  const meta = STATUS_META[table.status] || STATUS_META.AVAILABLE;
                  const isPicked = selectedForCombine.includes(table.id);
                  const isBookable = !['OCCUPIED', 'OUT_OF_SERVICE'].includes(table.status);
                  return (
                    <div
                      key={table.id}
                      className={`group bg-white rounded-2xl border-2 overflow-hidden shadow-xs hover:shadow-lg transition-all relative flex flex-col ${
                        isPicked ? 'border-brand-600 ring-2 ring-brand-500/30' : meta.border
                      }`}
                    >
                      <div className={`h-1.5 w-full ${meta.topBar}`} />
                      <button
                        type="button"
                        onClick={() => openTableDrawer(table)}
                        className="text-left p-4 space-y-2.5 flex-1 w-full"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-lg font-extrabold text-slate-900 tracking-tight">
                              {table.tableNumber}
                            </p>
                            <p className="text-xs text-slate-500 inline-flex items-center gap-1">
                              <Users className="w-3.5 h-3.5" />
                              {table.capacity} Seats
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <SeatVisual capacity={table.capacity} status={table.status} />

                        {table.combinedGroupId && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold">
                            <Link2 className="w-3 h-3" />
                            {table.combinedGroupId}
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1 truncate">
                            <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">
                              {table.assignedWaiter?.fullName || 'No Waiter'}
                            </span>
                          </span>
                          {table.upcomingReservationsCount > 0 && (
                            <Badge variant="info">{table.upcomingReservationsCount} res</Badge>
                          )}
                        </div>
                      </button>

                      {/* Direct Staff Actions Footer (Book Table / New Order) */}
                      {(canBook || canOrder) && !combineMode && (
                        <div className="px-3 pb-3 pt-1 flex items-center gap-2">
                          {canBook && isBookable && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openQuickBook(table);
                              }}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 hover:border-rose-600 text-xs font-semibold transition"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" /> Book
                            </button>
                          )}
                          {canOrder && table.status !== 'OUT_OF_SERVICE' && (
                            <Link
                              to={`/orders/new?tableId=${table.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-brand-600 text-white text-xs font-semibold transition"
                            >
                              <UtensilsCrossed className="w-3.5 h-3.5" /> Order
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Table Action & History Modal */}
      <Modal
        open={Boolean(selectedTable)}
        onClose={() => setSelectedTable(null)}
        title={selectedTable ? `Table ${selectedTable.tableNumber}` : ''}
        description={
          selectedTable
            ? `${selectedTable.sectionName} • ${selectedTable.capacity} seats`
            : ''
        }
        maxWidth="max-w-xl"
      >
        {selectedTable && (
          <div className="space-y-5">
            {/* Quick Status Switcher */}
            {canEdit && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Update Table Status
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Object.entries(STATUS_META).map(([key, meta]) => (
                    <button
                      key={key}
                      type="button"
                      disabled={saving || selectedTable.status === key}
                      onClick={() => handleStatusChange(selectedTable.id, key)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition ${
                        selectedTable.status === key
                          ? meta.badge + ' ring-2 ring-brand-500/30'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                      {meta.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Waiter Assignment */}
            {canEdit && (
              <Select
                label="Assigned Waiter"
                value={selectedTable.assignedWaiter?.id || ''}
                onChange={(e) => handleAssignWaiter(selectedTable.id, e.target.value)}
              >
                <option value="">Unassigned</option>
                {waiters.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.fullName} ({w.roleName})
                  </option>
                ))}
              </Select>
            )}

            {/* Combined Group Action */}
            {selectedTable.combinedGroupId && canEdit && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs">
                <div>
                  <p className="font-semibold text-indigo-900">
                    Combined Group: {selectedTable.combinedGroupId}
                  </p>
                  <p className="text-indigo-700">Separate to return tables to individual seating.</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleSeparateGroup(selectedTable.combinedGroupId)}
                  loading={saving}
                >
                  <Unlink className="w-3.5 h-3.5" />
                  Separate
                </Button>
              </div>
            )}

            {/* Edit / Archive Buttons */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                {canEdit && (
                  <Button size="sm" variant="secondary" onClick={() => openEditTable(selectedTable)}>
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit Table
                  </Button>
                )}
                {canDelete && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setDeleteTarget(selectedTable)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Table
                  </Button>
                )}
              </div>
            </div>

            {/* Table History Timeline */}
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <History className="w-4 h-4 text-brand-600" />
                <span>Table History</span>
              </div>
              {historyLoading ? (
                <LoadingSkeleton rows={3} />
              ) : historyItems.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">No history recorded for this table yet.</p>
              ) : (
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                  {historyItems.map((h) => (
                    <div key={h.id} className="py-2 text-xs flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-800">{h.action.replace(/_/g, ' ')}</p>
                        <p className="text-slate-500">{h.details}</p>
                        <p className="text-[11px] text-slate-400">By {h.performedBy}</p>
                      </div>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatDateTime(h.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add Section Modal */}
      <Modal
        open={sectionModalOpen}
        onClose={() => setSectionModalOpen(false)}
        title="Add Dining Section"
        description="Create a new restaurant zone (e.g., Rooftop, Main Hall, VIP Room)."
      >
        <form onSubmit={handleCreateSection} className="space-y-4">
          <Input
            label="Section Name"
            required
            value={sectionForm.name}
            onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })}
            placeholder="e.g. Rooftop Lounge"
          />
          <Input
            label="Description"
            value={sectionForm.description}
            onChange={(e) => setSectionForm({ ...sectionForm, description: e.target.value })}
            placeholder="Optional seating area notes"
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setSectionModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Section
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Table Modal */}
      <Modal
        open={tableModalOpen}
        onClose={() => setTableModalOpen(false)}
        title={editingTable ? `Edit Table ${editingTable.tableNumber}` : 'Add Restaurant Table'}
      >
        <form onSubmit={handleSaveTable} className="space-y-4">
          <Select
            label="Dining Section"
            required
            value={tableForm.sectionId}
            onChange={(e) => setTableForm({ ...tableForm, sectionId: e.target.value })}
          >
            <option value="">Select section...</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Table Number"
              required
              value={tableForm.tableNumber}
              onChange={(e) => setTableForm({ ...tableForm, tableNumber: e.target.value })}
              placeholder="e.g. T-05"
            />
            <Input
              label="Seating Capacity"
              type="number"
              min="1"
              max="40"
              required
              value={tableForm.capacity}
              onChange={(e) => setTableForm({ ...tableForm, capacity: e.target.value })}
            />
          </div>
          <Select
            label="Assigned Waiter (Optional)"
            value={tableForm.assignedWaiterId}
            onChange={(e) => setTableForm({ ...tableForm, assignedWaiterId: e.target.value })}
          >
            <option value="">Unassigned</option>
            {waiters.map((w) => (
              <option key={w.id} value={w.id}>
                {w.fullName}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setTableModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingTable ? 'Save Table' : 'Add Table'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Transfer Customers Between Tables Modal */}
      <Modal
        open={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        title="Transfer Customers Between Tables"
        description="Moves seated guests, open orders, and assigned waiter atomically."
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          <Select
            label="From Occupied Table"
            required
            value={transferForm.fromTableId}
            onChange={(e) => setTransferForm({ ...transferForm, fromTableId: e.target.value })}
          >
            <option value="">Select occupied table...</option>
            {occupiedTables.map((t) => (
              <option key={t.id} value={t.id}>
                {t.tableNumber} ({t.sectionName} • {t.capacity} seats)
              </option>
            ))}
          </Select>
          <Select
            label="To Available Table"
            required
            value={transferForm.toTableId}
            onChange={(e) => setTransferForm({ ...transferForm, toTableId: e.target.value })}
          >
            <option value="">Select destination table...</option>
            {availableTables.map((t) => (
              <option key={t.id} value={t.id}>
                {t.tableNumber} ({t.sectionName} • {t.capacity} seats)
              </option>
            ))}
          </Select>
          <Input
            label="Transfer Notes (Optional)"
            value={transferForm.notes}
            onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
            placeholder="e.g. Guest requested window seating"
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setTransferModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Transfer Table
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quick Book Table Modal (Waiters, Cashiers, Receptionists, Managers, Owners) */}
      <Modal
        open={bookModalOpen}
        onClose={() => setBookModalOpen(false)}
        title="Book Restaurant Table"
        description="Create a confirmed table reservation right from the live floor plan."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleBookTableSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Customer Name"
              required
              value={bookingForm.customerName}
              onChange={(e) => setBookingForm({ ...bookingForm, customerName: e.target.value })}
              placeholder="Guest full name"
            />
            <Input
              label="Phone Number"
              required
              value={bookingForm.customerPhone}
              onChange={(e) => setBookingForm({ ...bookingForm, customerPhone: e.target.value })}
              placeholder="+94 77 123 4567"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Email (Optional)"
              type="email"
              value={bookingForm.customerEmail}
              onChange={(e) => setBookingForm({ ...bookingForm, customerEmail: e.target.value })}
              placeholder="guest@example.com"
            />
            <Select
              label="Assign Table"
              value={bookingForm.tableId}
              onChange={(e) => setBookingForm({ ...bookingForm, tableId: e.target.value })}
            >
              <option value="">Auto / Assign later</option>
              {tables
                .filter((t) => !['OCCUPIED', 'OUT_OF_SERVICE'].includes(t.status))
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.tableNumber} • {t.sectionName} ({t.capacity} seats)
                  </option>
                ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <Input
              label="Date"
              type="date"
              required
              min={getTodayColombo()}
              value={bookingForm.date}
              onChange={(e) => setBookingForm({ ...bookingForm, date: e.target.value })}
            />
            <Input
              label="Time"
              type="time"
              required
              value={bookingForm.time}
              onChange={(e) => setBookingForm({ ...bookingForm, time: e.target.value })}
            />
            <Input
              label="Guests"
              type="number"
              min="1"
              max="40"
              required
              value={bookingForm.partySize}
              onChange={(e) => setBookingForm({ ...bookingForm, partySize: e.target.value })}
            />
          </div>

          <Input
            label="Special Requests (Optional)"
            value={bookingForm.specialRequests}
            onChange={(e) => setBookingForm({ ...bookingForm, specialRequests: e.target.value })}
            placeholder="Birthday, window seat, dietary notes..."
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setBookModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              <CalendarPlus className="w-4 h-4" /> Confirm Table Booking
            </Button>
          </div>
        </form>
      </Modal>

      {/* Safe Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={saving}
        title="Archive Restaurant Table"
        confirmLabel="Archive Table"
        message={`Archive table ${deleteTarget?.tableNumber}? Tables with open orders, active reservations, or occupied status are protected and cannot be deleted.`}
      />
    </PageContainer>
  );
}
