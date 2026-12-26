import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CreditCard,
  Printer,
  Plus,
  Trash2,
  Percent,
  Wallet,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { ordersApi, posApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  Badge,
  StatusBadge,
  Card,
  CardHeader,
  Input,
  Select,
  SearchBar,
  PageContainer,
  PageHeader,
  LoadingSkeleton,
  EmptyState,
  ErrorBanner,
} from '../../components/ui';
import { ReceiptPrintModal } from '../../components/pos/ReceiptPrintModal';
import { formatCurrency } from '../../utils/formatters';

const PAYMENT_METHODS = [
  { id: 'CASH', label: 'Cash' },
  { id: 'CARD', label: 'Card' },
  { id: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { id: 'QR_LANKAQR', label: 'LankaQR' },
  { id: 'MOBILE_WALLET', label: 'Mobile Wallet' },
  { id: 'OTHER', label: 'Other' },
];

export function PosPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const initialOrderId = searchParams.get('orderId') ? Number(searchParams.get('orderId')) : null;
  const { hasPermission } = useAuth();
  const canCollect = hasPermission('payments.create');
  const canBill = hasPermission('pos.create');

  const [config, setConfig] = useState(null);
  const [orders, setOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState(initialOrderId);
  const [receiptData, setReceiptData] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Discount / Tax adjustments
  const [discountId, setDiscountId] = useState('');
  const [customDiscType, setCustomDiscType] = useState('');
  const [customDiscValue, setCustomDiscValue] = useState('');

  // Multi-method / Split payment legs
  const [paymentLegs, setPaymentLegs] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);

  const loadPos = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cfgRes, ordRes] = await Promise.all([
        posApi.config(),
        ordersApi.list({ status: 'ACTIVE', search: search.trim() || undefined, limit: 40 }),
      ]);
      setConfig(cfgRes.data);
      const list = ordRes.data || [];
      setOrders(list);
      if (list.length > 0 && !selectedOrderId) {
        setSelectedOrderId(list[0].id);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load POS terminal'));
    } finally {
      setLoading(false);
    }
  }, [search, selectedOrderId]);

  useEffect(() => {
    const t = setTimeout(loadPos, 200);
    return () => clearTimeout(t);
  }, [loadPos]);

  const loadOrderBill = useCallback(async (orderId) => {
    if (!orderId) return;
    try {
      const res = await posApi.receipt(orderId);
      setReceiptData(res.data);
      const bal = res.data?.order?.balanceDue ?? 0;
      setPaymentLegs(
        bal > 0
          ? [
              {
                clientPaymentId: `PAY-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                method: 'CASH',
                methodLabel: '',
                amount: String(bal.toFixed(2)),
                amountTendered: String(bal.toFixed(2)),
                referenceNumber: '',
              },
            ]
          : []
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }, [toast]);

  useEffect(() => {
    if (selectedOrderId) loadOrderBill(selectedOrderId);
  }, [selectedOrderId, loadOrderBill]);

  const symbol = config?.restaurant?.currencySymbol || 'Rs.';
  const activeOrder = receiptData?.order || null;

  const handleApplyDiscount = async () => {
    if (!selectedOrderId) return;
    setProcessing(true);
    try {
      const res = await posApi.adjustBill(selectedOrderId, {
        ...(discountId ? { discountId: Number(discountId) } : {}),
        ...(customDiscType && customDiscValue
          ? { customDiscountType: customDiscType, customDiscountValue: Number(customDiscValue) }
          : {}),
      });
      setReceiptData(res.data);
      const bal = res.data?.order?.balanceDue ?? 0;
      if (bal > 0 && paymentLegs.length === 1) {
        setPaymentLegs([{ ...paymentLegs[0], amount: bal.toFixed(2), amountTendered: bal.toFixed(2) }]);
      }
      toast.success('Bill totals recalculated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setProcessing(false);
    }
  };

  const addSplitLeg = () => {
    const remaining = Math.max(
      0,
      Number(activeOrder?.balanceDue || 0) -
        paymentLegs.reduce((s, l) => s + Number(l.amount || 0), 0)
    );
    setPaymentLegs((prev) => [
      ...prev,
      {
        clientPaymentId: `PAY-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        method: 'CARD',
        methodLabel: '',
        amount: remaining.toFixed(2),
        amountTendered: remaining.toFixed(2),
        referenceNumber: '',
      },
    ]);
  };

  const handleCollectPayment = async () => {
    if (!selectedOrderId || paymentLegs.length === 0) return;
    setProcessing(true);
    try {
      const payload = {
        orderId: selectedOrderId,
        payments: paymentLegs.map((l) => ({
          clientPaymentId: l.clientPaymentId,
          method: l.method,
          methodLabel: l.method === 'OTHER' && l.methodLabel.trim() ? l.methodLabel.trim() : null,
          amount: Number(l.amount),
          amountTendered: l.method === 'CASH' ? Number(l.amountTendered || l.amount) : null,
          referenceNumber: l.referenceNumber.trim() || null,
        })),
      };
      const res = await posApi.recordPayments(payload);
      setReceiptData(res.data);
      toast.success(
        res.data.order.paymentStatus === 'PAID'
          ? 'Order fully settled! Ready to print receipt.'
          : 'Partial payment recorded.'
      );
      if (res.data.order.paymentStatus === 'PAID') {
        setPrintOpen(true);
      }
      loadPos();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setProcessing(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="POS & Billing Terminal"
        subtitle="Decimal-safe LKR billing, authorized discounts, split & partial payments, and thermal/A4 receipts."
        actions={
          <div className="flex items-center gap-2">
            {config?.openCashSession ? (
              <Badge variant="success">
                <Wallet className="w-3.5 h-3.5 mr-1" />
                Cash Session #{config.openCashSession.id} Open
              </Badge>
            ) : (
              <Link to="/cash-sessions">
                <Badge variant="warning">
                  <AlertCircle className="w-3.5 h-3.5 mr-1" />
                  No Open Cash Session
                </Badge>
              </Link>
            )}
            <Link to="/payments">
              <Button size="sm" variant="secondary">Payment History</Button>
            </Link>
          </div>
        }
      />

      {error && <ErrorBanner message={error} onRetry={loadPos} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Active Orders List */}
        <Card className="lg:col-span-4 p-4 space-y-3 h-fit">
          <SearchBar value={search} onChange={setSearch} placeholder="Search order # or table..." />
          {loading ? (
            <LoadingSkeleton rows={5} />
          ) : orders.length === 0 ? (
            <EmptyState title="No active unpaid orders" description="Orders submitted by waiters appear here automatically." />
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {orders.map((o) => {
                const selected = o.id === selectedOrderId;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setSelectedOrderId(o.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition ${
                      selected
                        ? 'bg-brand-50/70 border-brand-400 shadow-xs'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900">{o.orderNumber}</span>
                      <StatusBadge status={o.paymentStatus} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                      <span>{o.tableNumber ? `Table ${o.tableNumber}` : o.orderType}</span>
                      <span className="font-bold text-slate-900">{formatCurrency(o.totalAmount, symbol)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* Right: Active Bill Review & Multi-Method Settlement */}
        <div className="lg:col-span-8 space-y-5">
          {!activeOrder ? (
            <Card>
              <EmptyState title="Select an order" description="Choose an active order on the left to review its bill and process payment." />
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader
                  title={`Bill — ${activeOrder.orderNumber}`}
                  subtitle={`${activeOrder.tableNumber ? `Table ${activeOrder.tableNumber}` : activeOrder.orderType} • Waiter: ${activeOrder.waiterName}`}
                  action={
                    <div className="flex items-center gap-2">
                      {activeOrder.paymentStatus !== 'PAID' && (
                        <Link to={`/orders/new?orderId=${activeOrder.id}`}>
                          <Button size="xs" variant="secondary">+ Add Items</Button>
                        </Link>
                      )}
                      <Button size="xs" variant="secondary" onClick={() => setPrintOpen(true)}>
                        <Printer className="w-3.5 h-3.5" />
                        Print Receipt / A4
                      </Button>
                    </div>
                  }
                />

                <div className="p-5 space-y-4">
                  {/* Line Items */}
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
                    {activeOrder.items.map((it) => (
                      <div key={it.id} className="px-4 py-2.5 flex items-center justify-between bg-white">
                        <div>
                          <span className="font-semibold text-slate-900">
                            {it.quantity}× {it.name} {it.variantName ? `(${it.variantName})` : ''}
                          </span>
                          <span className="text-slate-400 ml-2">@ {formatCurrency(it.unitPrice, symbol)}</span>
                        </div>
                        <span className="font-bold text-slate-900">{formatCurrency(it.lineTotal, symbol)}</span>
                      </div>
                    ))}
                  </div>

                  {/* Authorized Discount Bar */}
                  {canBill && activeOrder.paymentStatus !== 'PAID' && (
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-4">
                        <Select
                          label="Promo Discount"
                          value={discountId}
                          onChange={(e) => {
                            setDiscountId(e.target.value);
                            setCustomDiscType('');
                          }}
                        >
                          <option value="">None</option>
                          {(config?.discounts || []).map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.code} — {d.type === 'PERCENTAGE' ? `${d.value}%` : formatCurrency(d.value, symbol)}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="sm:col-span-3">
                        <Select
                          label="Custom Discount"
                          value={customDiscType}
                          onChange={(e) => {
                            setCustomDiscType(e.target.value);
                            setDiscountId('');
                          }}
                        >
                          <option value="">None</option>
                          <option value="PERCENTAGE">% Off</option>
                          <option value="FIXED_AMOUNT">Fixed LKR</option>
                        </Select>
                      </div>
                      <div className="sm:col-span-3">
                        <Input
                          label="Value"
                          type="number"
                          min="0"
                          step="0.01"
                          disabled={!customDiscType}
                          value={customDiscValue}
                          onChange={(e) => setCustomDiscValue(e.target.value)}
                          placeholder="0"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Button size="sm" variant="secondary" className="w-full" onClick={handleApplyDiscount} loading={processing}>
                          <Percent className="w-3.5 h-3.5" /> Apply
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Financial Summary */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span>{formatCurrency(activeOrder.subtotal, symbol)}</span>
                    </div>
                    {activeOrder.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700 font-medium">
                        <span>Discount</span>
                        <span>-{formatCurrency(activeOrder.discountAmount, symbol)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600">
                      <span>Service Charge</span>
                      <span>{formatCurrency(activeOrder.serviceCharge, symbol)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Tax (VAT)</span>
                      <span>{formatCurrency(activeOrder.taxAmount, symbol)}</span>
                    </div>
                    <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                      <span>Final Total</span>
                      <span>{formatCurrency(activeOrder.totalAmount, symbol)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Paid So Far</span>
                      <span>{formatCurrency(activeOrder.netPaid, symbol)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-brand-700">
                      <span>Balance Due</span>
                      <span>{formatCurrency(activeOrder.balanceDue, symbol)}</span>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Payment Settlement Panel (Full, Partial, or Split Multi-Method) */}
              {canCollect && activeOrder.balanceDue > 0 && (
                <Card>
                  <CardHeader
                    title="Collect Payment (Full / Split / Partial)"
                    subtitle="Add multiple payment rows for split Cash + Card + Bank Transfer settlements"
                    action={
                      <Button size="xs" variant="secondary" onClick={addSplitLeg}>
                        <Plus className="w-3.5 h-3.5" /> Add Split Payment
                      </Button>
                    }
                  />
                  <div className="p-5 space-y-3">
                    {paymentLegs.map((leg, idx) => {
                      const change =
                        leg.method === 'CASH'
                          ? Math.max(0, Number(leg.amountTendered || 0) - Number(leg.amount || 0))
                          : 0;
                      return (
                        <div
                          key={leg.clientPaymentId}
                          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                        >
                          <div className="sm:col-span-3">
                            <Select
                              label="Method"
                              value={leg.method}
                              onChange={(e) => {
                                const next = [...paymentLegs];
                                next[idx] = { ...next[idx], method: e.target.value };
                                setPaymentLegs(next);
                              }}
                            >
                              {PAYMENT_METHODS.map((m) => (
                                <option key={m.id} value={m.id}>{m.label}</option>
                              ))}
                            </Select>
                          </div>
                          <div className="sm:col-span-3">
                            <Input
                              label="Amount (LKR)"
                              type="number"
                              step="0.01"
                              min="0.01"
                              value={leg.amount}
                              onChange={(e) => {
                                const next = [...paymentLegs];
                                next[idx] = { ...next[idx], amount: e.target.value };
                                setPaymentLegs(next);
                              }}
                            />
                          </div>
                          {leg.method === 'CASH' ? (
                            <div className="sm:col-span-3">
                              <Input
                                label={`Tendered (Chg: ${formatCurrency(change, symbol)})`}
                                type="number"
                                step="0.01"
                                value={leg.amountTendered}
                                onChange={(e) => {
                                  const next = [...paymentLegs];
                                  next[idx] = { ...next[idx], amountTendered: e.target.value };
                                  setPaymentLegs(next);
                                }}
                              />
                            </div>
                          ) : (
                            <div className="sm:col-span-3">
                              <Input
                                label={leg.method === 'OTHER' ? 'Method Label' : 'Ref / Auth #'}
                                value={leg.method === 'OTHER' ? leg.methodLabel : leg.referenceNumber}
                                onChange={(e) => {
                                  const next = [...paymentLegs];
                                  next[idx] =
                                    leg.method === 'OTHER'
                                      ? { ...next[idx], methodLabel: e.target.value }
                                      : { ...next[idx], referenceNumber: e.target.value };
                                  setPaymentLegs(next);
                                }}
                                placeholder={leg.method === 'OTHER' ? 'Voucher / App' : 'TXN-12345'}
                              />
                            </div>
                          )}
                          <div className="sm:col-span-3 flex justify-end">
                            {paymentLegs.length > 1 && (
                              <Button
                                size="xs"
                                variant="ghost"
                                onClick={() => setPaymentLegs(paymentLegs.filter((_, i) => i !== idx))}
                              >
                                <Trash2 className="w-4 h-4 text-rose-600" />
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    <div className="flex justify-end pt-2">
                      <Button variant="success" size="lg" loading={processing} onClick={handleCollectPayment}>
                        <CreditCard className="w-4 h-4" />
                        Record Payment ({formatCurrency(paymentLegs.reduce((s, l) => s + Number(l.amount || 0), 0), symbol)})
                      </Button>
                    </div>
                  </div>
                </Card>
              )}

              {activeOrder.paymentStatus === 'PAID' && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-emerald-900 text-sm">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    Order Fully Paid
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => setPrintOpen(true)}>
                    <Printer className="w-4 h-4" /> Reprint Receipt
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <ReceiptPrintModal open={printOpen} onClose={() => setPrintOpen(false)} receiptData={receiptData} />
    </PageContainer>
  );
}
