import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Edit2,
  Eye,
  KeyRound,
  Upload,
  UserCheck,
  UserX,
} from 'lucide-react';
import { staffApi, rolesApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { PermissionGate } from '../../components/guards/PermissionGate';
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
  Pagination,
  PageContainer,
  PageHeader,
  ErrorBanner,
} from '../../components/ui';
import { formatCurrency, formatDate } from '../../utils/formatters';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '');

const EMPTY_FORM = {
  username: '',
  fullName: '',
  email: '',
  password: '',
  roleId: '',
  departmentId: '',
  position: '',
  phone: '',
  address: '',
  hireDate: new Date().toISOString().slice(0, 10),
  salary: '0',
  employmentType: 'FULL_TIME',
  status: 'ACTIVE',
  emergencyContact: '',
  isActive: true,
};

function Avatar({ name, imageUrl, size = 'md' }) {
  const initials = (name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const sizes = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-9 h-9 text-xs',
    lg: 'w-16 h-16 text-lg',
  };

  if (imageUrl) {
    const src = imageUrl.startsWith('http') || imageUrl.startsWith('data:')
      ? imageUrl
      : `${API_ORIGIN}${imageUrl}`;
    return (
      <img
        src={src}
        alt={name}
        className={`${sizes[size]} rounded-full object-cover border border-slate-200 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizes[size]} rounded-full bg-brand-100 text-brand-700 font-semibold flex items-center justify-center shrink-0`}
    >
      {initials}
    </div>
  );
}

export function StaffPage() {
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canViewSalary = hasPermission('staff.salary');

  const [staff, setStaff] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 12, totalPages: 1 });
  const [roles, setRoles] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [pendingAvatarDataUrl, setPendingAvatarDataUrl] = useState(null);
  const [saving, setSaving] = useState(false);

  const [detailTarget, setDetailTarget] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [confirmTarget, setConfirmTarget] = useState(null);

  const loadReferenceData = useCallback(async () => {
    const [rolesRes, deptsRes] = await Promise.allSettled([
      rolesApi.list(),
      staffApi.departments(),
    ]);
    if (rolesRes.status === 'fulfilled') setRoles(rolesRes.value.data || []);
    if (deptsRes.status === 'fulfilled') setDepartments(deptsRes.value.data || []);
  }, []);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await staffApi.list({
        search: search.trim() || undefined,
        departmentId: departmentFilter || undefined,
        roleId: roleFilter || undefined,
        status: statusFilter || undefined,
        page,
        limit: 12,
      });
      setStaff(res.data || []);
      setMeta(res.meta || { total: 0, page: 1, limit: 12, totalPages: 1 });
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load employees'));
    } finally {
      setLoading(false);
    }
  }, [search, departmentFilter, roleFilter, statusFilter, page]);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    const timer = setTimeout(loadStaff, 220);
    return () => clearTimeout(timer);
  }, [loadStaff]);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      roleId: roles[0]?.id ? String(roles[0].id) : '',
      departmentId: departments[0]?.id ? String(departments[0].id) : '',
    });
    setAvatarPreview(null);
    setPendingAvatarDataUrl(null);
    setFormOpen(true);
  };

  const openEdit = (member) => {
    setEditing(member);
    setForm({
      username: member.username || '',
      fullName: member.profile?.fullName || '',
      email: member.email,
      password: '',
      roleId: member.role?.id ? String(member.role.id) : '',
      departmentId: member.profile?.department?.id ? String(member.profile.department.id) : '',
      position: member.profile?.position || '',
      phone: member.profile?.phone || '',
      address: member.profile?.address || '',
      hireDate: member.profile?.hireDate
        ? new Date(member.profile.hireDate).toISOString().slice(0, 10)
        : '',
      salary: member.profile?.salary !== undefined ? String(member.profile.salary) : '0',
      employmentType: member.profile?.employmentType || 'FULL_TIME',
      status: member.profile?.status || 'ACTIVE',
      emergencyContact: member.profile?.emergencyContact || '',
      isActive: member.isActive,
    });
    setAvatarPreview(member.profile?.profileImageUrl || null);
    setPendingAvatarDataUrl(null);
    setFormOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast.error('Please select a PNG, JPG, or WEBP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be 2MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAvatarPreview(reader.result);
      setPendingAvatarDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      let targetId = editing?.id;
      if (editing) {
        const payload = {
          username: form.username.trim() || null,
          fullName: form.fullName.trim(),
          roleId: Number(form.roleId),
          departmentId: form.departmentId ? Number(form.departmentId) : null,
          position: form.position.trim() || null,
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
          hireDate: form.hireDate || null,
          employmentType: form.employmentType,
          status: form.status,
          emergencyContact: form.emergencyContact.trim() || null,
          isActive: form.isActive,
          ...(canViewSalary ? { salary: Number(form.salary) || 0 } : {}),
        };
        await staffApi.update(editing.id, payload);
        toast.success('Employee updated successfully');
      } else {
        const res = await staffApi.create({
          username: form.username.trim() || null,
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          roleId: Number(form.roleId),
          departmentId: form.departmentId ? Number(form.departmentId) : null,
          position: form.position.trim() || null,
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
          hireDate: form.hireDate || null,
          employmentType: form.employmentType,
          emergencyContact: form.emergencyContact.trim() || null,
          ...(canViewSalary ? { salary: Number(form.salary) || 0 } : {}),
        });
        targetId = res.data?.id;
        toast.success('Employee created successfully');
      }

      if (pendingAvatarDataUrl && targetId) {
        await staffApi.uploadAvatar(targetId, pendingAvatarDataUrl);
      }

      setFormOpen(false);
      loadStaff();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmActivation = async () => {
    if (!confirmTarget) return;
    setSaving(true);
    try {
      const nextState = !confirmTarget.isActive;
      await staffApi.toggleActivation(confirmTarget.id, nextState);
      toast.success(`Employee account ${nextState ? 'activated' : 'deactivated'}`);
      setConfirmTarget(null);
      loadStaff();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAdminPasswordReset = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSaving(true);
    try {
      await staffApi.resetPassword(resetTarget.id, resetPasswordVal);
      toast.success(`Password reset for ${resetTarget.profile?.fullName || resetTarget.email}`);
      setResetTarget(null);
      setResetPasswordVal('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'employee',
      label: 'Employee',
      render: (m) => (
        <div className="flex items-center gap-3">
          <Avatar name={m.profile?.fullName || m.email} imageUrl={m.profile?.profileImageUrl} />
          <div className="min-w-0">
            <p className="font-semibold text-slate-900 truncate">{m.profile?.fullName || 'Unnamed'}</p>
            <p className="text-xs text-slate-500 truncate">
              {m.profile?.employeeCode} • {m.email}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Department & Position',
      render: (m) => (
        <div>
          <p className="text-xs font-medium text-slate-800">{m.profile?.department?.name || 'Unassigned'}</p>
          <p className="text-[11px] text-slate-500">{m.profile?.position || '—'}</p>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'System Role',
      render: (m) => <Badge variant="brand">{m.role?.name || 'Unassigned'}</Badge>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (m) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <StatusBadge status={m.profile?.status || 'ACTIVE'} />
          {!m.isActive && <Badge variant="danger">Login Disabled</Badge>}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (m) => (
        <div className="inline-flex items-center gap-1">
          <Button size="xs" variant="ghost" onClick={() => setDetailTarget(m)} title="View details">
            <Eye className="w-3.5 h-3.5" />
          </Button>
          <PermissionGate permission="staff.edit">
            <Button size="xs" variant="ghost" onClick={() => openEdit(m)} title="Edit employee">
              <Edit2 className="w-3.5 h-3.5" />
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                setResetTarget(m);
                setResetPasswordVal('');
              }}
              title="Reset password"
            >
              <KeyRound className="w-3.5 h-3.5" />
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => setConfirmTarget(m)}
              title={m.isActive ? 'Deactivate account' : 'Activate account'}
            >
              {m.isActive ? (
                <UserX className="w-3.5 h-3.5 text-rose-600" />
              ) : (
                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
              )}
            </Button>
          </PermissionGate>
        </div>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Staff Management"
        subtitle="Manage restaurant employees, departments, roles, logins, and account status."
        actions={
          <PermissionGate permission="staff.create">
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Add Employee
            </Button>
          </PermissionGate>
        }
      />

      {/* Search & Multi-Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <SearchBar
            value={search}
            onChange={handleFilterChange(setSearch)}
            placeholder="Search name, ID, email, position..."
          />
          <Select
            value={departmentFilter}
            onChange={(e) => handleFilterChange(setDepartmentFilter)(e.target.value)}
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
          <Select
            value={roleFilter}
            onChange={(e) => handleFilterChange(setRoleFilter)(e.target.value)}
          >
            <option value="">All System Roles</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => handleFilterChange(setStatusFilter)(e.target.value)}
          >
            <option value="">All Employment Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="TERMINATED">Terminated</option>
          </Select>
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadStaff} />}

      {/* Staff Data Table + Pagination */}
      <Card className="overflow-hidden">
        <DataTable
          columns={columns}
          data={staff}
          loading={loading}
          emptyTitle="No employees found"
          emptyDescription="Try clearing your filters or add a new employee."
          emptyAction={
            <PermissionGate permission="staff.create">
              <Button onClick={openCreate}>Add Employee</Button>
            </PermissionGate>
          }
        />
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={meta.limit}
          onPageChange={setPage}
        />
      </Card>

      {/* View Employee Details Modal */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title="Employee Profile"
        description={detailTarget?.profile?.employeeCode}
        maxWidth="max-w-xl"
      >
        {detailTarget && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
              <Avatar
                size="lg"
                name={detailTarget.profile?.fullName || detailTarget.email}
                imageUrl={detailTarget.profile?.profileImageUrl}
              />
              <div>
                <h4 className="text-lg font-bold text-slate-900">
                  {detailTarget.profile?.fullName}
                </h4>
                <p className="text-xs text-slate-500">
                  {detailTarget.profile?.position || 'Staff'} • {detailTarget.profile?.department?.name || 'No Department'}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant="brand">{detailTarget.role?.name}</Badge>
                  <StatusBadge status={detailTarget.profile?.status || 'ACTIVE'} />
                  {!detailTarget.isActive && <Badge variant="danger">Account Deactivated</Badge>}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-400">Employee ID</p>
                <p className="font-semibold text-slate-800 mt-0.5">{detailTarget.profile?.employeeCode}</p>
              </div>
              <div>
                <p className="text-slate-400">Username / Email</p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {detailTarget.username ? `@${detailTarget.username} • ` : ''}
                  {detailTarget.email}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Phone</p>
                <p className="font-semibold text-slate-800 mt-0.5">{detailTarget.profile?.phone || '—'}</p>
              </div>
              <div>
                <p className="text-slate-400">Joining Date</p>
                <p className="font-semibold text-slate-800 mt-0.5">{formatDate(detailTarget.profile?.hireDate)}</p>
              </div>
              <div>
                <p className="text-slate-400">Address</p>
                <p className="font-semibold text-slate-800 mt-0.5">{detailTarget.profile?.address || '—'}</p>
              </div>
              <div>
                <p className="text-slate-400">Emergency Contact</p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {detailTarget.profile?.emergencyContact || '—'}
                </p>
              </div>
              {canViewSalary && detailTarget.profile?.salary !== undefined && (
                <div className="sm:col-span-2 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <p className="text-emerald-700 font-medium">Monthly Salary (Authorized View)</p>
                  <p className="text-base font-bold text-emerald-900 mt-0.5">
                    {formatCurrency(detailTarget.profile.salary, 'Rs.')}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Employee Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Employee' : 'Add New Employee'}
        description={
          editing
            ? `Updating ${editing.profile?.employeeCode} (${editing.email})`
            : 'Creates an employee record and login credentials in MySQL.'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveEmployee} className="space-y-4">
          {/* Profile Image Upload */}
          <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <Avatar size="lg" name={form.fullName || 'New Employee'} imageUrl={avatarPreview} />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-800">Profile Image</p>
              <p className="text-[11px] text-slate-500">PNG, JPG, or WEBP up to 2MB.</p>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Photo</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="e.g. Kasun Perera"
            />
            <Input
              label="Username (Optional)"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="e.g. kasun.p"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Email Address"
              type="email"
              required
              disabled={Boolean(editing)}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="kasun@ceylonspice.lk"
            />
            {!editing && (
              <Input
                label="Initial Login Password"
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min 8 chars, A-z & 0-9"
              />
            )}
            {editing && (
              <Select
                label="Employment Status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="ACTIVE">Active</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="TERMINATED">Terminated</option>
              </Select>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Department"
              value={form.departmentId}
              onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
            >
              <option value="">Select department...</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
            <Input
              label="Job Position"
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
              placeholder="e.g. Senior Waiter"
            />
            <Select
              label="System Role"
              required
              value={form.roleId}
              onChange={(e) => setForm({ ...form, roleId: e.target.value })}
            >
              <option value="">Select role...</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+94 77 123 4567"
            />
            <DatePicker
              label="Joining Date"
              value={form.hireDate}
              onChange={(e) => setForm({ ...form, hireDate: e.target.value })}
            />
            <Select
              label="Employment Type"
              value={form.employmentType}
              onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
            >
              <option value="FULL_TIME">Full Time</option>
              <option value="PART_TIME">Part Time</option>
              <option value="CONTRACT">Contract</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Colombo, Sri Lanka"
            />
            <Input
              label="Emergency Contact"
              value={form.emergencyContact}
              onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
              placeholder="Name & phone"
            />
          </div>

          {canViewSalary && (
            <Input
              label="Monthly Salary (LKR)"
              type="number"
              min="0"
              step="0.01"
              value={form.salary}
              onChange={(e) => setForm({ ...form, salary: e.target.value })}
              hint="Visible and editable only to roles with staff.salary permission."
            />
          )}

          <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Changes' : 'Create Employee'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Admin Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Reset Employee Password"
        description={`Set a new login password for ${resetTarget?.profile?.fullName || resetTarget?.email}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAdminPasswordReset} className="space-y-4">
          <Input
            label="New Password"
            type="password"
            required
            value={resetPasswordVal}
            onChange={(e) => setResetPasswordVal(e.target.value)}
            placeholder="Min 8 chars, uppercase, lowercase & number"
          />
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Reset Password
            </Button>
          </div>
        </form>
      </Modal>

      {/* Activate / Deactivate Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmActivation}
        loading={saving}
        variant={confirmTarget?.isActive ? 'danger' : 'success'}
        title={confirmTarget?.isActive ? 'Deactivate Employee Account' : 'Activate Employee Account'}
        confirmLabel={confirmTarget?.isActive ? 'Deactivate' : 'Activate'}
        message={
          confirmTarget?.isActive
            ? `Deactivating ${confirmTarget?.profile?.fullName || confirmTarget?.email} will immediately revoke active login sessions and prevent system access.`
            : `Re-activating ${confirmTarget?.profile?.fullName || confirmTarget?.email} will allow them to sign in again.`
        }
      />
    </PageContainer>
  );
}
