import { useState } from 'react';
import { Printer, Receipt, FileText } from 'lucide-react';
import { Button, Modal, Badge } from '../ui';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

export function ReceiptPrintModal({ open, onClose, receiptData }) {
  const [layout, setLayout] = useState('THERMAL'); // THERMAL (80mm) | A4

  if (!receiptData?.order) return null;

  const { restaurant, order } = receiptData;
  const symbol = restaurant?.currencySymbol || 'Rs.';
  const latestReceiptNo =
    order.payments?.length > 0
      ? order.payments[order.payments.length - 1].receiptNumber
      : `INV-${order.orderNumber}`;
  const methodSummary =
    order.payments?.length > 0
      ? order.payments.map((p) => p.methodLabel).join(', ')
      : 'UNPAID';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Receipt & Tax Invoice"
      description={`Switch between 80mm Thermal Receipt and Standard A4 Invoice`}
      maxWidth={layout === 'A4' ? 'max-w-3xl' : 'max-w-md'}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 print:hidden">
          <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-50">
            <button
              type="button"
              onClick={() => setLayout('THERMAL')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                layout === 'THERMAL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              80mm Thermal
            </button>
            <button
              type="button"
              onClick={() => setLayout('A4')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                layout === 'A4' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              A4 Invoice
            </button>
          </div>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="w-4 h-4" />
            Print {layout === 'THERMAL' ? 'Receipt' : 'A4 Invoice'}
          </Button>
        </div>

        {layout === 'THERMAL' ? (
          /* 80mm Thermal Printer Layout */
          <div className="mx-auto max-w-[320px] p-4 bg-white border-2 border-dashed border-slate-300 rounded-xl font-mono text-[11px] text-slate-900 space-y-3">
            <div className="text-center border-b border-dashed border-slate-300 pb-2.5 space-y-0.5">
              <p className="text-sm font-bold uppercase">{restaurant?.name}</p>
              {restaurant?.address && <p>{restaurant.address}</p>}
              {restaurant?.phone && <p>Tel: {restaurant.phone}</p>}
              {restaurant?.email && <p>{restaurant.email}</p>}
            </div>

            <div className="space-y-0.5 border-b border-dashed border-slate-300 pb-2">
              <div className="flex justify-between"><span>Receipt #:</span><span className="font-bold">{latestReceiptNo}</span></div>
              <div className="flex justify-between"><span>Order #:</span><span>{order.orderNumber}</span></div>
              <div className="flex justify-between"><span>Date/Time:</span><span>{formatDateTime(order.createdAt)}</span></div>
              <div className="flex justify-between">
                <span>Table/Type:</span>
                <span>{order.tableNumber ? `Table ${order.tableNumber}` : order.orderType}</span>
              </div>
              <div className="flex justify-between"><span>Status:</span><span className="font-bold">{order.paymentStatus}</span></div>
            </div>

            <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-2">
              {order.items.map((it) => (
                <div key={it.id} className="space-y-0.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">
                      {it.quantity}x {it.name} {it.variantName ? `(${it.variantName})` : ''}
                    </span>
                    <span>{formatCurrency(it.lineTotal, symbol)}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 pl-3">
                    @ {formatCurrency(it.unitPrice, symbol)} each
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-300 pb-2">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(order.subtotal, symbol)}</span></div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between">
                  <span>Discount {order.discountCode ? `(${order.discountCode})` : ''}</span>
                  <span>-{formatCurrency(order.discountAmount, symbol)}</span>
                </div>
              )}
              {order.serviceCharge > 0 && (
                <div className="flex justify-between"><span>Service Charge</span><span>{formatCurrency(order.serviceCharge, symbol)}</span></div>
              )}
              <div className="flex justify-between"><span>Tax</span><span>{formatCurrency(order.taxAmount, symbol)}</span></div>
              <div className="flex justify-between text-xs font-bold pt-1 border-t border-dashed border-slate-300">
                <span>FINAL TOTAL</span>
                <span>{formatCurrency(order.totalAmount, symbol)}</span>
              </div>
            </div>

            <div className="space-y-0.5 text-[10px]">
              <div className="flex justify-between"><span>Payment Method:</span><span>{methodSummary}</span></div>
              <div className="flex justify-between"><span>Paid:</span><span>{formatCurrency(order.netPaid, symbol)}</span></div>
              {order.balanceDue > 0 && (
                <div className="flex justify-between font-bold"><span>Balance Due:</span><span>{formatCurrency(order.balanceDue, symbol)}</span></div>
              )}
            </div>

            <p className="text-center pt-2 border-t border-dashed border-slate-300 text-[10px]">
              {restaurant?.receiptFooter || 'Thank you for dining with us!'}
            </p>
          </div>
        ) : (
          /* Standard A4 Tax Invoice Layout */
          <div className="p-8 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 space-y-6">
            <div className="flex items-start justify-between border-b border-slate-200 pb-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{restaurant?.name}</h2>
                {restaurant?.address && <p className="text-slate-500 mt-0.5">{restaurant.address}</p>}
                <p className="text-slate-500">
                  {[restaurant?.phone, restaurant?.email].filter(Boolean).join(' • ')}
                </p>
              </div>
              <div className="text-right">
                <p className="text-base font-bold uppercase tracking-wider text-brand-700">TAX INVOICE</p>
                <p className="font-semibold text-slate-900 mt-1">Receipt #: {latestReceiptNo}</p>
                <p className="text-slate-500">Order #: {order.orderNumber}</p>
                <div className="mt-1.5">
                  <Badge variant={order.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                    {order.paymentStatus}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl">
              <div>
                <p className="text-slate-400">Date & Time (Asia/Colombo)</p>
                <p className="font-semibold text-slate-900 mt-0.5">{formatDateTime(order.createdAt)}</p>
              </div>
              <div>
                <p className="text-slate-400">Table / Order Type</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {order.tableNumber ? `Table ${order.tableNumber} (${order.orderType})` : order.orderType}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Payment Method</p>
                <p className="font-semibold text-slate-900 mt-0.5">{methodSummary}</p>
              </div>
            </div>

            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2">Item Description</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Unit Price</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((it) => (
                  <tr key={it.id}>
                    <td className="py-2.5 font-medium text-slate-900">
                      {it.name} {it.variantName ? `(${it.variantName})` : ''}
                      {it.modifiers?.length > 0 && (
                        <p className="text-[11px] text-slate-500">+ {it.modifiers.join(', ')}</p>
                      )}
                    </td>
                    <td className="py-2.5 text-center">{it.quantity}</td>
                    <td className="py-2.5 text-right">{formatCurrency(it.unitPrice, symbol)}</td>
                    <td className="py-2.5 text-right font-semibold">{formatCurrency(it.lineTotal, symbol)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end">
              <div className="w-64 space-y-1.5 text-xs">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(order.subtotal, symbol)}</span></div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span><span>-{formatCurrency(order.discountAmount, symbol)}</span>
                  </div>
                )}
                {order.serviceCharge > 0 && (
                  <div className="flex justify-between"><span>Service Charge</span><span>{formatCurrency(order.serviceCharge, symbol)}</span></div>
                )}
                <div className="flex justify-between"><span>Tax</span><span>{formatCurrency(order.taxAmount, symbol)}</span></div>
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Final Amount</span><span>{formatCurrency(order.totalAmount, symbol)}</span>
                </div>
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Amount Paid</span><span>{formatCurrency(order.netPaid, symbol)}</span>
                </div>
                {order.balanceDue > 0 && (
                  <div className="flex justify-between text-rose-600 font-bold">
                    <span>Balance Due</span><span>{formatCurrency(order.balanceDue, symbol)}</span>
                  </div>
                )}
              </div>
            </div>

            <p className="text-center text-slate-400 pt-4 border-t border-slate-100">
              {restaurant?.receiptFooter || 'Thank you for dining with us!'}
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}
