import { useCallback, useEffect, useState } from 'react';
import { Printer, RotateCcw, CheckCircle2, XCircle } from 'lucide-react';
import { posApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  Badge,
  StatusBadge,
  Card,
  Input,
  SearchBar,
  Modal,
  DataTable,
  Tabs,
  PageContainer,
  PageHeader,
  ErrorBanner,
} from '../../components/ui';
import { ReceiptPrintModal } from '../../components/pos/ReceiptPrintModal';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

export function PaymentsPage({ defaultTab = 'payments' }) {
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canApproveRefund = hasPermission('payments.approve');

  const [tab, setTab] = useState(defaultTab);
  const [payments, setPayments] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Receipt reprint & Refund request modal
  const [reprintData, setReprintData] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [payRes, refRes] = await Promise.all([
        posApi.listPayments({ search: search.trim() || undefined, limit: 50 }),
        posApi.listRefunds(),
      ]);
      setPayments(payRes.data || []);
      setRefunds(refRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load payments and refunds'));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleReprint = async (orderId) => {
    try {
      const res = await posApi.receipt(orderId);
      setReprintData(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRequestRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    setSaving(true);
    try {
      await posApi.requestRefund({
        paymentId: refundTarget.id,
        amount: Number(refundAmount),
        reason: refundReason.trim(),
      });
      toast.success('Refund request submitted for manager/accountant approval');
      setRefundTarget(null);
      setRefundAmount('');
      setRefundReason('');
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleReviewRefund = async (refundId, decision) => {
    setSaving(true);
    try {
      await posApi.reviewRefund(refundId, decision);
      toast.success(decision === 'APPROVE' ? 'Refund approved and completed' : 'Refund rejected');
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const paymentColumns = [
    {
      key: 'receiptNumber',
      label: 'Receipt #',
      render: (p) => (
        <div>
          <p className="font-bold text-slate-900">{p.receiptNumber}</p>
          <p className="text-[11px] text-slate-500">{p.orderNumber} {p.tableNumber ? `• ${p.tableNumber}` : ''}</p>
        </div>
      ),
    },
    { key: 'methodLabel', label: 'Method', render: (p) => <Badge variant="info">{p.methodLabel}</Badge> },
    { key: 'cashierName', label: 'Cashier' },
    { key: 'status', label: 'Status', render: (p) => <StatusBadge status={p.status} /> },
    { key: 'paidAt', label: 'Paid At', render: (p) => <span className="text-xs text-slate-500">{formatDateTime(p.paidAt)}</span> },
    { key: 'amount', label: 'Amount (LKR)', align: 'right', render: (p) => <span className="font-bold">{formatCurrency(p.amount, 'Rs.')}</span> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (p) => (
        <div className="inline-flex items-center gap-1">
          <Button size="xs" variant="ghost" onClick={() => handleReprint(p.orderId)} title="Reprint Receipt">
            <Printer className="w-3.5 h-3.5" />
          </Button>
          {p.status === 'COMPLETED' && p.refundableAmount > 0 && (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                setRefundTarget(p);
                setRefundAmount(String(p.refundableAmount));
                setRefundReason('');
              }}
              title="Request Refund"
            >
              <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const refundColumns = [
    {
      key: 'receiptNumber',
      label: 'Receipt / Order',
      render: (r) => (
        <div>
          <p className="font-bold text-slate-900">{r.receiptNumber}</p>
          <p className="text-[11px] text-slate-500">{r.orderNumber}</p>
        </div>
      ),
    },
    { key: 'reason', label: 'Reason' },
    { key: 'requestedBy', label: 'Requested By' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'amount', label: 'Refund (LKR)', align: 'right', render: (r) => <span className="font-bold text-rose-700">{formatCurrency(r.amount, 'Rs.')}</span> },
    {
      key: 'actions',
      label: 'Approval',
      align: 'right',
      render: (r) =>
        r.status === 'PENDING' && canApproveRefund ? (
          <div className="inline-flex items-center gap-1">
            <Button size="xs" variant="success" loading={saving} onClick={() => handleReviewRefund(r.id, 'APPROVE')}>
              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
            </Button>
            <Button size="xs" variant="danger" loading={saving} onClick={() => handleReviewRefund(r.id, 'REJECT')}>
              <XCircle className="w-3.5 h-3.5" /> Reject
            </Button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">{r.approvedBy ? `By ${r.approvedBy}` : '—'}</span>
        ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Payments & Refunds"
        subtitle="Immutable financial payment ledger, receipt reprinting, and authorized refund approvals."
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'payments', label: 'Payment History', count: payments.length },
          { id: 'refunds', label: 'Refund Requests & Approvals', count: refunds.filter((r) => r.status === 'PENDING').length },
        ]}
      />

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {tab === 'payments' ? (
        <>
          <Card className="p-4">
            <SearchBar value={search} onChange={setSearch} placeholder="Search receipt #, order #, or reference..." />
          </Card>
          <Card className="overflow-hidden">
            <DataTable
              columns={paymentColumns}
              data={payments}
              loading={loading}
              emptyTitle="No payments recorded yet"
              emptyDescription="Completed POS transactions will appear here."
            />
          </Card>
        </>
      ) : (
        <Card className="overflow-hidden">
          <DataTable
            columns={refundColumns}
            data={refunds}
            loading={loading}
            emptyTitle="No refund requests"
            emptyDescription="Refund requests submitted from payment history require authorized approval."
          />
        </Card>
      )}

      {/* Request Refund Modal */}
      <Modal
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={`Request Refund — ${refundTarget?.receiptNumber || ''}`}
        description={`Max refundable: ${formatCurrency(refundTarget?.refundableAmount || 0, 'Rs.')}`}
      >
        <form onSubmit={handleRequestRefund} className="space-y-4">
          <Input
            label="Refund Amount (LKR)"
            type="number"
            step="0.01"
            min="0.01"
            max={refundTarget?.refundableAmount || undefined}
            required
            value={refundAmount}
            onChange={(e) => setRefundAmount(e.target.value)}
          />
          <Input
            label="Refund Reason"
            required
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="e.g. Duplicate card charge / wrong item billed"
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setRefundTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={saving}>Submit Refund Request</Button>
          </div>
        </form>
      </Modal>

      <ReceiptPrintModal
        open={Boolean(reprintData)}
        onClose={() => setReprintData(null)}
        receiptData={reprintData}
      />
    </PageContainer>
  );
}
