import { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  FolderPlus,
  Plus,
  Receipt,
  Search,
  Upload,
  XCircle,
} from 'lucide-react';
import { expensesApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency as formatLkr } from '../../utils/formatters';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  LoadingSkeleton,
} from '../../components/ui';

const PAYMENT_METHOD_OPTIONS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CARD', label: 'Card' },
  { value: 'QR_LANKAQR', label: 'LankaQR' },
  { value: 'MOBILE_WALLET', label: 'Mobile Wallet' },
  { value: 'OTHER', label: 'Other' },
];

const STATUS_BADGE = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  VOIDED: 'neutral',
};

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '');

export function ExpensesPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();

  const canCreate = hasPermission('expenses.create');
  const canEdit = hasPermission('expenses.edit');
  const canApprove = hasPermission('expenses.approve');
  const canVoid = hasPermission('expenses.delete') || canApprove;

  const [categories, setCategories] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({ approvedTotal: 0, pendingTotal: 0, rejectedTotal: 0, voidedTotal: 0 });
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    categoryId: '',
    status: '',
    from: '',
    to: '',
    page: 1,
  });

  // Modals
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    categoryId: '',
    title: '',
    amount: '',
    expenseDate: new Date().toISOString().slice(0, 10),
    paymentMethod: 'CASH',
    referenceNo: '',
    notes: '',
    receiptDataUrl: '',
    receiptFileName: '',
  });

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [catForm, setCatForm] = useState({ name: '', description: '' });

  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, expRes] = await Promise.all([
        expensesApi.listCategories(),
        expensesApi.list({
          page: filters.page,
          limit: 15,
          ...(filters.search ? { search: filters.search } : {}),
          ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
          ...(filters.status ? { status: filters.status } : {}),
          ...(filters.from ? { from: filters.from } : {}),
          ...(filters.to ? { to: filters.to } : {}),
        }),
      ]);
      setCategories(catRes.data || []);
      setExpenses(expRes.data?.items || []);
      setSummary(expRes.data?.summary || { approvedTotal: 0, pendingTotal: 0, rejectedTotal: 0, voidedTotal: 0 });
      setPagination(expRes.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load expenses.');
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingExpense(null);
    setForm({
      categoryId: categories[0]?.id ? String(categories[0].id) : '',
      title: '',
      amount: '',
      expenseDate: new Date().toISOString().slice(0, 10),
      paymentMethod: 'CASH',
      referenceNo: '',
      notes: '',
      receiptDataUrl: '',
      receiptFileName: '',
    });
    setExpenseModalOpen(true);
  };

  const openEditModal = (exp) => {
    setEditingExpense(exp);
    setForm({
      categoryId: String(exp.categoryId),
      title: exp.title,
      amount: String(Number(exp.amount)),
      expenseDate: exp.expenseDate.slice(0, 10),
      paymentMethod: exp.paymentMethod,
      referenceNo: exp.referenceNo || '',
      notes: exp.notes || '',
      receiptDataUrl: '',
      receiptFileName: exp.receiptFileName || '',
    });
    setExpenseModalOpen(true);
  };

  const handleReceiptChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast.error('Receipt must be 4 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        receiptDataUrl: String(reader.result || ''),
        receiptFileName: file.name,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    if (!form.categoryId || !form.title.trim() || !form.amount) {
      toast.error('Please fill in category, title, and amount.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        categoryId: Number(form.categoryId),
        title: form.title.trim(),
        amount: Number(form.amount),
        expenseDate: form.expenseDate,
        paymentMethod: form.paymentMethod,
        referenceNo: form.referenceNo.trim() || null,
        notes: form.notes.trim() || null,
        ...(form.receiptDataUrl ? { receiptDataUrl: form.receiptDataUrl, receiptFileName: form.receiptFileName } : {}),
      };
      if (editingExpense) {
        await expensesApi.update(editingExpense.id, payload);
        toast.success('Expense updated.');
      } else {
        await expensesApi.create(payload);
        toast.success('Expense recorded and queued for approval.');
      }
      setExpenseModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save expense.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!catForm.name.trim()) return;
    try {
      await expensesApi.createCategory(catForm);
      toast.success('Expense category added.');
      setCatForm({ name: '', description: '' });
      setCategoryModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create category.');
    }
  };

  const handleApprove = async (exp) => {
    try {
      await expensesApi.review(exp.id, { action: 'APPROVE' });
      toast.success(`Expense "${exp.title}" approved.`);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Approval failed.');
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget || !rejectReason.trim()) {
      toast.error('Please enter a rejection reason.');
      return;
    }
    try {
      await expensesApi.review(rejectTarget.id, { action: 'REJECT', reason: rejectReason.trim() });
      toast.success('Expense rejected.');
      setRejectTarget(null);
      setRejectReason('');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Rejection failed.');
    }
  };

  const handleVoid = async (e) => {
    e.preventDefault();
    if (!voidTarget || voidReason.trim().length < 3) {
      toast.error('Please enter a valid void reason.');
      return;
    }
    try {
      await expensesApi.voidExpense(voidTarget.id, voidReason.trim());
      toast.success('Expense voided with audit log.');
      setVoidTarget(null);
      setVoidReason('');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not void expense.');
    }
  };

  const handleExportCsv = async () => {
    try {
      const blob = await expensesApi.exportCsv({
        ...(filters.search ? { search: filters.search } : {}),
        ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.from ? { from: filters.from } : {}),
        ...(filters.to ? { to: filters.to } : {}),
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `expenses-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Expense CSV exported.');
    } catch (err) {
      toast.error('Failed to export expenses.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expense Management"
        subtitle="Track restaurant operating expenses, attach receipts, manage approvals, and export records in LKR."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={handleExportCsv}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
            {canCreate && (
              <>
                <Button variant="secondary" onClick={() => setCategoryModalOpen(true)}>
                  <FolderPlus className="h-4 w-4" /> New Category
                </Button>
                <Button onClick={openCreateModal}>
                  <Plus className="h-4 w-4" /> Record Expense
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Approved Expenses</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{formatLkr(summary.approvedTotal)}</p>
          <p className="mt-0.5 text-xs text-slate-400">Included in P&amp;L Operating Costs</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Pending Approval</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{formatLkr(summary.pendingTotal)}</p>
          <p className="mt-0.5 text-xs text-slate-400">Awaiting manager/accountant review</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Rejected</p>
          <p className="mt-1 text-2xl font-bold text-rose-600">{formatLkr(summary.rejectedTotal)}</p>
          <p className="mt-0.5 text-xs text-slate-400">Can be edited and resubmitted</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Voided</p>
          <p className="mt-1 text-2xl font-bold text-slate-600">{formatLkr(summary.voidedTotal)}</p>
          <p className="mt-0.5 text-xs text-slate-400">Retained for audit compliance</p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search title, ref, notes..."
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
          <Select
            value={filters.categoryId}
            onChange={(e) => setFilters((f) => ({ ...f, categoryId: e.target.value, page: 1 }))}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="VOIDED">Voided</option>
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

      {/* Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : expenses.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No expense records found"
            description="Record operational expenses like rent, utilities, salaries, or maintenance to track profitability."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Receipt</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-700">
                      {exp.expenseDate.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {exp.category?.name}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{exp.title}</p>
                      {exp.referenceNo && <p className="text-xs text-slate-400">Ref: {exp.referenceNo}</p>}
                      {exp.rejectionReason && <p className="text-xs text-rose-600">Rejected: {exp.rejectionReason}</p>}
                      {exp.voidReason && <p className="text-xs text-slate-500">Voided: {exp.voidReason}</p>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">{exp.paymentMethod}</td>
                    <td className="px-4 py-3">
                      {exp.receiptUrl ? (
                        <a
                          href={`${API_ORIGIN}${exp.receiptUrl}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" /> View
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS_BADGE[exp.status] || 'neutral'}>{exp.status}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                      {formatLkr(exp.amount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canApprove && exp.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              title="Approve"
                              onClick={() => handleApprove(exp)}
                              className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Reject"
                              onClick={() => {
                                setRejectTarget(exp);
                                setRejectReason('');
                              }}
                              className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        {canEdit && (exp.status === 'PENDING' || exp.status === 'REJECTED') && (
                          <button
                            type="button"
                            title="Edit"
                            onClick={() => openEditModal(exp)}
                            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                        )}
                        {canVoid && exp.status !== 'VOIDED' && (
                          <button
                            type="button"
                            title="Void Expense"
                            onClick={() => {
                              setVoidTarget(exp);
                              setVoidReason('');
                            }}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Ban className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={pagination.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Create / Edit Expense Modal */}
      <Modal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title={editingExpense ? 'Edit Expense' : 'Record New Expense'}
      >
        <form onSubmit={handleSaveExpense} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Category *</label>
              <Select
                value={form.categoryId}
                onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
                required
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Expense Date *</label>
              <Input
                type="date"
                value={form.expenseDate}
                onChange={(e) => setForm((f) => ({ ...f, expenseDate: e.target.value }))}
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Title / Description *</label>
            <Input
              placeholder="e.g., December CEB Electricity Bill"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Amount (LKR) *</label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Payment Method</label>
              <Select
                value={form.paymentMethod}
                onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))}
              >
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Reference / Invoice No.</label>
            <Input
              placeholder="Optional invoice or bank slip reference"
              value={form.referenceNo}
              onChange={(e) => setForm((f) => ({ ...f, referenceNo: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Attach Receipt (JPG, PNG, WEBP, PDF)</label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-3 text-xs text-slate-600 hover:bg-slate-50">
              <Upload className="h-4 w-4 text-slate-400" />
              <span>{form.receiptFileName || 'Click to upload receipt (max 4 MB)'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={handleReceiptChange} />
            </label>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 p-2.5 text-sm focus:border-brand-500 focus:outline-none"
              placeholder="Optional notes..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setExpenseModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingExpense ? 'Update Expense' : 'Submit Expense'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* New Category Modal */}
      <Modal open={categoryModalOpen} onClose={() => setCategoryModalOpen(false)} title="Add Expense Category">
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Category Name *</label>
            <Input
              placeholder="e.g., Marketing & Promotions"
              value={catForm.name}
              onChange={(e) => setCatForm((c) => ({ ...c, name: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Description</label>
            <Input
              placeholder="Optional description"
              value={catForm.description}
              onChange={(e) => setCatForm((c) => ({ ...c, description: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCategoryModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Category</Button>
          </div>
        </form>
      </Modal>

      {/* Reject Modal */}
      <Modal open={!!rejectTarget} onClose={() => setRejectTarget(null)} title="Reject Expense">
        <form onSubmit={handleReject} className="space-y-4">
          <p className="text-sm text-slate-600">
            Rejecting <strong>{rejectTarget?.title}</strong> ({formatLkr(rejectTarget?.amount)}).
          </p>
          <Input
            placeholder="Reason for rejection *"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger">
              Confirm Reject
            </Button>
          </div>
        </form>
      </Modal>

      {/* Void Modal */}
      <Modal open={!!voidTarget} onClose={() => setVoidTarget(null)} title="Void Expense Record">
        <form onSubmit={handleVoid} className="space-y-4">
          <p className="text-sm text-slate-600">
            Voiding <strong>{voidTarget?.title}</strong> removes it from operating expenses while preserving the financial audit trail.
          </p>
          <Input
            placeholder="Authorized void reason *"
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setVoidTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger">
              Void Expense
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
