import { useCallback, useEffect, useState } from 'react';
import { Plus, CheckCircle2, PackageCheck, Banknote, X } from 'lucide-react';
import { purchasesApi, suppliersApi, inventoryApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  StatusBadge,
  Card,
  Input,
  Select,
  DatePicker,
  Modal,
  DataTable,
  PageContainer,
  PageHeader,
  ErrorBanner,
} from '../../components/ui';
import { formatCurrency, formatDate } from '../../utils/formatters';

export function PurchasesPage() {
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('purchases.create');
  const canApprove = hasPermission('purchases.approve');

  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create PO Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [poForm, setPoForm] = useState({ supplierId: '', expectedDate: '', taxAmount: '0', notes: '', items: [] });

  // Receive Goods Modal (Partial deliveries & damaged goods)
  const [receivePO, setReceivePO] = useState(null);
  const [receiveInvoice, setReceiveInvoice] = useState('');
  const [receiveNotes, setReceiveNotes] = useState('');
  const [receiveLines, setReceiveLines] = useState([]);

  // Record Supplier Payment Modal
  const [payPO, setPayPO] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [poRes, supRes, ingRes] = await Promise.all([
        purchasesApi.list(),
        suppliersApi.list({ activeOnly: 'true' }).catch(() => ({ data: [] })),
        inventoryApi.listIngredients().catch(() => ({ data: [] })),
      ]);
      setOrders(poRes.data || []);
      setSuppliers(supRes.data || []);
      setIngredients(ingRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load purchase orders'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    const firstIng = ingredients[0];
    setPoForm({
      supplierId: suppliers[0]?.id ? String(suppliers[0].id) : '',
      expectedDate: '',
      taxAmount: '0',
      notes: '',
      items: firstIng
        ? [{ ingredientId: String(firstIng.id), quantityOrdered: '10', unitCost: String(firstIng.unitCost || 0) }]
        : [],
    });
    setCreateOpen(true);
  };

  const handleCreatePO = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await purchasesApi.create({
        supplierId: Number(poForm.supplierId),
        expectedDate: poForm.expectedDate || null,
        taxAmount: Number(poForm.taxAmount) || 0,
        notes: poForm.notes.trim() || null,
        items: poForm.items.map((i) => ({
          ingredientId: Number(i.ingredientId),
          quantityOrdered: Number(i.quantityOrdered),
          unitCost: Number(i.unitCost),
        })),
      });
      toast.success('Purchase order created');
      setCreateOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (po) => {
    try {
      await purchasesApi.approve(po.id);
      toast.success(`Approved ${po.poNumber}`);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openReceive = (po) => {
    setReceivePO(po);
    setReceiveInvoice('');
    setReceiveNotes('');
    setReceiveLines(
      po.items.map((it) => ({
        purchaseOrderItemId: it.id,
        ingredientName: it.ingredientName,
        unit: it.unit,
        remainingQuantity: it.remainingQuantity,
        quantityReceived: String(it.remainingQuantity),
        quantityDamaged: '0',
        batchNumber: '',
        expiryDate: '',
      }))
    );
  };

  const handleReceiveSubmit = async (e) => {
    e.preventDefault();
    if (!receivePO) return;
    setSaving(true);
    try {
      await purchasesApi.receive(receivePO.id, {
        supplierInvoice: receiveInvoice.trim() || null,
        notes: receiveNotes.trim() || null,
        items: receiveLines.map((l) => ({
          purchaseOrderItemId: l.purchaseOrderItemId,
          quantityReceived: Number(l.quantityReceived) || 0,
          quantityDamaged: Number(l.quantityDamaged) || 0,
          batchNumber: l.batchNumber.trim() || null,
          expiryDate: l.expiryDate || null,
        })),
      });
      toast.success('Goods receipt recorded & stock incremented');
      setReceivePO(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    if (!payPO) return;
    setSaving(true);
    try {
      await purchasesApi.recordPayment(payPO.id, Number(payAmount));
      toast.success('Supplier payment recorded');
      setPayPO(null);
      setPayAmount('');
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'poNumber',
      label: 'PO #',
      render: (po) => (
        <div>
          <p className="font-bold text-slate-900">{po.poNumber}</p>
          <p className="text-[11px] text-slate-500">{po.supplierName}</p>
        </div>
      ),
    },
    { key: 'expectedDate', label: 'Expected', render: (po) => formatDate(po.expectedDate) },
    { key: 'status', label: 'Delivery Status', render: (po) => <StatusBadge status={po.status} /> },
    { key: 'paymentStatus', label: 'Payment', render: (po) => <StatusBadge status={po.paymentStatus} /> },
    {
      key: 'total',
      label: 'Total / Balance (LKR)',
      align: 'right',
      render: (po) => (
        <div>
          <p className="font-bold text-slate-900">{formatCurrency(po.totalAmount, 'Rs.')}</p>
          {po.balanceDue > 0 && (
            <p className="text-[11px] text-rose-600">Due: {formatCurrency(po.balanceDue, 'Rs.')}</p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (po) => (
        <div className="inline-flex items-center gap-1">
          {canApprove && ['DRAFT', 'SUBMITTED'].includes(po.status) && (
            <Button size="xs" variant="success" onClick={() => handleApprove(po)}>
              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
            </Button>
          )}
          {canCreate && ['APPROVED', 'PARTIALLY_RECEIVED'].includes(po.status) && (
            <Button size="xs" variant="secondary" onClick={() => openReceive(po)}>
              <PackageCheck className="w-3.5 h-3.5" /> Receive
            </Button>
          )}
          {canApprove && po.balanceDue > 0 && po.status !== 'CANCELLED' && (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                setPayPO(po);
                setPayAmount(String(po.balanceDue));
              }}
              title="Record supplier payment"
            >
              <Banknote className="w-4 h-4 text-emerald-700" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const poSubtotal = poForm.items.reduce(
    (sum, i) => sum + Number(i.quantityOrdered || 0) * Number(i.unitCost || 0),
    0
  );

  return (
    <PageContainer>
      <PageHeader
        title="Purchase Orders & Goods Receiving"
        subtitle="Create POs, approve vendor orders, handle partial deliveries & damaged goods, and track supplier payments."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" /> Create Purchase Order
            </Button>
          )
        }
      />

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <Card className="overflow-hidden">
        <DataTable columns={columns} data={orders} loading={loading} emptyTitle="No purchase orders yet" />
      </Card>

      {/* Create PO Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Purchase Order" maxWidth="max-w-2xl">
        <form onSubmit={handleCreatePO} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select label="Supplier" required value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}>
              <option value="">Select supplier...</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
            <DatePicker label="Expected Delivery" value={poForm.expectedDate} onChange={(e) => setPoForm({ ...poForm, expectedDate: e.target.value })} />
            <Input label="Tax Amount (LKR)" type="number" step="0.01" min="0" value={poForm.taxAmount} onChange={(e) => setPoForm({ ...poForm, taxAmount: e.target.value })} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700">Purchase Line Items</p>
              <Button
                size="xs"
                variant="secondary"
                onClick={() => {
                  const ing = ingredients[0];
                  setPoForm({
                    ...poForm,
                    items: [...poForm.items, { ingredientId: ing ? String(ing.id) : '', quantityOrdered: '5', unitCost: String(ing?.unitCost || 0) }],
                  });
                }}
              >
                + Add Item
              </Button>
            </div>
            {poForm.items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={it.ingredientId}
                  onChange={(e) => {
                    const next = [...poForm.items];
                    const chosen = ingredients.find((x) => String(x.id) === e.target.value);
                    next[idx] = { ...next[idx], ingredientId: e.target.value, unitCost: String(chosen?.unitCost || 0) };
                    setPoForm({ ...poForm, items: next });
                  }}
                  className="col-span-5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                >
                  {ingredients.map((ing) => <option key={ing.id} value={ing.id}>{ing.name} ({ing.unit})</option>)}
                </select>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  placeholder="Qty"
                  value={it.quantityOrdered}
                  onChange={(e) => {
                    const next = [...poForm.items];
                    next[idx] = { ...next[idx], quantityOrdered: e.target.value };
                    setPoForm({ ...poForm, items: next });
                  }}
                  className="col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Unit LKR"
                  value={it.unitCost}
                  onChange={(e) => {
                    const next = [...poForm.items];
                    next[idx] = { ...next[idx], unitCost: e.target.value };
                    setPoForm({ ...poForm, items: next });
                  }}
                  className="col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setPoForm({ ...poForm, items: poForm.items.filter((_, i) => i !== idx) })}
                  className="col-span-1 text-slate-400 hover:text-rose-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between text-xs font-bold">
            <span>Estimated PO Total</span>
            <span>{formatCurrency(poSubtotal + Number(poForm.taxAmount || 0), 'Rs.')}</span>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Create Purchase Order</Button>
          </div>
        </form>
      </Modal>

      {/* Receive Goods (Partial Delivery & Damaged Goods) Modal */}
      <Modal
        open={Boolean(receivePO)}
        onClose={() => setReceivePO(null)}
        title={`Receive Goods — ${receivePO?.poNumber || ''}`}
        description="Only good received quantities increment live inventory. Damaged quantities are logged separately."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleReceiveSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Supplier Invoice #" value={receiveInvoice} onChange={(e) => setReceiveInvoice(e.target.value)} placeholder="INV-2026-0091" />
            <Input label="Receiving Notes" value={receiveNotes} onChange={(e) => setReceiveNotes(e.target.value)} placeholder="Partial delivery / quality check notes" />
          </div>
          <div className="space-y-2.5">
            {receiveLines.map((line, idx) => (
              <div key={line.purchaseOrderItemId} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>{line.ingredientName} ({line.unit})</span>
                  <span className="text-slate-500">Remaining: {line.remainingQuantity}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <Input
                    label="Good Received"
                    type="number"
                    step="0.001"
                    min="0"
                    value={line.quantityReceived}
                    onChange={(e) => {
                      const next = [...receiveLines];
                      next[idx] = { ...next[idx], quantityReceived: e.target.value };
                      setReceiveLines(next);
                    }}
                  />
                  <Input
                    label="Damaged"
                    type="number"
                    step="0.001"
                    min="0"
                    value={line.quantityDamaged}
                    onChange={(e) => {
                      const next = [...receiveLines];
                      next[idx] = { ...next[idx], quantityDamaged: e.target.value };
                      setReceiveLines(next);
                    }}
                  />
                  <Input
                    label="Batch #"
                    value={line.batchNumber}
                    onChange={(e) => {
                      const next = [...receiveLines];
                      next[idx] = { ...next[idx], batchNumber: e.target.value };
                      setReceiveLines(next);
                    }}
                  />
                  <DatePicker
                    label="Expiry"
                    value={line.expiryDate}
                    onChange={(e) => {
                      const next = [...receiveLines];
                      next[idx] = { ...next[idx], expiryDate: e.target.value };
                      setReceiveLines(next);
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReceivePO(null)}>Cancel</Button>
            <Button type="submit" variant="success" loading={saving}>Record Goods Receipt</Button>
          </div>
        </form>
      </Modal>

      {/* Record Supplier Payment Modal */}
      <Modal
        open={Boolean(payPO)}
        onClose={() => setPayPO(null)}
        title={`Record Supplier Payment — ${payPO?.poNumber || ''}`}
        description={`Balance due: ${formatCurrency(payPO?.balanceDue || 0, 'Rs.')}`}
      >
        <form onSubmit={handlePaymentSubmit} className="space-y-4">
          <Input
            label="Payment Amount (LKR)"
            type="number"
            step="0.01"
            min="0.01"
            max={payPO?.balanceDue || undefined}
            required
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPayPO(null)}>Cancel</Button>
            <Button type="submit" variant="success" loading={saving}>Record Payment</Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
