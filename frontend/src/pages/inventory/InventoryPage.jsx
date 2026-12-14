import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Package,
  AlertTriangle,
  SlidersHorizontal,
  Trash2,
  ArrowRightLeft,
  Edit2,
  History,
} from 'lucide-react';
import { inventoryApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  Badge,
  Card,
  StatCard,
  Input,
  Select,
  DatePicker,
  SearchBar,
  Modal,
  DataTable,
  Tabs,
  PageContainer,
  PageHeader,
  ErrorBanner,
} from '../../components/ui';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';

const EMPTY_ING = {
  name: '',
  sku: '',
  category: 'Dry Goods',
  unit: 'kg',
  minStock: '0',
  maxStock: '100',
  reorderLevel: '5',
  unitCost: '0',
  initialStock: '0',
  batchNumber: '',
  expiryDate: '',
};

export function InventoryPage({ defaultTab = 'stock' }) {
  const toast = useToast();
  const { hasAnyPermission } = useAuth();
  const canCreate = hasAnyPermission(['inventory.create', 'inventory.manage']);
  const canEdit = hasAnyPermission(['inventory.edit', 'inventory.manage']);
  const canManage = hasAnyPermission(['inventory.manage', 'settings.manage']);

  const [tab, setTab] = useState(defaultTab);
  const [overview, setOverview] = useState(null);
  const [ingredients, setIngredients] = useState([]);
  const [movements, setMovements] = useState([]);
  const [wastage, setWastage] = useState([]);
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals
  const [ingModal, setIngModal] = useState(false);
  const [editingIng, setEditingIng] = useState(null);
  const [ingForm, setIngForm] = useState(EMPTY_ING);

  const [adjustModal, setAdjustModal] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    ingredientId: '',
    type: 'ADJUSTMENT_IN',
    quantity: '',
    batchNumber: '',
    expiryDate: '',
    notes: '',
  });

  const [wastageModal, setWastageModal] = useState(false);
  const [wastageForm, setWastageForm] = useState({ ingredientId: '', quantity: '', reason: '' });

  const [transferModal, setTransferModal] = useState(false);
  const [transferForm, setTransferForm] = useState({
    ingredientId: '',
    fromBranchId: '',
    toBranchId: '',
    quantity: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, ingRes, movRes, wstRes] = await Promise.all([
        inventoryApi.overview(),
        inventoryApi.listIngredients({
          search: search.trim() || undefined,
          lowStockOnly: lowOnly ? 'true' : undefined,
        }),
        inventoryApi.listMovements({ limit: 80 }),
        inventoryApi.listWastage(),
      ]);
      setOverview(ovRes.data);
      setIngredients(ingRes.data || []);
      setMovements(movRes.data || []);
      setWastage(wstRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load inventory'));
    } finally {
      setLoading(false);
    }
  }, [search, lowOnly]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const openAddIng = () => {
    setEditingIng(null);
    setIngForm(EMPTY_ING);
    setIngModal(true);
  };

  const openEditIng = (ing) => {
    setEditingIng(ing);
    setIngForm({
      name: ing.name,
      sku: ing.sku || '',
      category: ing.category,
      unit: ing.unit,
      minStock: String(ing.minStock),
      maxStock: String(ing.maxStock),
      reorderLevel: String(ing.reorderLevel),
      unitCost: String(ing.unitCost),
      initialStock: String(ing.currentStock),
      batchNumber: ing.batchNumber || '',
      expiryDate: ing.expiryDate ? new Date(ing.expiryDate).toISOString().slice(0, 10) : '',
    });
    setIngModal(true);
  };

  const handleSaveIng = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: ingForm.name.trim(),
        sku: ingForm.sku.trim() || null,
        category: ingForm.category.trim(),
        unit: ingForm.unit.trim(),
        minStock: Number(ingForm.minStock) || 0,
        maxStock: Number(ingForm.maxStock) || 0,
        reorderLevel: Number(ingForm.reorderLevel) || 0,
        unitCost: Number(ingForm.unitCost) || 0,
        ...(editingIng
          ? {}
          : {
              initialStock: Number(ingForm.initialStock) || 0,
              batchNumber: ingForm.batchNumber.trim() || null,
              expiryDate: ingForm.expiryDate || null,
            }),
      };
      if (editingIng) {
        await inventoryApi.updateIngredient(editingIng.id, payload);
        toast.success('Ingredient updated');
      } else {
        await inventoryApi.createIngredient(payload);
        toast.success('Ingredient added');
      }
      setIngModal(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await inventoryApi.adjustStock({
        ingredientId: Number(adjustForm.ingredientId),
        type: adjustForm.type,
        quantity: Number(adjustForm.quantity),
        batchNumber: adjustForm.batchNumber.trim() || null,
        expiryDate: adjustForm.expiryDate || null,
        notes: adjustForm.notes.trim(),
      });
      toast.success('Stock adjusted');
      setAdjustModal(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleWastage = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await inventoryApi.recordWastage({
        ingredientId: Number(wastageForm.ingredientId),
        quantity: Number(wastageForm.quantity),
        reason: wastageForm.reason.trim(),
      });
      toast.success('Wastage recorded and stock deducted');
      setWastageModal(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await inventoryApi.transferStock({
        ingredientId: Number(transferForm.ingredientId),
        fromBranchId: Number(transferForm.fromBranchId),
        toBranchId: Number(transferForm.toBranchId),
        quantity: Number(transferForm.quantity),
        notes: transferForm.notes.trim() || null,
      });
      toast.success('Stock transferred between branches');
      setTransferModal(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTriggerChange = async (nextTrigger) => {
    try {
      await inventoryApi.updateTrigger(nextTrigger);
      toast.success(`Automatic stock deduction trigger set to ${nextTrigger}`);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const stockColumns = [
    {
      key: 'name',
      label: 'Ingredient',
      render: (i) => (
        <div>
          <p className="font-semibold text-slate-900">{i.name}</p>
          <p className="text-[11px] text-slate-500">
            {i.category} {i.sku ? `• ${i.sku}` : ''} {i.batchNumber ? `• Batch: ${i.batchNumber}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'stock',
      label: 'Current Stock',
      render: (i) => (
        <div>
          <p className="font-bold text-slate-900">
            {i.currentStock} {i.unit}
          </p>
          <p className="text-[11px] text-slate-400">
            Min: {i.minStock} • Reorder: {i.reorderLevel} • Max: {i.maxStock}
          </p>
        </div>
      ),
    },
    {
      key: 'unitCost',
      label: 'Unit Cost',
      render: (i) => <span className="text-xs font-medium">{formatCurrency(i.unitCost, 'Rs.')}/{i.unit}</span>,
    },
    {
      key: 'expiry',
      label: 'Expiry',
      render: (i) =>
        i.expiryDate ? (
          <Badge variant={i.isExpiringSoon ? 'danger' : 'neutral'}>{formatDate(i.expiryDate)}</Badge>
        ) : (
          '—'
        ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (i) => (
        <Badge
          variant={
            i.stockStatus === 'OUT_OF_STOCK'
              ? 'danger'
              : i.stockStatus === 'LOW_STOCK'
              ? 'warning'
              : 'success'
          }
        >
          {i.stockStatus.replace(/_/g, ' ')}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (i) =>
        canEdit ? (
          <div className="inline-flex items-center gap-1">
            <Button size="xs" variant="ghost" onClick={() => openEditIng(i)} title="Edit">
              <Edit2 className="w-3.5 h-3.5" />
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                setAdjustForm({
                  ingredientId: String(i.id),
                  type: 'ADJUSTMENT_IN',
                  quantity: '',
                  batchNumber: i.batchNumber || '',
                  expiryDate: '',
                  notes: '',
                });
                setAdjustModal(true);
              }}
              title="Adjust stock"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </Button>
          </div>
        ) : null,
    },
  ];

  const movementColumns = [
    { key: 'createdAt', label: 'Time', render: (m) => <span className="text-xs text-slate-500">{formatDateTime(m.createdAt)}</span> },
    { key: 'ingredientName', label: 'Ingredient', render: (m) => <span className="font-semibold">{m.ingredientName}</span> },
    { key: 'type', label: 'Type', render: (m) => <Badge variant={m.quantityChange >= 0 ? 'success' : 'warning'}>{m.type.replace(/_/g, ' ')}</Badge> },
    {
      key: 'change',
      label: 'Change',
      render: (m) => (
        <span className={`font-bold ${m.quantityChange >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
          {m.quantityChange > 0 ? '+' : ''}
          {m.quantityChange} {m.unit}
        </span>
      ),
    },
    { key: 'balanceAfter', label: 'Balance After', render: (m) => `${m.balanceAfter} ${m.unit}` },
    { key: 'notes', label: 'Notes', render: (m) => <span className="text-xs text-slate-600">{m.notes || '—'}</span> },
  ];

  const wastageColumns = [
    { key: 'recordedAt', label: 'Date', render: (w) => <span className="text-xs text-slate-500">{formatDateTime(w.recordedAt)}</span> },
    { key: 'ingredientName', label: 'Ingredient', render: (w) => <span className="font-semibold">{w.ingredientName}</span> },
    { key: 'quantity', label: 'Quantity', render: (w) => `${w.quantity} ${w.unit}` },
    { key: 'estimatedCost', label: 'Est. Loss (LKR)', render: (w) => <span className="font-bold text-rose-700">{formatCurrency(w.estimatedCost, 'Rs.')}</span> },
    { key: 'reason', label: 'Reason' },
    { key: 'recordedBy', label: 'Recorded By' },
  ];

  const summary = overview?.summary || {};
  const branches = overview?.branches || [];

  return (
    <PageContainer>
      <PageHeader
        title="Inventory & Stock Management"
        subtitle="Track ingredients, batches, expiry dates, automatic recipe deductions, stock movements, and wastage."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setWastageForm({ ingredientId: ingredients[0]?.id ? String(ingredients[0].id) : '', quantity: '', reason: '' });
                    setWastageModal(true);
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" /> Record Wastage
                </Button>
                {branches.length > 1 && (
                  <Button size="sm" variant="secondary" onClick={() => setTransferModal(true)}>
                    <ArrowRightLeft className="w-3.5 h-3.5" /> Transfer Stock
                  </Button>
                )}
              </>
            )}
            {canCreate && (
              <Button size="sm" onClick={openAddIng}>
                <Plus className="w-4 h-4" /> Add Ingredient
              </Button>
            )}
          </div>
        }
      />

      {/* Summary KPIs & Configurable Stock Deduction Trigger */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Tracked Ingredients" value={summary.totalTrackedItems ?? 0} icon={Package} accent="brand" />
        <StatCard
          title="Low / Out of Stock"
          value={(summary.lowStockCount ?? 0) + (summary.outOfStockCount ?? 0)}
          subtitle={`${summary.outOfStockCount ?? 0} out of stock`}
          icon={AlertTriangle}
          accent="rose"
        />
        <StatCard title="Expiring Within 7d" value={summary.expiringSoonCount ?? 0} icon={AlertTriangle} accent="amber" />
        <StatCard
          title="Recorded Wastage"
          value={formatCurrency(summary.totalWastageCost ?? 0, 'Rs.')}
          subtitle={`${summary.wastageRecordsCount ?? 0} log(s)`}
          icon={Trash2}
          accent="rose"
        />
      </div>

      {canManage && (
        <Card className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/70">
          <div className="text-xs">
            <p className="font-semibold text-slate-900">Automatic Recipe Stock Deduction Trigger</p>
            <p className="text-slate-500">
              Ingredients are deducted once per order when the order reaches this status (duplicate deductions prevented).
            </p>
          </div>
          <select
            value={overview?.stockConsumptionTrigger || 'CONFIRMED'}
            onChange={(e) => handleTriggerChange(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"
          >
            <option value="CONFIRMED">On Order Confirmed</option>
            <option value="PREPARING">On Kitchen Preparing</option>
            <option value="READY">On Kitchen Ready</option>
            <option value="COMPLETED">On Order Completed</option>
          </select>
        </Card>
      )}

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'stock', label: 'Ingredients & Stock', icon: Package, count: ingredients.length },
          { id: 'movements', label: 'Stock Movements', icon: History, count: movements.length },
          { id: 'wastage', label: 'Wastage Log', icon: Trash2, count: wastage.length },
        ]}
      />

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {tab === 'stock' && (
        <>
          <Card className="p-4 flex flex-col sm:flex-row gap-3 items-center">
            <SearchBar value={search} onChange={setSearch} placeholder="Search ingredient name, SKU, category..." className="flex-1 w-full" />
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer shrink-0">
              <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
              <span>Low Stock / Expiring Only</span>
            </label>
          </Card>
          <Card className="overflow-hidden">
            <DataTable columns={stockColumns} data={ingredients} loading={loading} emptyTitle="No ingredients found" />
          </Card>
        </>
      )}

      {tab === 'movements' && (
        <Card className="overflow-hidden">
          <DataTable columns={movementColumns} data={movements} loading={loading} emptyTitle="No stock movements recorded yet" />
        </Card>
      )}

      {tab === 'wastage' && (
        <Card className="overflow-hidden">
          <DataTable columns={wastageColumns} data={wastage} loading={loading} emptyTitle="No wastage recorded" />
        </Card>
      )}

      {/* Add / Edit Ingredient Modal */}
      <Modal open={ingModal} onClose={() => setIngModal(false)} title={editingIng ? 'Edit Ingredient' : 'Add Ingredient'} maxWidth="max-w-xl">
        <form onSubmit={handleSaveIng} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Ingredient Name" required value={ingForm.name} onChange={(e) => setIngForm({ ...ingForm, name: e.target.value })} />
            <Input label="Category" required value={ingForm.category} onChange={(e) => setIngForm({ ...ingForm, category: e.target.value })} placeholder="Seafood, Dry Goods, Dairy..." />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Input label="SKU" value={ingForm.sku} onChange={(e) => setIngForm({ ...ingForm, sku: e.target.value })} />
            <Select label="Unit" value={ingForm.unit} onChange={(e) => setIngForm({ ...ingForm, unit: e.target.value })}>
              <option value="kg">kg</option>
              <option value="g">g</option>
              <option value="l">l</option>
              <option value="ml">ml</option>
              <option value="pcs">pcs</option>
            </Select>
            <Input label="Unit Cost (LKR)" type="number" step="0.01" min="0" value={ingForm.unitCost} onChange={(e) => setIngForm({ ...ingForm, unitCost: e.target.value })} />
            <Input label="Reorder Level" type="number" step="0.001" min="0" value={ingForm.reorderLevel} onChange={(e) => setIngForm({ ...ingForm, reorderLevel: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Input label="Min Stock" type="number" step="0.001" min="0" value={ingForm.minStock} onChange={(e) => setIngForm({ ...ingForm, minStock: e.target.value })} />
            <Input label="Max Stock" type="number" step="0.001" min="0" value={ingForm.maxStock} onChange={(e) => setIngForm({ ...ingForm, maxStock: e.target.value })} />
            {!editingIng && (
              <Input label="Opening Stock" type="number" step="0.001" min="0" value={ingForm.initialStock} onChange={(e) => setIngForm({ ...ingForm, initialStock: e.target.value })} />
            )}
          </div>
          {!editingIng && (
            <div className="grid grid-cols-2 gap-4">
              <Input label="Batch Number" value={ingForm.batchNumber} onChange={(e) => setIngForm({ ...ingForm, batchNumber: e.target.value })} />
              <DatePicker label="Expiry Date" value={ingForm.expiryDate} onChange={(e) => setIngForm({ ...ingForm, expiryDate: e.target.value })} />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setIngModal(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Ingredient</Button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal open={adjustModal} onClose={() => setAdjustModal(false)} title="Manual Stock Adjustment">
        <form onSubmit={handleAdjust} className="space-y-4">
          <Select label="Adjustment Type" value={adjustForm.type} onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })}>
            <option value="ADJUSTMENT_IN">Stock In (+)</option>
            <option value="ADJUSTMENT_OUT">Stock Out (-)</option>
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Quantity" type="number" step="0.001" min="0.001" required value={adjustForm.quantity} onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })} />
            <Input label="Batch # (Optional)" value={adjustForm.batchNumber} onChange={(e) => setAdjustForm({ ...adjustForm, batchNumber: e.target.value })} />
          </div>
          <DatePicker label="Expiry Date (Optional)" value={adjustForm.expiryDate} onChange={(e) => setAdjustForm({ ...adjustForm, expiryDate: e.target.value })} />
          <Input label="Reason / Audit Note" required value={adjustForm.notes} onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })} placeholder="Physical stock count reconciliation" />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAdjustModal(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Apply Adjustment</Button>
          </div>
        </form>
      </Modal>

      {/* Wastage Modal */}
      <Modal open={wastageModal} onClose={() => setWastageModal(false)} title="Record Kitchen Wastage">
        <form onSubmit={handleWastage} className="space-y-4">
          <Select label="Ingredient" required value={wastageForm.ingredientId} onChange={(e) => setWastageForm({ ...wastageForm, ingredientId: e.target.value })}>
            <option value="">Select ingredient...</option>
            {ingredients.map((i) => (
              <option key={i.id} value={i.id}>{i.name} ({i.currentStock} {i.unit} avail)</option>
            ))}
          </Select>
          <Input label="Wasted Quantity" type="number" step="0.001" min="0.001" required value={wastageForm.quantity} onChange={(e) => setWastageForm({ ...wastageForm, quantity: e.target.value })} />
          <Input label="Reason" required value={wastageForm.reason} onChange={(e) => setWastageForm({ ...wastageForm, reason: e.target.value })} placeholder="Spoilage, expired batch, kitchen burn..." />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setWastageModal(false)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={saving}>Record Wastage</Button>
          </div>
        </form>
      </Modal>

      {/* Multi-Branch Stock Transfer Modal */}
      <Modal open={transferModal} onClose={() => setTransferModal(false)} title="Transfer Stock Between Branches">
        <form onSubmit={handleTransfer} className="space-y-4">
          <Select label="Ingredient" required value={transferForm.ingredientId} onChange={(e) => setTransferForm({ ...transferForm, ingredientId: e.target.value })}>
            <option value="">Select ingredient...</option>
            {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Select label="From Branch" required value={transferForm.fromBranchId} onChange={(e) => setTransferForm({ ...transferForm, fromBranchId: e.target.value })}>
              <option value="">Source...</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
            <Select label="To Branch" required value={transferForm.toBranchId} onChange={(e) => setTransferForm({ ...transferForm, toBranchId: e.target.value })}>
              <option value="">Destination...</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </div>
          <Input label="Quantity" type="number" step="0.001" min="0.001" required value={transferForm.quantity} onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })} />
          <Input label="Notes" value={transferForm.notes} onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTransferModal(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Transfer</Button>
          </div>
        </form>
      </Modal>
    </PageContainer>
  );
}
