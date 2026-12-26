import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Calendar as CalendarIcon,
  List,
  CheckCircle2,
  UserCheck,
  XCircle,
  AlertTriangle,
  Edit2,
  ChevronLeft,
  ChevronRight,
  Armchair,
  Users,
  Clock,
  Wifi,
} from 'lucide-react';
import { reservationsApi } from '../../api/endpoints';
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
  DatePicker,
  SearchBar,
  Modal,
  ConfirmDialog,
  DataTable,
  PageContainer,
  PageHeader,
  Tabs,
  ErrorBanner,
} from '../../components/ui';
import { formatDateTime } from '../../utils/formatters';

function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

function getCurrentMonthStr() {
  return new Date().toISOString().slice(0, 7);
}

const EMPTY_FORM = {
  customerName: '',
  customerPhone: '',
  customerEmail: '',
  partySize: '2',
  date: getTodayStr(),
  time: '19:00',
  durationMins: '90',
  tableId: '',
  status: 'CONFIRMED',
  specialRequests: '',
};

export function ReservationsPage() {
  const toast = useToast();
  const { hasAnyPermission } = useAuth();
  const { socket } = useSocket();
  const canCreate = hasAnyPermission(['reservations.create', 'reservations.manage']);
  const canEdit = hasAnyPermission(['reservations.edit', 'reservations.manage']);

  const [viewMode, setViewMode] = useState('list');
  const [reservations, setReservations] = useState([]);
  const [monthReservations, setMonthReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthStr());
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  // Modal & Smart Availability
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [tableOptions, setTableOptions] = useState([]);
  const [checkingTables, setCheckingTables] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);

  const loadReservations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listRes, monthRes] = await Promise.all([
        reservationsApi.list({
          date: selectedDate || undefined,
          status: statusFilter || undefined,
          search: search.trim() || undefined,
          limit: 100,
        }),
        reservationsApi.list({ month: selectedMonth, limit: 200 }),
      ]);
      setReservations(listRes.data || []);
      setMonthReservations(monthRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load reservations'));
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedMonth, statusFilter, search]);

  useEffect(() => {
    const t = setTimeout(loadReservations, 200);
    return () => clearTimeout(t);
  }, [loadReservations]);

  // Real-time refresh when a customer submits an online booking or staff updates a reservation
  useEffect(() => {
    if (!socket) return undefined;
    const onReservationUpdated = (payload) => {
      loadReservations();
      if (payload?.status === 'PENDING' && payload?.customerName) {
        toast.info(`New reservation request from ${payload.customerName} (${payload.partySize} guests)`);
      }
    };
    socket.on('reservation:updated', onReservationUpdated);
    return () => socket.off('reservation:updated', onReservationUpdated);
  }, [socket, loadReservations, toast]);

  // Live table availability check whenever date/time/duration/partySize changes in modal
  useEffect(() => {
    if (!formOpen || !form.date || !form.time) return;
    let active = true;
    async function check() {
      setCheckingTables(true);
      try {
        const iso = new Date(`${form.date}T${form.time}:00+05:30`).toISOString();
        const res = await reservationsApi.availableTables({
          reservationTime: iso,
          durationMins: Number(form.durationMins) || 90,
          partySize: Number(form.partySize) || 1,
          excludeReservationId: editing?.id || undefined,
        });
        if (active) setTableOptions(res.data || []);
      } catch {
        if (active) setTableOptions([]);
      } finally {
        if (active) setCheckingTables(false);
      }
    }
    check();
    return () => {
      active = false;
    };
  }, [formOpen, form.date, form.time, form.durationMins, form.partySize, editing]);

  const openCreate = (presetDate = null) => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, date: presetDate || selectedDate || getTodayStr() });
    setFormOpen(true);
  };

  const openEdit = (r) => {
    const dt = new Date(r.reservationTime);
    const colomboDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(dt);
    const colomboTime = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Colombo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(dt);

    setEditing(r);
    setForm({
      customerName: r.customerName,
      customerPhone: r.customerPhone,
      customerEmail: r.customerEmail || '',
      partySize: String(r.partySize),
      date: colomboDate,
      time: colomboTime,
      durationMins: String(r.durationMins || 90),
      tableId: r.tableId ? String(r.tableId) : '',
      status: r.status,
      specialRequests: r.specialRequests || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const reservationTime = new Date(`${form.date}T${form.time}:00+05:30`).toISOString();
      const payload = {
        customerName: form.customerName.trim(),
        customerPhone: form.customerPhone.trim(),
        customerEmail: form.customerEmail.trim() || null,
        partySize: Number(form.partySize),
        reservationTime,
        durationMins: Number(form.durationMins) || 90,
        tableId: form.tableId ? Number(form.tableId) : null,
        status: form.status,
        specialRequests: form.specialRequests.trim() || null,
      };
      if (editing) {
        await reservationsApi.update(editing.id, payload);
        toast.success('Reservation updated successfully');
      } else {
        await reservationsApi.create(payload);
        toast.success('Reservation created successfully');
      }
      setFormOpen(false);
      loadReservations();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusAction = async (resItem, nextStatus) => {
    setSaving(true);
    try {
      await reservationsApi.updateStatus(resItem.id, { status: nextStatus });
      toast.success(`Reservation for ${resItem.customerName} marked as ${nextStatus.replace('_', ' ')}`);
      setCancelTarget(null);
      loadReservations();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // Calendar Grid Helpers
  const calendarDays = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const firstDay = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    const startWeekday = firstDay.getDay();

    const countByDate = new Map();
    for (const r of monthReservations) {
      const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(
        new Date(r.reservationTime)
      );
      if (!countByDate.has(key)) countByDate.set(key, []);
      countByDate.get(key).push(r);
    }

    const cells = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr, items: countByDate.get(dateStr) || [] });
    }
    return cells;
  }, [selectedMonth, monthReservations]);

  const shiftMonth = (delta) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const columns = [
    {
      key: 'customer',
      label: 'Guest',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.customerName}</p>
          <p className="text-xs text-slate-500">{r.customerPhone}</p>
        </div>
      ),
    },
    {
      key: 'time',
      label: 'Date & Time (Asia/Colombo)',
      render: (r) => (
        <div>
          <p className="text-xs font-medium text-slate-800">{formatDateTime(r.reservationTime)}</p>
          <p className="text-[11px] text-slate-500">{r.durationMins} mins • {r.partySize} guests</p>
        </div>
      ),
    },
    {
      key: 'table',
      label: 'Assigned Table',
      render: (r) =>
        r.tableNumber ? (
          <Badge variant="brand">
            {r.tableNumber} ({r.sectionName})
          </Badge>
        ) : (
          <Badge variant="neutral">Unassigned</Badge>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          {canEdit && r.status === 'PENDING' && (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => handleStatusAction(r, 'CONFIRMED')}
              title="Confirm reservation"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </Button>
          )}
          {canEdit && ['PENDING', 'CONFIRMED'].includes(r.status) && (
            <>
              <Button
                size="xs"
                variant="success"
                onClick={() => handleStatusAction(r, 'SEATED')}
                title="Check-In & Seat Guests"
              >
                <UserCheck className="w-3.5 h-3.5" />
                Check-In
              </Button>
              <Button
                size="xs"
                variant="ghost"
                onClick={() => handleStatusAction(r, 'NO_SHOW')}
                title="Mark No-Show"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              </Button>
              <Button size="xs" variant="ghost" onClick={() => openEdit(r)} title="Edit">
                <Edit2 className="w-3.5 h-3.5" />
              </Button>
              <Button
                size="xs"
                variant="ghost"
                onClick={() => setCancelTarget(r)}
                title="Cancel reservation"
              >
                <XCircle className="w-3.5 h-3.5 text-rose-600" />
              </Button>
            </>
          )}
          {canEdit && r.status === 'SEATED' && (
            <Button
              size="xs"
              variant="secondary"
              onClick={() => handleStatusAction(r, 'COMPLETED')}
            >
              Complete
            </Button>
          )}
        </div>
      ),
    },
  ];

  const resStats = useMemo(() => {
    const pending = reservations.filter((r) => r.status === 'PENDING').length;
    const confirmed = reservations.filter((r) => r.status === 'CONFIRMED').length;
    const seated = reservations.filter((r) => r.status === 'SEATED').length;
    const totalGuests = reservations
      .filter((r) => ['PENDING', 'CONFIRMED', 'SEATED'].includes(r.status))
      .reduce((sum, r) => sum + Number(r.partySize || 0), 0);
    return { pending, confirmed, seated, totalGuests };
  }, [reservations]);

  return (
    <PageContainer>
      {/* Unified Reservations Command Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-[#25131c] to-[#5a0b28] text-white p-6 shadow-lg border border-white/10">
        <div
          className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-rose-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-wider text-emerald-300 mb-2">
              <Wifi className="w-3 h-3" /> Live Booking Desk
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Reservation Management
            </h1>
            <p className="text-sm text-rose-100/80 mt-1">
              Real-time website &amp; floor bookings with smart table conflict checks and one-tap guest check-in.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/tables">
              <Button
                size="sm"
                variant="secondary"
                className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20"
              >
                <Armchair className="w-3.5 h-3.5" /> Floor Plan
              </Button>
            </Link>
            {canCreate && (
              <Button
                size="sm"
                onClick={() => openCreate()}
                className="!bg-rose-600 hover:!bg-rose-500 !text-white shadow-md shadow-rose-950/40"
              >
                <Plus className="w-4 h-4" /> New Reservation
              </Button>
            )}
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-4 border-t border-white/10">
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
            <div className="flex items-center justify-between text-xs text-rose-100/75">
              <span>Pending Requests</span>
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-xl font-bold mt-1">{resStats.pending}</p>
          </div>
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
            <div className="flex items-center justify-between text-xs text-rose-100/75">
              <span>Confirmed</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-xl font-bold mt-1">{resStats.confirmed}</p>
          </div>
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
            <div className="flex items-center justify-between text-xs text-rose-100/75">
              <span>Seated Now</span>
              <UserCheck className="w-4 h-4 text-sky-300" />
            </div>
            <p className="text-xl font-bold mt-1">{resStats.seated}</p>
          </div>
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
            <div className="flex items-center justify-between text-xs text-rose-100/75">
              <span>Expected Guests</span>
              <Users className="w-4 h-4 text-rose-300" />
            </div>
            <p className="text-xl font-bold mt-1">{resStats.totalGuests}</p>
          </div>
        </div>
      </section>

      <Tabs
        activeTab={viewMode}
        onChange={setViewMode}
        tabs={[
          { id: 'list', label: 'Reservation List', icon: List, count: reservations.length },
          { id: 'calendar', label: 'Reservation Calendar', icon: CalendarIcon },
        ]}
      />

      {error && <ErrorBanner message={error} onRetry={loadReservations} />}

      {viewMode === 'calendar' ? (
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">{selectedMonth}</h2>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => shiftMonth(-1)}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setSelectedMonth(getCurrentMonthStr())}
              >
                Today
              </Button>
              <Button size="sm" variant="secondary" onClick={() => shiftMonth(1)}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold uppercase text-slate-400">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((cell, idx) =>
              cell === null ? (
                <div key={`empty-${idx}`} className="h-24 rounded-xl bg-slate-50/50" />
              ) : (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => {
                    setSelectedDate(cell.dateStr);
                    setViewMode('list');
                  }}
                  className={`h-24 p-2 rounded-xl border text-left flex flex-col justify-between transition hover:border-brand-400 ${
                    cell.dateStr === getTodayStr()
                      ? 'border-brand-500 bg-brand-50/30'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <span className="text-xs font-bold text-slate-800">{cell.day}</span>
                  <div className="space-y-1">
                    {cell.items.length > 0 && (
                      <Badge variant="brand">{cell.items.length} booking(s)</Badge>
                    )}
                  </div>
                </button>
              )
            )}
          </div>
        </Card>
      ) : (
        <>
          <Card className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Search guest name, phone, or table..."
              />
              <DatePicker
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="SEATED">Seated (Checked In)</option>
                <option value="COMPLETED">Completed</option>
                <option value="NO_SHOW">No-Show</option>
                <option value="CANCELLED">Cancelled</option>
              </Select>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <DataTable
              columns={columns}
              data={reservations}
              loading={loading}
              emptyTitle="No reservations found"
              emptyDescription="Create a new reservation or clear your date/status filters."
              emptyAction={canCreate ? <Button onClick={() => openCreate()}>New Reservation</Button> : null}
            />
          </Card>
        </>
      )}

      {/* Add / Edit Reservation Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Reservation' : 'New Table Reservation'}
        description="Automatically validates table capacity, occupied status, and overlapping bookings."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Customer Name"
              required
              value={form.customerName}
              onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              placeholder="e.g. Ruwan Wickramasinghe"
            />
            <Input
              label="Phone Number"
              required
              value={form.customerPhone}
              onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
              placeholder="+94 77 811 2233"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Email (Optional)"
              type="email"
              value={form.customerEmail}
              onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
              placeholder="guest@example.lk"
            />
            <Input
              label="Number of Guests"
              type="number"
              min="1"
              max="60"
              required
              value={form.partySize}
              onChange={(e) => setForm({ ...form, partySize: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <DatePicker
              label="Date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
            <Input
              label="Time (Asia/Colombo)"
              type="time"
              required
              value={form.time}
              onChange={(e) => setForm({ ...form, time: e.target.value })}
            />
            <Select
              label="Duration"
              value={form.durationMins}
              onChange={(e) => setForm({ ...form, durationMins: e.target.value })}
            >
              <option value="60">60 mins</option>
              <option value="90">90 mins</option>
              <option value="120">120 mins</option>
              <option value="180">180 mins</option>
            </Select>
          </div>

          <Select
            label={checkingTables ? 'Checking Table Availability...' : 'Assign Table'}
            value={form.tableId}
            onChange={(e) => setForm({ ...form, tableId: e.target.value })}
            hint="Occupied tables, undersized tables, and overlapping bookings are automatically flagged."
          >
            <option value="">Assign later (Unassigned)</option>
            {tableOptions.map((t) => (
              <option key={t.id} value={t.id} disabled={!t.available}>
                {t.tableNumber} — {t.sectionName} ({t.effectiveCapacity} seats){' '}
                {t.available ? '✓ Available' : `✗ ${t.unavailableReason}`}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Confirmation Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
            </Select>
            <Input
              label="Special Requests"
              value={form.specialRequests}
              onChange={(e) => setForm({ ...form, specialRequests: e.target.value })}
              placeholder="Birthday setup, high chair, window seat..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Reservation' : 'Confirm Reservation'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => handleStatusAction(cancelTarget, 'CANCELLED')}
        loading={saving}
        title="Cancel Reservation"
        confirmLabel="Cancel Booking"
        message={`Cancel reservation for ${cancelTarget?.customerName} (${cancelTarget?.partySize} guests)?`}
      />
    </PageContainer>
  );
}
