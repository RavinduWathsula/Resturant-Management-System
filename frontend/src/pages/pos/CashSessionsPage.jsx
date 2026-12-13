import { useCallback, useEffect, useState } from 'react';
import { Wallet, Lock, Unlock } from 'lucide-react';
import { posApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  Badge,
  Card,
  StatCard,
  Input,
  Modal,
  DataTable,
  PageContainer,
  PageHeader,
  ErrorBanner,
} from '../../components/ui';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

export function CashSessionsPage() {
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canOperate = hasPermission('pos.create');

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [openModal, setOpenModal] = useState(false);
  const [openingFloat, setOpeningFloat] = useState('10000');
  const [openNotes, setOpenNotes] = useState('');

  const [closeTarget, setCloseTarget] = useState(null);
  const [actualCash, setActualCash] = useState('');
  const [closeNotes, setCloseNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await posApi.listCashSessions();
      setSessions(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load cash sessions'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const activeSession = sessions.find((s) => s.status === 'OPEN') || null;

  const handleOpenSession = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await posApi.openCashSession({ openingFloat: Number(openingFloat), notes: openNotes.trim() || null });
      toast.success('Daily cash session opened');
      setOpenModal(false);
      loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCloseSession = async (e) => {
    e.preventDefault();
    if (!closeTarget) return;
    setSaving(true);
    try {
      await posApi.closeCashSession(closeTarget.id, {
        actualCash: Number(actualCash),
        notes: closeNotes.trim() || null,
      });
      toast.success('Cash session closed and reconciled');
      setCloseTarget(null);
      setActualCash('');
      setCloseNotes('');
      loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'id', label: 'Session', render: (s) => <span className="font-bold">#{s.id}</span> },
    {
      key: 'status',
      label: 'Status',
      render: (s) => <Badge variant={s.status === 'OPEN' ? 'success' : 'neutral'}>{s.status}</Badge>,
    },
    { key: 'openedBy', label: 'Opened By', render: (s) => <div><p className="font-medium">{s.openedBy}</p><p className="text-[11px] text-slate-400">{formatDateTime(s.openedAt)}</p></div> },
    { key: 'openingFloat', label: 'Opening Float', align: 'right', render: (s) => formatCurrency(s.openingFloat, 'Rs.') },
    { key: 'expectedCash', label: 'Expected Cash', align: 'right', render: (s) => <span className="font-semibold">{formatCurrency(s.expectedCash, 'Rs.')}</span> },
    { key: 'actualCash', label: 'Actual Counted', align: 'right', render: (s) => (s.actualCash !== null ? formatCurrency(s.actualCash, 'Rs.') : '—') },
    {
      key: 'variance',
      label: 'Variance',
      align: 'right',
      render: (s) =>
        s.variance !== null ? (
          <Badge variant={s.variance === 0 ? 'success' : s.variance > 0 ? 'info' : 'danger'}>
            {s.variance > 0 ? '+' : ''}
            {formatCurrency(s.variance, 'Rs.')}
          </Badge>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Daily Cash Sessions & Reconciliation"
        subtitle="Track opening float, cash sales collected, actual drawer count, and cash variance in LKR."
        actions={
          canOperate &&
          (activeSession ? (
            <Button
              variant="danger"
              onClick={() => {
                setCloseTarget(activeSession);
                setActualCash(String(activeSession.expectedCash));
              }}
            >
              <Lock className="w-4 h-4" />
              Close Active Session #{activeSession.id}
            </Button>
          ) : (
            <Button onClick={() => setOpenModal(true)}>
              <Unlock className="w-4 h-4" />
              Open Daily Cash Session
            </Button>
          ))
        }
      />

      {activeSession && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard title="Opening Balance" value={formatCurrency(activeSession.openingFloat, 'Rs.')} icon={Wallet} accent="blue" />
          <StatCard title="Expected Drawer Cash" value={formatCurrency(activeSession.expectedCash, 'Rs.')} subtitle={`${activeSession.cashPaymentCount} cash receipt(s)`} icon={Wallet} accent="emerald" />
          <StatCard title="Opened By" value={activeSession.openedBy} subtitle={formatDateTime(activeSession.openedAt)} icon={Unlock} accent="brand" />
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={loadSessions} />}

      <Card className="overflow-hidden">
        <DataTable
          columns={columns}
          data={sessions}
          loading={loading}
          emptyTitle="No cash sessions yet"
          emptyDescription="Open a daily cash session before collecting cash payments at the POS."
        />
      </Card>

      <Modal open={openModal} onClose={() => setOpenModal(false)} title="Open Daily Cash Session">
        <form onSubmit={handleOpenSession} className="space-y-4">
          <Input
            label="Opening Cash Float (LKR)"
            type="number"
            step="0.01"
            min="0"
            required
            value={openingFloat}
            onChange={(e) => setOpeningFloat(e.target.value)}
          />
          <Input label="Shift Notes" value={openNotes} onChange={(e) => setOpenNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpenModal(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Open Session</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(closeTarget)}
        onClose={() => setCloseTarget(null)}
        title={`Close & Reconcile Cash Session #${closeTarget?.id || ''}`}
        description={`System expected cash: ${formatCurrency(closeTarget?.expectedCash || 0, 'Rs.')}`}
      >
        <form onSubmit={handleCloseSession} className="space-y-4">
          <Input
            label="Actual Counted Cash in Drawer (LKR)"
            type="number"
            step="0.01"
            min="0"
            required
            value={actualCash}
            onChange={(e) => setActualCash(e.target.value)}
          />
          <Input
            label="Reconciliation Notes"
            value={closeNotes}
            onChange={(e) => setCloseNotes(e.target.value)}
            placeholder="Explain any over/short variance..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCloseTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={saving}>Close & Reconcile</Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
