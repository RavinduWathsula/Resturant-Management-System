import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Send,
  Utensils,
  Armchair,
} from 'lucide-react';
import { menuApi, ordersApi, tablesApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import {
  Button,
  Badge,
  Card,
  CardHeader,
  Input,
  Select,
  SearchBar,
  Modal,
  PageContainer,
  PageHeader,
  LoadingSkeleton,
} from '../../components/ui';
import { formatCurrency } from '../../utils/formatters';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(
  /\/api\/v1\/?$/,
  ''
);

function resolveMenuImageUrl(url) {
  if (!url) return null;
  return url.startsWith('http') || url.startsWith('data:') ? url : `${API_ORIGIN}${url}`;
}

const ORDER_TYPES = [
  { id: 'DINE_IN', label: 'Dine-In' },
  { id: 'TAKEAWAY', label: 'Takeaway' },
  { id: 'DELIVERY', label: 'Delivery' },
  { id: 'PICKUP', label: 'Pickup' },
];

export function NewOrderPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const addToOrderId = searchParams.get('orderId');
  const presetTableId = searchParams.get('tableId') || '';

  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);

  const [orderType, setOrderType] = useState('DINE_IN');
  const [tableId, setTableId] = useState(presetTableId);
  const [orderNotes, setOrderNotes] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [search, setSearch] = useState('');

  // Cart & Idempotency key (prevents accidental double-submit)
  const [cart, setCart] = useState([]);
  const [clientRequestId, setClientRequestId] = useState(
    () => `REQ-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  const [submitting, setSubmitting] = useState(false);

  // Customize Item Modal (variants, modifiers, special instructions)
  const [customItem, setCustomItem] = useState(null);
  const [pickedVariantId, setPickedVariantId] = useState('');
  const [pickedModifierIds, setPickedModifierIds] = useState([]);
  const [pickedQty, setPickedQty] = useState(1);
  const [pickedNotes, setPickedNotes] = useState('');

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, itemRes, tblRes] = await Promise.all([
        menuApi.listCategories(),
        menuApi.listItems({}),
        tablesApi.list(),
      ]);
      setCategories(catRes.data || []);
      setMenuItems(itemRes.data || []);
      setTables((tblRes.data || []).filter((t) => t.status !== 'OUT_OF_SERVICE'));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load menu catalog'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const filteredMenu = useMemo(() => {
    return menuItems.filter((item) => {
      if (activeCategory && String(item.categoryId) !== String(activeCategory)) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          (item.foodId || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [menuItems, activeCategory, search]);

  const openItemCustomize = (item) => {
    if (!item.isAvailable || item.isSoldOut) {
      toast.error(`"${item.name}" is currently unavailable or sold out.`);
      return;
    }
    const defaultVariant = item.variants?.find((v) => v.isDefault) || item.variants?.[0] || null;
    setCustomItem(item);
    setPickedVariantId(defaultVariant ? String(defaultVariant.id) : '');
    setPickedModifierIds([]);
    setPickedQty(1);
    setPickedNotes('');
  };

  const addToCart = () => {
    if (!customItem) return;
    const variant = customItem.variants?.find((v) => String(v.id) === String(pickedVariantId)) || null;
    const modifiers = (customItem.modifiers || []).filter((m) => pickedModifierIds.includes(m.id));

    const baseUnit = variant ? Number(variant.price) : Number(customItem.basePrice);
    const modSum = modifiers.reduce((s, m) => s + Number(m.priceDelta), 0);
    const unitPrice = Number((baseUnit + modSum).toFixed(2));

    setCart((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        menuItemId: customItem.id,
        name: customItem.name,
        variantId: variant?.id || null,
        variantName: variant?.name || null,
        modifierIds: modifiers.map((m) => m.id),
        modifierNames: modifiers.map((m) => m.name),
        unitPrice,
        quantity: Math.max(1, Number(pickedQty) || 1),
        notes: pickedNotes.trim() || null,
      },
    ]);
    setCustomItem(null);
  };

  const updateCartQty = (key, delta) => {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const cartTotals = useMemo(() => {
    const subtotal = cart.reduce((sum, c) => sum + c.unitPrice * c.quantity, 0);
    const serviceCharge = orderType === 'DINE_IN' ? Number((subtotal * 0.1).toFixed(2)) : 0;
    const taxAmount = Number(((subtotal + serviceCharge) * 0.18).toFixed(2));
    const total = Number((subtotal + serviceCharge + taxAmount).toFixed(2));
    return { subtotal, serviceCharge, taxAmount, total };
  }, [cart, orderType]);

  const handleSubmitOrder = async () => {
    if (cart.length === 0) {
      toast.error('Add at least one food item to submit.');
      return;
    }
    if (!addToOrderId && orderType === 'DINE_IN' && !tableId) {
      toast.error('Please select a table for Dine-In orders.');
      return;
    }

    setSubmitting(true);
    try {
      const itemsPayload = cart.map((c) => ({
        menuItemId: c.menuItemId,
        variantId: c.variantId,
        modifierIds: c.modifierIds,
        quantity: c.quantity,
        notes: c.notes,
      }));

      if (addToOrderId) {
        await ordersApi.addItems(Number(addToOrderId), itemsPayload);
        toast.success('Additional items sent to kitchen!');
        navigate('/orders');
      } else {
        const res = await ordersApi.create({
          clientRequestId,
          orderType,
          tableId: orderType === 'DINE_IN' && tableId ? Number(tableId) : null,
          notes: orderNotes.trim() || null,
          items: itemsPayload,
        });
        toast.success(`Order ${res.data.orderNumber} submitted to kitchen!`);
        setClientRequestId(`REQ-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
        navigate('/orders');
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title={addToOrderId ? `Add Items to Order #${addToOrderId}` : 'New Order'}
        subtitle="Select table, order type, customize dishes with variants & modifiers, and dispatch to kitchen."
      />

      {/* Order Type & Table Bar */}
      {!addToOrderId && (
        <Card className="p-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-5 space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Order Type</label>
              <div className="grid grid-cols-4 gap-1.5">
                {ORDER_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setOrderType(t.id)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border transition ${
                      orderType === t.id
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {orderType === 'DINE_IN' && (
              <div className="lg:col-span-4">
                <Select
                  label="Select Table (Available or Occupied)"
                  required
                  value={tableId}
                  onChange={(e) => setTableId(e.target.value)}
                >
                  <option value="">Choose table...</option>
                  {tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.tableNumber} — {t.sectionName} ({t.capacity} seats • {t.status})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className={orderType === 'DINE_IN' ? 'lg:col-span-3' : 'lg:col-span-7'}>
              <Input
                label="Order Notes"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="VIP guest, allergy note..."
              />
            </div>
          </div>
        </Card>
      )}

      {/* Split Visual Ordering Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Categories + Menu Grid */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search food items..."
              className="flex-1"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveCategory('')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                activeCategory === ''
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              All Menu
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(String(cat.id))}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  String(activeCategory) === String(cat.id)
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {loading ? (
            <Card className="p-6">
              <LoadingSkeleton rows={5} />
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredMenu.map((item) => {
                const blocked = !item.isAvailable || item.isSoldOut;
                const imgSrc = resolveMenuImageUrl(item.imageUrl);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={blocked}
                    onClick={() => openItemCustomize(item)}
                    className={`group text-left rounded-2xl border bg-white overflow-hidden transition flex flex-col justify-between ${
                      blocked
                        ? 'opacity-50 cursor-not-allowed border-slate-200'
                        : 'border-slate-200 hover:border-brand-400 hover:shadow-md'
                    }`}
                  >
                    <div className="w-full">
                      <div className="relative h-32 w-full bg-slate-100 overflow-hidden flex items-center justify-center">
                        {imgSrc ? (
                          <img
                            src={imgSrc}
                            alt={item.name}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <Utensils className="w-8 h-8 text-slate-300" />
                        )}
                        <div className="absolute top-2 left-2 flex items-center gap-1">
                          {item.isVeg && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-600/90 text-white text-[10px] font-bold uppercase">
                              Veg
                            </span>
                          )}
                        </div>
                        {item.isSoldOut && (
                          <div className="absolute top-2 right-2">
                            <Badge variant="danger">Sold Out</Badge>
                          </div>
                        )}
                      </div>

                      <div className="p-3.5 pb-2">
                        <p className="text-sm font-bold text-slate-900 leading-snug line-clamp-1">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 min-h-[2rem]">
                          {item.description || item.categoryName}
                        </p>
                      </div>
                    </div>

                    <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-100 flex items-center justify-between w-full">
                      <span className="text-sm font-bold text-brand-700">
                        {formatCurrency(item.basePrice, 'Rs.')}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-50 group-hover:bg-brand-600 text-brand-700 group-hover:text-white text-xs font-semibold transition">
                        <Plus className="w-3.5 h-3.5" /> Add
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Order Cart Review */}
        <Card className="lg:col-span-4 flex flex-col h-fit sticky top-20">
          <CardHeader
            title="Order Review"
            subtitle={`${cart.reduce((s, c) => s + c.quantity, 0)} item(s) in cart`}
            action={<ShoppingCart className="w-4 h-4 text-brand-600" />}
          />
          <div className="p-4 space-y-3 max-h-[420px] overflow-y-auto">
            {cart.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400 space-y-2">
                <Utensils className="w-8 h-8 mx-auto text-slate-300" />
                <p>Click any menu item on the left to build this order.</p>
              </div>
            ) : (
              cart.map((c) => (
                <div
                  key={c.key}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {c.name} {c.variantName ? `(${c.variantName})` : ''}
                      </p>
                      {c.modifierNames.length > 0 && (
                        <p className="text-[11px] text-brand-700">+ {c.modifierNames.join(', ')}</p>
                      )}
                      {c.notes && <p className="text-[11px] text-slate-500 italic">“{c.notes}”</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCart((prev) => prev.filter((x) => x.key !== c.key))}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-1.5 py-0.5">
                      <button
                        type="button"
                        onClick={() => updateCartQty(c.key, -1)}
                        className="p-0.5 text-slate-600 hover:text-slate-900"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-bold text-slate-900 px-1">{c.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(c.key, 1)}
                        className="p-0.5 text-slate-600 hover:text-slate-900"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="font-bold text-slate-900">
                      {formatCurrency(c.unitPrice * c.quantity, 'Rs.')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-4 border-t border-slate-200 space-y-2 text-xs bg-slate-50/60">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(cartTotals.subtotal, 'Rs.')}</span>
            </div>
            {orderType === 'DINE_IN' && !addToOrderId && (
              <div className="flex justify-between text-slate-600">
                <span>Est. Service Charge (10%)</span>
                <span>{formatCurrency(cartTotals.serviceCharge, 'Rs.')}</span>
              </div>
            )}
            {!addToOrderId && (
              <div className="flex justify-between text-slate-600">
                <span>Est. VAT (18%)</span>
                <span>{formatCurrency(cartTotals.taxAmount, 'Rs.')}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
              <span>Estimated Total</span>
              <span>{formatCurrency(addToOrderId ? cartTotals.subtotal : cartTotals.total, 'Rs.')}</span>
            </div>
            <Button
              className="w-full mt-3"
              loading={submitting}
              disabled={cart.length === 0}
              onClick={handleSubmitOrder}
            >
              <Send className="w-4 h-4" />
              {addToOrderId ? 'Send Additional Items' : 'Submit Order to Kitchen'}
            </Button>
          </div>
        </Card>
      </div>

      {/* Customize Variant / Modifier / Instructions Modal */}
      <Modal
        open={Boolean(customItem)}
        onClose={() => setCustomItem(null)}
        title={customItem?.name || ''}
        description={customItem?.description || 'Customize portion, modifiers, and kitchen notes.'}
      >
        {customItem && (
          <div className="space-y-4">
            {customItem.variants?.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">Select Portion / Variant</p>
                <div className="grid grid-cols-2 gap-2">
                  {customItem.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setPickedVariantId(String(v.id))}
                      className={`p-2.5 rounded-xl border text-left text-xs transition ${
                        String(pickedVariantId) === String(v.id)
                          ? 'border-brand-600 bg-brand-50 text-brand-900 font-semibold'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <p>{v.name}</p>
                      <p className="font-bold mt-0.5">{formatCurrency(v.price, 'Rs.')}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {customItem.modifiers?.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">Extra Toppings & Modifiers</p>
                <div className="space-y-1.5">
                  {customItem.modifiers.map((m) => {
                    const checked = pickedModifierIds.includes(m.id);
                    return (
                      <label
                        key={m.id}
                        className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 text-xs cursor-pointer hover:bg-slate-50"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setPickedModifierIds((prev) =>
                                checked ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                              )
                            }
                          />
                          <span>{m.name}</span>
                        </span>
                        <span className="font-semibold text-slate-700">
                          +{formatCurrency(m.priceDelta, 'Rs.')}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <Input
                label="Quantity"
                type="number"
                min="1"
                max="99"
                value={pickedQty}
                onChange={(e) => setPickedQty(e.target.value)}
              />
              <div className="col-span-2">
                <Input
                  label="Special Instructions"
                  value={pickedNotes}
                  onChange={(e) => setPickedNotes(e.target.value)}
                  placeholder="Less oil, no onion, extra spicy..."
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="secondary" onClick={() => setCustomItem(null)}>
                Cancel
              </Button>
              <Button onClick={addToCart}>
                <Plus className="w-4 h-4" />
                Add to Order
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </PageContainer>
  );
}
