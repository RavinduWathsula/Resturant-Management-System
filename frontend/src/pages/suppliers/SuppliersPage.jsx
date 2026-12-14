import { useCallback, useEffect, useState } from 'react';
import { Plus, Edit2, Eye } from 'lucide-react';
import { suppliersApi } from '../../api/endpoints';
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
  PageContainer,
  PageHeader,
  ErrorBanner,
} from '../../components/ui';
import { formatCurrency, formatDate } from '../../utils/formatters';

const EMPTY_SUPPLIER = {
  name: '',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
  taxId: '',
  paymentTerms: 'Net 15 Days',
  productsSupplied: '',
  isActive: true,
};

export function SuppliersPage() {
  const toast = useToast();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('suppliers.manage');

  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_SUPPLIER);
  const [detail, setDetail] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await suppliersApi.list({ search: search.trim() || undefined });
      setSuppliers(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load suppliers'));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadSuppliers, 200);
    return () => clearTimeout(t);
  }, [loadSuppliers]);

  const openDetail = async (id) => {
    try {
      const res = await suppliersApi.get(id);
      setDetail(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await suppliersApi.update(editing.id, form);
        toast.success('Supplier updated');
      } else {
        await suppliersApi.create(form);
        toast.success('Supplier created');
      }
      setModalOpen(false);
      loadSuppliers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Supplier',
      render: (s) => (
        <div>
          <p className="font-semibold text-slate-900">{s.name}</p>
          <p className="text-xs text-slate-500">{s.contactPerson || '—'} • {s.phone || '—'}</p>
        </div>
      ),
    },
    { key: 'productsSupplied', label: 'Products Supplied', render: (s) => <span className="text-xs text-slate-600">{s.productsSupplied || '—'}</span> },
    { key: 'paymentTerms', label: 'Terms' },
    { key: 'status', label: 'Status', render: (s) => <Badge variant={s.isActive ? 'success' : 'neutral'}>{s.isActive ? 'Active' : 'Inactive'}</Badge> },
    {
      key: 'outstanding',
      label: 'Outstanding (LKR)',
      align: 'right',
      render: (s) => (
        <span className={`font-bold ${s.outstandingBalance > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
          {formatCurrency(s.outstandingBalance, 'Rs.')}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="inline-flex items-center gap-1">
          <Button size="xs" variant="ghost" onClick={() => openDetail(s.id)} title="Purchase history">
            <Eye className="w-3.5 h-3.5" />
          </Button>
          {canManage && (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                setEditing(s);
                setForm({
                  name: s.name,
                  contactPerson: s.contactPerson || '',
                  phone: s.phone || '',
                  email: s.email || '',
                  address: s.address || '',
                  taxId: s.taxId || '',
                  paymentTerms: s.paymentTerms || '',
                  productsSupplied: s.productsSupplied || '',
                  isActive: s.isActive,
                });
                setModalOpen(true);
              }}
            >
              <Edit2 className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Supplier Management"
        subtitle="Maintain vendor contacts, supplied products, purchase history, and LKR outstanding balances."
        actions={
          canManage && (
            <Button
              onClick={() => {
                setEditing(null);
                setForm(EMPTY_SUPPLIER);
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" /> Add Supplier
            </Button>
          )
        }
      />

      <Card className="p-4">
        <SearchBar value={search} onChange={setSearch} placeholder="Search supplier name, contact, or products..." />
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadSuppliers} />}

      <Card className="overflow-hidden">
        <DataTable columns={columns} data={suppliers} loading={loading} emptyTitle="No suppliers found" />
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Supplier' : 'Add Supplier'} maxWidth="max-w-xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Supplier Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="Contact Person" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <Input label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Products Supplied" value={form.productsSupplied} onChange={(e) => setForm({ ...form, productsSupplied: e.target.value })} placeholder="Seafood, Spices, Vegetables..." />
            <Input label="Payment Terms" value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            <span>Active Supplier</span>
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Supplier</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.name || ''} description={`Outstanding Balance: ${formatCurrency(detail?.outstandingBalance || 0, 'Rs.')}`} maxWidth="max-w-2xl">
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div><span className="text-slate-400">Contact:</span> <span className="font-semibold">{detail.contactPerson || '—'} ({detail.phone || '—'})</span></div>
              <div><span className="text-slate-400">Products:</span> <span className="font-semibold">{detail.productsSupplied || '—'}</span></div>
            </div>
            <p className="font-semibold uppercase text-slate-400">Purchase History</p>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {(detail.purchaseHistory || []).length === 0 ? (
                <p className="p-4 text-center text-slate-400">No purchase orders for this supplier yet.</p>
              ) : (
                detail.purchaseHistory.map((po) => (
                  <div key={po.id} className="p-3 flex items-center justify-between bg-white">
                    <div>
                      <p className="font-bold text-slate-900">{po.poNumber}</p>
                      <p className="text-slate-500">{formatDate(po.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={po.status} />
                      <StatusBadge status={po.paymentStatus} />
                      <span className="font-bold">{formatCurrency(po.totalAmount, 'Rs.')}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>
    </PageContainer>
  );
}
