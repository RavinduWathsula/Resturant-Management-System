import { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  LogIn,
  LogOut,
  Calendar,
  FileCheck,
  Plus,
  CheckCircle2,
  XCircle,
  RefreshCw,
} from 'lucide-react';
import { attendanceApi, staffApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  Badge,
  StatusBadge,
  Card,
  StatCard,
  Input,
  Select,
  DatePicker,
  Modal,
  DataTable,
  Tabs,
  PageContainer,
  PageHeader,
  ErrorBanner,
} from '../../components/ui';
import { formatDate, formatDateTime } from '../../utils/formatters';

function getTodayColomboStr() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date());
}

export function AttendancePage() {
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canManageShifts = hasPermission('attendance.manage');
  const canApproveLeave = hasPermission('leave.approve');
  const canViewAll = hasPermission('attendance.view');

  const [tab, setTab] = useState('attendance');
  const [myStatus, setMyStatus] = useState(null);
  const [attData, setAttData] = useState({ summary: {}, items: [] });
  const [corrections, setCorrections] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [shiftChanges, setShiftChanges] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [filterMonth, setFilterMonth] = useState(getTodayColomboStr().slice(0, 7));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Modals
  const [shiftModal, setShiftModal] = useState(false);
  const [shiftForm, setShiftForm] = useState({ name: '', shiftType: 'MORNING', startTime: '08:00', endTime: '16:00' });

  const [assignModal, setAssignModal] = useState(false);
  const [assignForm, setAssignForm] = useState({ employeeId: '', shiftId: '', shiftDate: getTodayColomboStr(), notes: '' });

  const [shiftChangeModal, setShiftChangeModal] = useState(false);
  const [shiftChangeForm, setShiftChangeForm] = useState({ requestedShiftId: '', requestedDate: getTodayColomboStr(), reason: '' });

  const [corrTarget, setCorrTarget] = useState(null);
  const [corrForm, setCorrForm] = useState({ requestedClockIn: '', requestedClockOut: '', reason: '' });

  const [leaveModal, setLeaveModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'ANNUAL',
    startDate: getTodayColomboStr(),
    endDate: getTodayColomboStr(),
    reason: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [meRes, attRes, corrRes, shRes, schRes, scRes, lvRes, empRes] = await Promise.allSettled([
        attendanceApi.me(),
        attendanceApi.list({ month: filterMonth }),
        attendanceApi.listCorrections(),
        attendanceApi.listShifts(),
        attendanceApi.listSchedule({}),
        attendanceApi.listShiftChanges(),
        attendanceApi.listLeaves(),
        canViewAll ? staffApi.list({ limit: 100 }) : Promise.resolve({ data: [] }),
      ]);

      if (meRes.status === 'fulfilled') setMyStatus(meRes.value.data);
      if (attRes.status === 'fulfilled') setAttData(attRes.value.data || { summary: {}, items: [] });
      if (corrRes.status === 'fulfilled') setCorrections(corrRes.value.data || []);
      if (shRes.status === 'fulfilled') setShifts(shRes.value.data || []);
      if (schRes.status === 'fulfilled') setSchedule(schRes.value.data || []);
      if (scRes.status === 'fulfilled') setShiftChanges(scRes.value.data || []);
      if (lvRes.status === 'fulfilled') setLeaves(lvRes.value.data || []);
      if (empRes.status === 'fulfilled') setEmployees(empRes.value.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load attendance data'));
    } finally {
      setLoading(false);
    }
  }, [filterMonth, canViewAll]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleClockIn = async () => {
    setSaving(true);
    try {
      await attendanceApi.clockIn();
      toast.success('Checked in (Asia/Colombo)');
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleClockOut = async () => {
    setSaving(true);
    try {
      await attendanceApi.clockOut();
      toast.success('Checked out (Asia/Colombo)');
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateShift = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await attendanceApi.createShift(shiftForm);
      toast.success('Shift template created');
      setShiftModal(false);
      setShiftForm({ name: '', shiftType: 'MORNING', startTime: '08:00', endTime: '16:00' });
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAssignShift = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await attendanceApi.assignShift({
        employeeId: Number(assignForm.employeeId),
        shiftId: Number(assignForm.shiftId),
        shiftDate: assignForm.shiftDate,
        notes: assignForm.notes.trim() || null,
      });
      toast.success('Shift assigned to employee');
      setAssignModal(false);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRequestShiftChange = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await attendanceApi.requestShiftChange({
        requestedShiftId: Number(shiftChangeForm.requestedShiftId),
        requestedDate: shiftChangeForm.requestedDate,
        reason: shiftChangeForm.reason.trim(),
      });
      toast.success('Shift change request submitted');
      setShiftChangeModal(false);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRequestCorrection = async (e) => {
    e.preventDefault();
    if (!corrTarget) return;
    setSaving(true);
    try {
      await attendanceApi.requestCorrection({
        attendanceId: corrTarget.id,
        requestedClockIn: corrForm.requestedClockIn ? new Date(`${corrForm.requestedClockIn}:00+05:30`).toISOString() : null,
        requestedClockOut: corrForm.requestedClockOut ? new Date(`${corrForm.requestedClockOut}:00+05:30`).toISOString() : null,
        reason: corrForm.reason.trim(),
      });
      toast.success('Attendance correction submitted for HR approval');
      setCorrTarget(null);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await attendanceApi.applyLeave(leaveForm);
      toast.success('Leave application submitted');
      setLeaveModal(false);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async (fn, id, decision, label) => {
    setSaving(true);
    try {
      await fn(id, decision);
      toast.success(`${label} ${decision === 'APPROVE' ? 'approved' : 'rejected'}`);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const isClockedIn = Boolean(myStatus?.todayAttendance && !myStatus?.todayAttendance?.clockOut);
  const balances = myStatus?.leaveBalances || {};

  const attColumns = [
    {
      key: 'employee',
      label: 'Employee',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.employeeName}</p>
          <p className="text-[11px] text-slate-500">{r.employeeCode} • {r.shiftName}</p>
        </div>
      ),
    },
    { key: 'date', label: 'Date', render: (r) => formatDate(r.attendanceDate) },
    { key: 'clockIn', label: 'Check-In', render: (r) => <span className="text-xs">{formatDateTime(r.clockIn)}</span> },
    { key: 'clockOut', label: 'Check-Out', render: (r) => <span className="text-xs">{r.clockOut ? formatDateTime(r.clockOut) : 'Active'}</span> },
    {
      key: 'metrics',
      label: 'Late / Early / OT',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.lateMinutes > 0 && <Badge variant="warning">Late {r.lateMinutes}m</Badge>}
          {r.earlyDepartureMinutes > 0 && <Badge variant="danger">Early {r.earlyDepartureMinutes}m</Badge>}
          {r.overtimeMinutes > 0 && <Badge variant="info">OT +{r.overtimeMinutes}m</Badge>}
          {r.lateMinutes === 0 && r.earlyDepartureMinutes === 0 && r.overtimeMinutes === 0 && (
            <span className="text-xs text-slate-400">On Time</span>
          )}
        </div>
      ),
    },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      label: 'Correction',
      align: 'right',
      render: (r) => (
        <Button
          size="xs"
          variant="ghost"
          onClick={() => {
            setCorrTarget(r);
            setCorrForm({ requestedClockIn: '', requestedClockOut: '', reason: '' });
          }}
        >
          Request Fix
        </Button>
      ),
    },
  ];

  const scheduleColumns = [
    { key: 'shiftDate', label: 'Date', render: (s) => <span className="font-semibold">{formatDate(s.shiftDate)}</span> },
    { key: 'employeeName', label: 'Employee', render: (s) => `${s.employeeName} (${s.employeeCode})` },
    { key: 'shift', label: 'Shift', render: (s) => <Badge variant="brand">{s.shiftName} ({s.startTime}–{s.endTime})</Badge> },
    { key: 'shiftType', label: 'Type', render: (s) => <Badge variant="neutral">{s.shiftType}</Badge> },
    { key: 'status', label: 'Status', render: (s) => <StatusBadge status={s.status} /> },
  ];

  const leaveColumns = [
    { key: 'employeeName', label: 'Employee', render: (l) => <span className="font-semibold">{l.employeeName}</span> },
    { key: 'leaveType', label: 'Type', render: (l) => <Badge variant="info">{l.leaveType}</Badge> },
    { key: 'dates', label: 'Dates', render: (l) => `${formatDate(l.startDate)} → ${formatDate(l.endDate)} (${l.days}d)` },
    { key: 'reason', label: 'Reason' },
    { key: 'status', label: 'Status', render: (l) => <StatusBadge status={l.status} /> },
    {
      key: 'actions',
      label: 'Approval',
      align: 'right',
      render: (l) =>
        l.status === 'PENDING' && canApproveLeave ? (
          <div className="inline-flex gap-1">
            <Button size="xs" variant="success" loading={saving} onClick={() => handleReview(attendanceApi.reviewLeave, l.id, 'APPROVE', 'Leave')}>
              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
            </Button>
            <Button size="xs" variant="danger" loading={saving} onClick={() => handleReview(attendanceApi.reviewLeave, l.id, 'REJECT', 'Leave')}>
              <XCircle className="w-3.5 h-3.5" /> Reject
            </Button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">{l.reviewedBy || '—'}</span>
        ),
    },
  ];

  return (
    <PageContainer>
      {/* Unified Staff Shift & Attendance Command Terminal */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-[#25131c] to-[#5a0b28] text-white p-6 shadow-lg border border-white/10">
        <div
          className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-rose-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-start gap-4">
            <div
              className={`w-13 h-13 rounded-2xl flex items-center justify-center shrink-0 border ${
                isClockedIn
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : 'bg-white/10 border-white/15 text-rose-200'
              }`}
            >
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider border ${
                    isClockedIn
                      ? 'bg-emerald-500/20 border-emerald-400/35 text-emerald-200'
                      : 'bg-white/10 border-white/15 text-rose-100'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isClockedIn ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
                    }`}
                  />
                  {isClockedIn ? 'On Duty • Clocked In' : 'Off Duty'}
                </span>
                <span className="text-xs text-rose-100/75">
                  {myStatus?.todayColombo || getTodayColomboStr()} • Asia/Colombo
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Attendance, Shifts &amp; Leave
              </h1>
              <p className="text-sm text-rose-100/80 mt-1">
                {myStatus?.assignedShift
                  ? `Today's Shift: ${myStatus.assignedShift.shiftName} (${myStatus.assignedShift.startTime} – ${myStatus.assignedShift.endTime})`
                  : 'No shift assigned for today — you can still clock in or submit a shift/leave request.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={loadAll}
              loading={loading}
              className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
            {isClockedIn ? (
              <Button variant="danger" onClick={handleClockOut} loading={saving}>
                <LogOut className="w-4 h-4" /> Check Out Now
              </Button>
            ) : (
              <Button
                variant="success"
                onClick={handleClockIn}
                loading={saving}
                className="shadow-md shadow-emerald-950/30"
              >
                <LogIn className="w-4 h-4" /> Check In Now
              </Button>
            )}
          </div>
        </div>

        {/* Monthly Summary KPIs Integrated Inside Terminal */}
        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-4 border-t border-white/10">
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
            <p className="text-xs text-rose-100/75">Records (Month)</p>
            <p className="text-xl font-bold mt-1">{attData.summary?.totalRecords ?? 0}</p>
          </div>
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
            <p className="text-xs text-rose-100/75">Late Arrivals</p>
            <p className="text-xl font-bold mt-1 text-amber-300">{attData.summary?.lateCount ?? 0}</p>
          </div>
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
            <p className="text-xs text-rose-100/75">Early Departures</p>
            <p className="text-xl font-bold mt-1 text-rose-300">
              {attData.summary?.earlyDepartureCount ?? 0}
            </p>
          </div>
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
            <p className="text-xs text-rose-100/75">Total Overtime</p>
            <p className="text-xl font-bold mt-1 text-emerald-300">
              {Math.floor((attData.summary?.totalOvertimeMinutes || 0) / 60)}h{' '}
              {(attData.summary?.totalOvertimeMinutes || 0) % 60}m
            </p>
          </div>
        </div>
      </section>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'attendance', label: 'Attendance & Corrections', icon: Clock, count: attData.items?.length || 0 },
          { id: 'shifts', label: 'Shifts & Schedules', icon: Calendar, count: schedule.length },
          { id: 'leaves', label: 'Leave Management', icon: FileCheck, count: leaves.filter((l) => l.status === 'PENDING').length },
        ]}
      />

      {error && <ErrorBanner message={error} onRetry={loadAll} />}

      {/* TAB 1: Attendance & Corrections */}
      {tab === 'attendance' && (
        <div className="space-y-5">
          <Card className="p-4 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-700">Filter Attendance Month:</span>
            <input
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </Card>

          <Card className="overflow-hidden">
            <DataTable columns={attColumns} data={attData.items || []} loading={loading} emptyTitle="No attendance records for this month" />
          </Card>

          {corrections.length > 0 && (
            <Card className="overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-100 text-sm font-semibold text-slate-900">
                Attendance Correction Requests
              </div>
              <div className="divide-y divide-slate-100">
                {corrections.map((c) => (
                  <div key={c.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {c.employeeName} — {formatDate(c.attendanceDate)}
                      </p>
                      <p className="text-slate-500">{c.reason}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={c.status} />
                      {c.status === 'PENDING' && canManageShifts && (
                        <>
                          <Button size="xs" variant="success" onClick={() => handleReview(attendanceApi.reviewCorrection, c.id, 'APPROVE', 'Correction')}>Approve</Button>
                          <Button size="xs" variant="danger" onClick={() => handleReview(attendanceApi.reviewCorrection, c.id, 'REJECT', 'Correction')}>Reject</Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 2: Shifts, Schedules & Shift Change Requests */}
      {tab === 'shifts' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {shifts.map((s) => (
                <Badge key={s.id} variant="brand">
                  {s.name} ({s.startTime}–{s.endTime})
                </Badge>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setShiftChangeForm({
                    requestedShiftId: shifts[0]?.id ? String(shifts[0].id) : '',
                    requestedDate: getTodayColomboStr(),
                    reason: '',
                  });
                  setShiftChangeModal(true);
                }}
              >
                Request Shift Change
              </Button>
              {canManageShifts && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => setShiftModal(true)}>
                    <Plus className="w-3.5 h-3.5" /> Create Shift
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setAssignForm({
                        employeeId: employees[0]?.profile?.id ? String(employees[0].profile.id) : '',
                        shiftId: shifts[0]?.id ? String(shifts[0].id) : '',
                        shiftDate: getTodayColomboStr(),
                        notes: '',
                      });
                      setAssignModal(true);
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Assign Employee
                  </Button>
                </>
              )}
            </div>
          </div>

          <Card className="overflow-hidden">
            <DataTable columns={scheduleColumns} data={schedule} loading={loading} emptyTitle="No shifts scheduled yet" />
          </Card>

          {shiftChanges.length > 0 && (
            <Card className="overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-100 text-sm font-semibold text-slate-900">
                Shift Change Requests
              </div>
              <div className="divide-y divide-slate-100">
                {shiftChanges.map((sc) => (
                  <div key={sc.id} className="px-5 py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {sc.employeeName} → {sc.requestedShiftName} on {formatDate(sc.requestedDate)}
                      </p>
                      <p className="text-slate-500">{sc.reason}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={sc.status} />
                      {sc.status === 'PENDING' && canManageShifts && (
                        <>
                          <Button size="xs" variant="success" onClick={() => handleReview(attendanceApi.reviewShiftChange, sc.id, 'APPROVE', 'Shift change')}>Approve</Button>
                          <Button size="xs" variant="danger" onClick={() => handleReview(attendanceApi.reviewShiftChange, sc.id, 'REJECT', 'Shift change')}>Reject</Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 3: Leave Management */}
      {tab === 'leaves' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="grid grid-cols-3 gap-3 flex-1 max-w-lg">
              {['ANNUAL', 'SICK', 'CASUAL'].map((t) => (
                <Card key={t} className="p-3 text-center">
                  <p className="text-[10px] font-bold uppercase text-slate-400">{t} Leave</p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">
                    {balances[t]?.remaining ?? '—'} <span className="text-xs font-normal text-slate-400">/ {balances[t]?.entitlement ?? '—'}d</span>
                  </p>
                </Card>
              ))}
            </div>
            <Button onClick={() => setLeaveModal(true)}>
              <Plus className="w-4 h-4" /> Apply for Leave
            </Button>
          </div>

          <Card className="overflow-hidden">
            <DataTable columns={leaveColumns} data={leaves} loading={loading} emptyTitle="No leave requests yet" />
          </Card>
        </div>
      )}

      {/* Create Shift Modal */}
      <Modal open={shiftModal} onClose={() => setShiftModal(false)} title="Create Shift Template">
        <form onSubmit={handleCreateShift} className="space-y-4">
          <Input label="Shift Name" required value={shiftForm.name} onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })} placeholder="e.g. Night Shift" />
          <Select label="Shift Type" value={shiftForm.shiftType} onChange={(e) => setShiftForm({ ...shiftForm, shiftType: e.target.value })}>
            <option value="MORNING">Morning Shift</option>
            <option value="EVENING">Evening Shift</option>
            <option value="NIGHT">Night Shift</option>
            <option value="CUSTOM">Custom</option>
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Start Time" type="time" required value={shiftForm.startTime} onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })} />
            <Input label="End Time" type="time" required value={shiftForm.endTime} onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShiftModal(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Create Shift</Button>
          </div>
        </form>
      </Modal>

      {/* Assign Shift Modal */}
      <Modal open={assignModal} onClose={() => setAssignModal(false)} title="Assign Employee to Shift">
        <form onSubmit={handleAssignShift} className="space-y-4">
          <Select label="Employee" required value={assignForm.employeeId} onChange={(e) => setAssignForm({ ...assignForm, employeeId: e.target.value })}>
            <option value="">Select employee...</option>
            {employees.filter((e) => e.profile?.id).map((e) => (
              <option key={e.profile.id} value={e.profile.id}>
                {e.profile.fullName} ({e.profile.employeeCode})
              </option>
            ))}
          </Select>
          <Select label="Shift" required value={assignForm.shiftId} onChange={(e) => setAssignForm({ ...assignForm, shiftId: e.target.value })}>
            <option value="">Select shift...</option>
            {shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.startTime}–{s.endTime})</option>)}
          </Select>
          <DatePicker label="Date" required value={assignForm.shiftDate} onChange={(e) => setAssignForm({ ...assignForm, shiftDate: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAssignModal(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Assign Shift</Button>
          </div>
        </form>
      </Modal>

      {/* Request Shift Change Modal */}
      <Modal open={shiftChangeModal} onClose={() => setShiftChangeModal(false)} title="Request Shift Change">
        <form onSubmit={handleRequestShiftChange} className="space-y-4">
          <Select label="Requested Shift" required value={shiftChangeForm.requestedShiftId} onChange={(e) => setShiftChangeForm({ ...shiftChangeForm, requestedShiftId: e.target.value })}>
            {shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.startTime}–{s.endTime})</option>)}
          </Select>
          <DatePicker label="Date" required value={shiftChangeForm.requestedDate} onChange={(e) => setShiftChangeForm({ ...shiftChangeForm, requestedDate: e.target.value })} />
          <Input label="Reason" required value={shiftChangeForm.reason} onChange={(e) => setShiftChangeForm({ ...shiftChangeForm, reason: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShiftChangeModal(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Submit Request</Button>
          </div>
        </form>
      </Modal>

      {/* Request Attendance Correction Modal */}
      <Modal open={Boolean(corrTarget)} onClose={() => setCorrTarget(null)} title="Request Attendance Correction">
        <form onSubmit={handleRequestCorrection} className="space-y-4">
          <Input label="Corrected Check-In (YYYY-MM-DDTHH:mm)" type="datetime-local" value={corrForm.requestedClockIn} onChange={(e) => setCorrForm({ ...corrForm, requestedClockIn: e.target.value })} />
          <Input label="Corrected Check-Out (YYYY-MM-DDTHH:mm)" type="datetime-local" value={corrForm.requestedClockOut} onChange={(e) => setCorrForm({ ...corrForm, requestedClockOut: e.target.value })} />
          <Input label="Reason" required value={corrForm.reason} onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })} placeholder="Forgot to tap check-out at end of shift" />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCorrTarget(null)}>Cancel</Button>
            <Button type="submit" loading={saving}>Submit for Approval</Button>
          </div>
        </form>
      </Modal>

      {/* Apply for Leave Modal */}
      <Modal open={leaveModal} onClose={() => setLeaveModal(false)} title="Apply for Leave">
        <form onSubmit={handleApplyLeave} className="space-y-4">
          <Select label="Leave Type" value={leaveForm.leaveType} onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}>
            <option value="ANNUAL">Annual Leave</option>
            <option value="SICK">Sick Leave</option>
            <option value="CASUAL">Casual Leave</option>
            <option value="EMERGENCY">Emergency Leave</option>
            <option value="UNPAID">Unpaid Leave</option>
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <DatePicker label="Start Date" required value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} />
            <DatePicker label="End Date" required value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} />
          </div>
          <Input label="Reason" required value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setLeaveModal(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Submit Leave</Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
