import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, FileClock, Search } from 'lucide-react';
import { auditApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/formatters';
import { Badge, Button, Card, EmptyState, ErrorBanner, Input, LoadingSkeleton, Modal, PageHeader, Select } from '../../components/ui';

const AUDIT_MODULES = [
  'Auth',
  'Staff',
  'Roles',
  'Menu',
  'Orders',
  'POS',
  'Inventory',
  'Purchases',
  'Attendance',
  'Expenses',
  'Notifications',
  'Settings',
];

export function AuditLogsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canExport = hasPermission('audit.export');

  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedLog, setSelectedLog] = useState(null);

  const [filters, setFilters] = useState({
    search: '',
    module: '',
    from: '',
    to: '',
    page: 1,
  });

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await auditApi.list({
        page: filters.page,
        limit: 30,
        ...(filters.search ? { search: filters.search } : {}),
        ...(filters.module ? { module: filters.module } : {}),
        ...(filters.from ? { from: filters.from } : {}),
        ...(filters.to ? { to: filters.to } : {}),
      });
      setLogs(res.data || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load audit logs'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleExport = async () => {
    try {
      const blob = await auditApi.exportCsv({
        ...(filters.search ? { search: filters.search } : {}),
        ...(filters.module ? { module: filters.module } : {}),
        ...(filters.from ? { from: filters.from } : {}),
        ...(filters.to ? { to: filters.to } : {}),
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Audit logs CSV exported.');
    } catch {
      toast.error('Failed to export audit logs.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        subtitle="Immutable security, financial, and operational activity trail (read-only)."
        actions={
          canExport && (
            <Button variant="secondary" onClick={handleExport}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          )
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search action, entity, email, IP..."
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
          <Select
            value={filters.module}
            onChange={(e) => setFilters((f) => ({ ...f, module: e.target.value, page: 1 }))}
          >
            <option value="">All Modules</option>
            {AUDIT_MODULES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
          <Input
            type="date"
            value={filters.from}
            onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value, page: 1 }))}
          />
          <Input
            type="date"
            value={filters.to}
            onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value, page: 1 }))}
          />
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadLogs} />}

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingSkeleton rows={6} />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={FileClock}
            title="No audit events found"
            description="System mutations, approvals, and authentication events are recorded automatically."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-4">Record Reference</th>
                  <th className="py-3 px-4">IP Address</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {log.user?.employee?.fullName || log.user?.email || 'System'}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="brand">{log.action}</Badge>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{log.module}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {log.entityType} {log.entityId ? `#${log.entityId}` : ''}
                    </td>
                    <td className="py-3 px-4 text-slate-500">{log.ipAddress || '—'}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
            <span>
              Page {meta.page} of {meta.totalPages} ({meta.total} immutable records)
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={meta.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Modal open={!!selectedLog} onClose={() => setSelectedLog(null)} title="Audit Record Details" maxWidth="max-w-2xl">
        {selectedLog && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
              <div>
                <p className="text-slate-500">User</p>
                <p className="font-semibold text-slate-900">
                  {selectedLog.user?.employee?.fullName || selectedLog.user?.email || 'System'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Timestamp</p>
                <p className="font-semibold text-slate-900">{formatDateTime(selectedLog.createdAt)}</p>
              </div>
              <div>
                <p className="text-slate-500">Action / Module</p>
                <p className="font-semibold text-slate-900">
                  {selectedLog.action} — {selectedLog.module}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Entity</p>
                <p className="font-semibold text-slate-900">
                  {selectedLog.entityType} {selectedLog.entityId ? `#${selectedLog.entityId}` : ''}
                </p>
              </div>
            </div>
            {selectedLog.oldValuesJson && (
              <div>
                <p className="mb-1 font-semibold text-slate-700">Previous Values</p>
                <pre className="max-h-48 overflow-auto rounded-lg bg-slate-900 p-3 text-[11px] text-amber-200">
                  {JSON.stringify(selectedLog.oldValuesJson, null, 2)}
                </pre>
              </div>
            )}
            {selectedLog.newValuesJson && (
              <div>
                <p className="mb-1 font-semibold text-slate-700">New Values</p>
                <pre className="max-h-48 overflow-auto rounded-lg bg-slate-900 p-3 text-[11px] text-emerald-200">
                  {JSON.stringify(selectedLog.newValuesJson, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
