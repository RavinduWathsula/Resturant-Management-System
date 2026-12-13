import { useCallback, useEffect, useState } from 'react';
import { FileClock } from 'lucide-react';
import { auditApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { Badge, Card, EmptyState, LoadingSkeleton, ErrorBanner } from '../../components/ui';

export function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await auditApi.list({ module: moduleFilter || undefined, limit: 50 });
      setLogs(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load audit logs'));
    } finally {
      setLoading(false);
    }
  }, [moduleFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Audit Logs</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Immutable security and operational change trail across the platform.
          </p>
        </div>
        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="sm:w-48 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="">All Modules</option>
          <option value="Auth">Auth</option>
          <option value="Staff">Staff</option>
          <option value="Roles">Roles</option>
          <option value="Settings">Settings</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadLogs} />}

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingSkeleton rows={6} />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={FileClock}
            title="No audit events found"
            description="System mutations and authentication events will appear here automatically."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-4">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {log.user?.staffProfile?.fullName || log.user?.email || 'System'}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="brand">{log.action}</Badge>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{log.module}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {log.entityType} {log.entityId ? `#${log.entityId}` : ''}
                    </td>
                    <td className="py-3 px-4 text-slate-500">{log.ipAddress || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
