import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Flame,
  Leaf,
  Minus,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { getErrorMessage } from '../../../api/axios';
import { publicMenuApi } from '../../../api/endpoints';
import { formatCurrency } from '../../../utils/formatters';
import './set-your-table.css';

const CATEGORY_PHOTOS = [
  { test: /rice|curry|kottu|ceylon|lankan/i, src: 'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&w=900&q=82' },
  { test: /burger/i, src: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=82' },
  { test: /pizza/i, src: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=900&q=82' },
  { test: /main|grill|signature|seafood|starter|short eat/i, src: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=82' },
  { test: /beverage|drink|tea|juice/i, src: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=900&q=82' },
  { test: /dessert|sweet|cake/i, src: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=900&q=82' },
];

const DEFAULT_FOOD_PHOTO =
  'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=82';
const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '');

// Curated filter tabs that intelligently match real MySQL menu categories
const EDITORIAL_TABS = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'starters', label: 'Starters', match: (cat) => /starter|short eat|appetizer|snack/i.test(cat) },
  { id: 'mains', label: 'Main Course', match: (cat) => /main|signature|grill|seafood|curry|pasta/i.test(cat) },
  { id: 'rice', label: 'Rice', match: (cat) => /rice|kottu|biryani|nasi/i.test(cat) },
  { id: 'burgers', label: 'Burgers', match: (cat) => /burger|sandwich|wrap/i.test(cat) },
  { id: 'desserts', label: 'Desserts', match: (cat) => /dessert|sweet|cake|watalappan/i.test(cat) },
  { id: 'drinks', label: 'Drinks', match: (cat) => /beverage|drink|juice|tea|coffee|mocktail|cocktail/i.test(cat) },
];

function menuItemPhoto(item) {
  if (item?.imageUrl) {
    return item.imageUrl.startsWith('http') || item.imageUrl.startsWith('data:')
      ? item.imageUrl
      : `${API_ORIGIN}${item.imageUrl}`;
  }
  const cat = item?.categoryName || '';
  return CATEGORY_PHOTOS.find(({ test }) => test.test(cat))?.src || DEFAULT_FOOD_PHOTO;
}

function itemUnitPrice(item) {
  const defaultVariant = item?.variants?.find((v) => v.isDefault);
  return Number(defaultVariant?.price ?? item?.basePrice ?? 0);
}

export function MenuShowcase() {
  const [items, setItems] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [cart, setCart] = useState({}); // { [itemId]: quantity }
  const [focusedItemId, setFocusedItemId] = useState(null);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMenu = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const itemResponse = await publicMenuApi.listItems();
      const loadedItems = itemResponse?.data || [];
      setItems(loadedItems);
      if (loadedItems.length > 0) {
        setFocusedItemId((prev) => prev ?? loadedItems[0].id);
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Please check your connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  const activeFilter = useMemo(
    () => EDITORIAL_TABS.find((t) => t.id === activeTab) || EDITORIAL_TABS[0],
    [activeTab]
  );

  const visibleItems = useMemo(() => {
    if (activeTab === 'all') return items;
    return items.filter((item) => activeFilter.match(`${item.categoryName || ''} ${item.name || ''}`));
  }, [items, activeTab, activeFilter]);

  const selectedEntries = useMemo(() => {
    return items
      .filter((item) => (cart[item.id] || 0) > 0)
      .map((item) => {
        const qty = cart[item.id];
        const unitPrice = itemUnitPrice(item);
        const lineCents = Math.round(unitPrice * 100) * qty;
        return { item, qty, unitPrice, lineTotal: lineCents / 100 };
      });
  }, [items, cart]);

  const totalCount = useMemo(
    () => selectedEntries.reduce((sum, e) => sum + e.qty, 0),
    [selectedEntries]
  );

  const totalAmount = useMemo(() => {
    const cents = selectedEntries.reduce((sum, e) => sum + Math.round(e.unitPrice * 100) * e.qty, 0);
    return cents / 100;
  }, [selectedEntries]);

  const addDish = (item) => {
    setCart((prev) => ({ ...prev, [item.id]: (prev[item.id] || 0) + 1 }));
    setFocusedItemId(item.id);
  };

  const removeDish = (item) => {
    setCart((prev) => {
      const nextQty = (prev[item.id] || 0) - 1;
      const copy = { ...prev };
      if (nextQty <= 0) delete copy[item.id];
      else copy[item.id] = nextQty;
      return copy;
    });
  };

  const clearCart = () => {
    setCart({});
    setDockExpanded(false);
  };

  const handleContinueToTable = () => {
    const summaryText = selectedEntries
      .map((e) => `${e.qty}x ${e.item.name}`)
      .join(', ');
    window.dispatchEvent(
      new CustomEvent('rms:hero-prefill-reservation', {
        detail: {
          preOrderSummary: `Table menu selection: ${summaryText} (Est. ${formatCurrency(totalAmount, 'LKR', 0)})`,
        },
      })
    );
    setDockExpanded(false);
    document.getElementById('reservation')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Determine the focal center dish on the plate + orbiting rim dishes
  const focalDish = useMemo(() => {
    const match = items.find((i) => i.id === focusedItemId);
    if (match) return match;
    if (selectedEntries.length > 0) return selectedEntries[0].item;
    return visibleItems[0] || items[0] || null;
  }, [items, focusedItemId, selectedEntries, visibleItems]);

  const orbitingDishes = useMemo(() => {
    return selectedEntries
      .filter((e) => !focalDish || e.item.id !== focalDish.id)
      .slice(0, 6);
  }, [selectedEntries, focalDish]);

  return (
    <section id="menu" className="public-syt" aria-labelledby="syt-heading">
      <div className="public-container">
        <div className="public-syt__header">
          <div>
            <span className="public-eyebrow">Interactive Dining Experience</span>
            <h2 id="syt-heading" className="public-syt__title">
              SET YOUR OWN <em>Table.</em>
            </h2>
          </div>
          <p className="public-syt__subtitle">
            Tap <strong>+</strong> on any dish from our live kitchen menu to place it onto your table
            composition and preview your evening feast in LKR.
          </p>
        </div>

        {/* Category Navigation */}
        <div className="public-syt__categories" role="tablist" aria-label="Menu categories">
          {EDITORIAL_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`public-syt__cat-pill${activeTab === tab.id ? ' is-active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="public-menu__error mb-6" role="alert">
            <div>
              <strong>We couldn’t load the live menu right now.</strong>
              <p>{error}</p>
            </div>
            <button className="public-button public-button--secondary" type="button" onClick={loadMenu}>
              <RefreshCw size={15} aria-hidden="true" /> Try again
            </button>
          </div>
        )}

        <div className="public-syt__split">
          {/* LEFT SIDE — Interactive Circular Plate Composition */}
          <div className="public-syt__plate-col">
            <div className="public-syt__plate-stage" aria-label="Interactive circular food plate preview">
              <div className="public-syt__plate-orbit" aria-hidden="true" />

              <div className="public-syt__platter">
                {focalDish ? (
                  <div key={focalDish.id} className="public-syt__focal">
                    <img src={menuItemPhoto(focalDish)} alt={focalDish.name} decoding="async" />
                    <span className="public-syt__focal-badge">
                      {cart[focalDish.id] ? `×${cart[focalDish.id]} ` : ''}
                      {focalDish.name}
                    </span>
                  </div>
                ) : (
                  <div className="text-center text-xs text-slate-400 px-6">
                    <UtensilsCrossed className="mx-auto mb-2 opacity-60" size={24} />
                    <span>Select dishes from the menu</span>
                  </div>
                )}
              </div>

              {/* Orbiting Selected Dishes around the Plate Rim */}
              {orbitingDishes.map((entry, idx) => {
                const count = Math.max(orbitingDishes.length, 1);
                const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
                const radiusPct = 42; // % of stage width
                const x = Math.cos(angle) * radiusPct;
                const y = Math.sin(angle) * radiusPct;
                return (
                  <button
                    key={entry.item.id}
                    type="button"
                    onClick={() => setFocusedItemId(entry.item.id)}
                    className="public-syt__orbit-dish"
                    style={{
                      transform: `translate(${x * 3.2}px, ${y * 3.2}px)`,
                    }}
                    title={`Focus ${entry.item.name} (×${entry.qty})`}
                    aria-label={`${entry.item.name}, quantity ${entry.qty}`}
                  >
                    <img src={menuItemPhoto(entry.item)} alt={entry.item.name} loading="lazy" />
                    <span className="public-syt__orbit-qty">×{entry.qty}</span>
                  </button>
                );
              })}
            </div>

            <div className="public-syt__plate-caption">
              <span className="public-syt__plate-pill">
                <Sparkles size={13} aria-hidden="true" />
                {totalCount > 0
                  ? `${totalCount} ${totalCount === 1 ? 'dish' : 'dishes'} on your table • ${formatCurrency(
                      totalAmount,
                      'LKR',
                      0
                    )}`
                  : 'Tap + on dishes to build your table'}
              </span>
              {focalDish && (
                <p className="public-syt__plate-hint">
                  Showing <strong>{focalDish.name}</strong> ({formatCurrency(itemUnitPrice(focalDish), 'LKR', 0)})
                </p>
              )}
            </div>
          </div>

          {/* RIGHT SIDE — Premium Editorial Menu List */}
          <div>
            {loading ? (
              <div className="space-y-4" aria-busy="true" aria-label="Loading restaurant menu">
                {[0, 1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-20 rounded-2xl bg-[#f7e6ec]/60 animate-pulse" />
                ))}
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="public-menu__empty" role="status">
                <UtensilsCrossed size={24} aria-hidden="true" />
                <strong>No dishes in {activeFilter.label} right now.</strong>
                <p>Browse all dishes to explore our full live kitchen menu.</p>
                {activeTab !== 'all' && (
                  <button
                    type="button"
                    className="public-button public-button--secondary mt-2"
                    onClick={() => setActiveTab('all')}
                  >
                    Show All Dishes
                  </button>
                )}
              </div>
            ) : (
              <div key={activeTab} className="public-syt__list public-syt__list--animated">
                {visibleItems.map((item) => {
                  const qty = cart[item.id] || 0;
                  const unitPrice = itemUnitPrice(item);
                  return (
                    <article
                      key={item.id}
                      className={`public-syt__row${qty > 0 ? ' is-selected' : ''}`}
                    >
                      <button
                        type="button"
                        className="public-syt__thumb"
                        onClick={() => setFocusedItemId(item.id)}
                        aria-label={`Preview ${item.name} on the plate`}
                      >
                        <img src={menuItemPhoto(item)} alt={item.name} loading="lazy" decoding="async" />
                      </button>

                      <div className="public-syt__info">
                        <div className="public-syt__info-top">
                          <span
                            className="public-syt__dish-name"
                            onClick={() => setFocusedItemId(item.id)}
                          >
                            {item.name}
                          </span>
                          {item.isPopular && (
                            <span className="public-syt__dish-tag">
                              <Flame size={10} aria-hidden="true" /> Popular
                            </span>
                          )}
                          {item.isVeg && (
                            <span className="public-syt__dish-tag">
                              <Leaf size={10} aria-hidden="true" /> Veg
                            </span>
                          )}
                        </div>
                        <p className="public-syt__dish-desc">
                          {item.description || 'Prepared fresh to order in our kitchen with roasted island spices.'}
                        </p>
                        <div className="public-syt__price">{formatCurrency(unitPrice, 'LKR', 0)}</div>
                      </div>

                      <div>
                        {qty === 0 ? (
                          <button
                            type="button"
                            className="public-syt__add-btn"
                            onClick={() => addDish(item)}
                            aria-label={`Add ${item.name} to your table`}
                          >
                            <Plus size={18} />
                          </button>
                        ) : (
                          <div className="public-syt__stepper" aria-label={`Quantity for ${item.name}`}>
                            <button
                              type="button"
                              onClick={() => removeDish(item)}
                              aria-label={`Decrease ${item.name}`}
                            >
                              <Minus size={14} />
                            </button>
                            <span>{qty}</span>
                            <button
                              type="button"
                              onClick={() => addDish(item)}
                              aria-label={`Increase ${item.name}`}
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Order Summary Dock */}
      {totalCount > 0 && (
        <aside className="public-syt__dock" aria-label="Your selected table summary">
          {dockExpanded && (
            <div className="public-syt__dock-drawer">
              {selectedEntries.map(({ item, qty, lineTotal }) => (
                <div className="public-syt__dock-item" key={item.id}>
                  <span>
                    <strong className="text-pink-200">{qty}×</strong> {item.name}
                  </span>
                  <span className="tabular-nums font-semibold text-pink-100">
                    {formatCurrency(lineTotal, 'LKR', 0)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="public-syt__dock-bar">
            <button
              type="button"
              className="public-syt__dock-summary"
              onClick={() => setDockExpanded((o) => !o)}
              aria-expanded={dockExpanded}
            >
              <span key={totalCount} className="public-syt__dock-count">{totalCount}</span>
              <span className="public-syt__dock-total">
                <strong>{formatCurrency(totalAmount, 'LKR', 0)}</strong>
                <small>
                  {selectedEntries.length} {selectedEntries.length === 1 ? 'dish' : 'dishes'} selected •{' '}
                  {dockExpanded ? 'Hide items' : 'View items'}
                </small>
              </span>
              {dockExpanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
            </button>

            <div className="public-syt__dock-actions">
              <button type="button" className="public-syt__dock-clear" onClick={clearCart}>
                <Trash2 size={13} aria-hidden="true" /> Clear
              </button>
              <button type="button" className="public-syt__dock-continue" onClick={handleContinueToTable}>
                Continue <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>
      )}
    </section>
  );
}
