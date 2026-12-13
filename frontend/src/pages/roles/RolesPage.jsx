import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, ShieldCheck, Trash2, Save } from 'lucide-react';
import { rolesApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { PermissionGate } from '../../components/guards/PermissionGate';
import {
  Button,
  Badge,
  Card,
  Input,
  Modal,
  LoadingSkeleton,
  ErrorBanner,
} from '../../components/ui';

export function RolesPage() {
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('roles.manage');

  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [selectedPermIds, setSelectedPermIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rolesRes, permsRes] = await Promise.all([rolesApi.list(), rolesApi.permissions()]);
      const roleList = rolesRes.data || [];
      setRoles(roleList);
      setPermissions(permsRes.data || []);
      if (roleList.length > 0) {
        const target = roleList.find((r) => r.id === selectedRoleId) || roleList[0];
        setSelectedRoleId(target.id);
        setSelectedPermIds(new Set(target.permissions.map((p) => p.id)));
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load roles and permissions'));
    } finally {
      setLoading(false);
    }
  }, [selectedRoleId]);

  useEffect(() => {
    loadData();
  }, []);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  const groupedPermissions = useMemo(() => {
    const groups = {};
    for (const perm of permissions) {
      if (!groups[perm.module]) groups[perm.module] = [];
      groups[perm.module].push(perm);
    }
    return Object.entries(groups);
  }, [permissions]);

  const handleSelectRole = (role) => {
    setSelectedRoleId(role.id);
    setSelectedPermIds(new Set(role.permissions.map((p) => p.id)));
  };

  const isProtectedAdminRole = (role) => ['Super Admin', 'Owner'].includes(role?.name);

  const togglePermission = (id) => {
    if (!canManage || isProtectedAdminRole(selectedRole)) return;
    setSelectedPermIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSavePermissions = async () => {
    if (!selectedRole) return;
    setSaving(true);
    try {
      await rolesApi.update(selectedRole.id, {
        permissionIds: Array.from(selectedPermIds),
      });
      toast.success(`Permissions updated for "${selectedRole.name}"`);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRole = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await rolesApi.create({
        name: newRoleName.trim(),
        description: newRoleDesc.trim() || null,
        permissionIds: [],
      });
      toast.success(`Role "${res.data.name}" created`);
      setCreateOpen(false);
      setNewRoleName('');
      setNewRoleDesc('');
      setSelectedRoleId(res.data.id);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRole = async (role) => {
    if (!window.confirm(`Delete custom role "${role.name}"?`)) return;
    try {
      await rolesApi.remove(role.id);
      toast.success(`Role "${role.name}" deleted`);
      setSelectedRoleId(null);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Roles & Permissions</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Define staff access levels and enforce granular module permissions.
          </p>
        </div>
        <PermissionGate permission="roles.manage">
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            Create Custom Role
          </Button>
        </PermissionGate>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <Card className="p-4">
          <LoadingSkeleton rows={6} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Roles List */}
          <Card className="lg:col-span-4 p-4 space-y-2 h-fit">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-2 pb-1">
              Configured Roles ({roles.length})
            </p>
            {roles.map((role) => {
              const active = role.id === selectedRoleId;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => handleSelectRole(role)}
                  className={`w-full text-left p-3 rounded-xl border transition ${
                    active
                      ? 'bg-brand-50/70 border-brand-300 shadow-xs'
                      : 'bg-white border-slate-200/80 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-slate-900">{role.name}</span>
                    <div className="flex items-center gap-1.5">
                      {role.isSystem && <Badge variant="info">System</Badge>}
                      <Badge variant="neutral">{role.userCount} staff</Badge>
                    </div>
                  </div>
                  {role.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{role.description}</p>
                  )}
                </button>
              );
            })}
          </Card>

          {/* Permission Matrix */}
          <Card className="lg:col-span-8 p-6">
            {selectedRole ? (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-brand-600" />
                      <h2 className="text-lg font-bold text-slate-900">{selectedRole.name}</h2>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {isProtectedAdminRole(selectedRole)
                        ? `${selectedRole.name} always retains full system permissions.`
                        : `${selectedPermIds.size} of ${permissions.length} permissions enabled`}
                    </p>
                  </div>
                  <PermissionGate permission="roles.manage">
                    <div className="flex items-center gap-2">
                      {!selectedRole.isSystem && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleDeleteRole(selectedRole)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </Button>
                      )}
                      {!isProtectedAdminRole(selectedRole) && (
                        <Button size="sm" loading={saving} onClick={handleSavePermissions}>
                          <Save className="w-3.5 h-3.5" />
                          Save Permissions
                        </Button>
                      )}
                    </div>
                  </PermissionGate>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {groupedPermissions.map(([moduleName, perms]) => (
                    <div
                      key={moduleName}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                    >
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        {moduleName}
                      </p>
                      <div className="space-y-2">
                        {perms.map((perm) => {
                          const checked = selectedPermIds.has(perm.id);
                          const disabled = !canManage || isProtectedAdminRole(selectedRole);
                          return (
                            <label
                              key={perm.id}
                              className={`flex items-start gap-2.5 text-xs ${
                                disabled ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={disabled}
                                onChange={() => togglePermission(perm.id)}
                                className="mt-0.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                              />
                              <div>
                                <p className="font-medium text-slate-800">{perm.key}</p>
                                {perm.description && (
                                  <p className="text-[11px] text-slate-500">{perm.description}</p>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </Card>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Custom Role"
        description="Add a new staff role and configure its permissions afterward."
      >
        <form onSubmit={handleCreateRole} className="space-y-4">
          <Input
            label="Role Name"
            required
            value={newRoleName}
            onChange={(e) => setNewRoleName(e.target.value)}
            placeholder="e.g. Shift Supervisor"
          />
          <Input
            label="Description"
            value={newRoleDesc}
            onChange={(e) => setNewRoleDesc(e.target.value)}
            placeholder="Brief description of responsibilities"
          />
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Role
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
