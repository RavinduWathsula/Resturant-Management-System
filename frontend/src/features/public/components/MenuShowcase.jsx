import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  LayoutGrid,
  Leaf,
  List,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { getErrorMessage } from '../../../api/axios';
import { publicMenuApi } from '../../../api/endpoints';
import { formatCurrency } from '../../../utils/formatters';
import { use3DTilt } from '../hooks/use3DTilt';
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
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState({});
  const [focusedItemId, setFocusedItemId] = useState(null);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const platterTiltRef = use3DTilt({ maxTilt: 8, smoothness: 0.14 });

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

  const categoryTabs = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      const catName = item.categoryName || 'Other';
      map.set(catName, (map.get(catName) || 0) + 1);
    }
    return [
      { id: 'all', label: 'All Meals', count: items.length },
      ...Array.from(map.entries()).map(([name, count]) => ({
        id: name,
        label: name,
        count,
      })),
    ];
  }, [items]);

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesTab = activeTab === 'all' || (item.categoryName || 'Other') === activeTab;
      if (!matchesTab) return false;
      if (!q) return true;
      return `${item.name || ''} ${item.description || ''} ${item.categoryName || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, activeTab, searchQuery]);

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
        {/* Editorial Header */}
        <header className="public-syt__header">
          <div>
            <span className="public-syt__kicker">
              <UtensilsCrossed size={12} aria-hidden="true" />
              Interactive Tasting Table • Live Menu
            </span>
            <h2 id="syt-heading" className="public-syt__title">
              SET YOUR OWN
              <em>Table.</em>
            </h2>
          </div>
          <p className="public-syt__subtitle">
            Hover any dish to plate it live, or tap <strong>+</strong> to build your personal
            dining spread with instant LKR pricing.
          </p>
        </header>

        {/* Category Tabs + Live Search Toolbar */}
        <div className="public-syt__toolbar">
          <div className="public-syt__categories" role="tablist" aria-label="Menu categories">
            {categoryTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`public-syt__cat-pill${activeTab === tab.id ? ' is-active' : ''}`}
              >
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className="public-syt__cat-count">({tab.count})</span>
                )}
              </button>
            ))}
          </div>

          <div className="public-syt__toolbar-right">
            <div className="public-syt__search">
              <Search size={15} className="public-syt__search-icon" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dishes..."
                aria-label="Search menu dishes"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="public-syt__search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="public-syt__view-toggle" role="group" aria-label="Menu view mode">
              <button
                type="button"
                className={`public-syt__view-btn${viewMode === 'table' ? ' is-active' : ''}`}
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
              >
                <List size={14} /> Table
              </button>
              <button
                type="button"
                className={`public-syt__view-btn${viewMode === 'grid' ? ' is-active' : ''}`}
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
              >
                <LayoutGrid size={14} /> All Grid
              </button>
            </div>
          </div>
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

        {viewMode === 'grid' ? (
          loading ? (
            <div className="public-syt__compact-grid" aria-busy="true" aria-label="Loading restaurant menu">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-44 rounded-2xl bg-[#f7e6ec]/60 animate-pulse" />
              ))}
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="public-menu__empty" role="status">
              <UtensilsCrossed size={24} aria-hidden="true" />
              <strong>No matching dishes found.</strong>
              <p>Try another category or clear your search to explore our full kitchen menu.</p>
              <button
                type="button"
                className="public-button public-button--secondary mt-2"
                onClick={() => {
                  setActiveTab('all');
                  setSearchQuery('');
                }}
              >
                Show All Dishes
              </button>
            </div>
          ) : (
            <div key={`grid-${activeTab}-${searchQuery}`} className="public-syt__compact-grid public-syt__list--animated">
              {visibleItems.map((item) => {
                const qty = cart[item.id] || 0;
                const unitPrice = itemUnitPrice(item);
                return (
                  <article
                    key={item.id}
                    className={`public-syt__mini-card${qty > 0 ? ' is-selected' : ''}`}
                  >
                    <div className="public-syt__mini-media">
                      <img src={menuItemPhoto(item)} alt={item.name} loading="lazy" decoding="async" />
                      {item.isPopular && (
                        <span className="public-syt__mini-badge">
                          <Flame size={10} /> Popular
                        </span>
                      )}
                    </div>
                    <div className="public-syt__mini-body">
                      <span className="public-syt__mini-cat">{item.categoryName}</span>
                      <h3 className="public-syt__mini-title">{item.name}</h3>
                      <p className="public-syt__mini-desc">
                        {item.description || 'Prepared fresh to order in our kitchen.'}
                      </p>
                      <div className="public-syt__mini-footer">
                        <span className="public-syt__price">{formatCurrency(unitPrice, 'LKR', 0)}</span>
                        {qty === 0 ? (
                          <button
                            type="button"
                            className="public-syt__add-btn"
                            onClick={() => addDish(item)}
                            aria-label={`Add ${item.name} to your table`}
                          >
                            <Plus size={16} />
                          </button>
                        ) : (
                          <div className="public-syt__stepper" aria-label={`Quantity for ${item.name}`}>
                            <button type="button" onClick={() => removeDish(item)} aria-label={`Decrease ${item.name}`}>
                              <Minus size={13} />
                            </button>
                            <span>{qty}</span>
                            <button type="button" onClick={() => addDish(item)} aria-label={`Increase ${item.name}`}>
                              <Plus size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : (
        <div className="public-syt__split">
          {/* LEFT — Overhead Interactive Placemat & 3D Porcelain Platter */}
          <div className="public-syt__plate-col">
            <div className="public-syt__placemat">
              <div className="public-syt__placemat-top">
                <span>
                  <Sparkles size={12} style={{ display: 'inline', marginRight: '0.35rem' }} />
                  Chef&apos;s Platter Preview
                </span>
                <span>
                  {totalCount > 0 ? `${totalCount} Selected` : 'Hover or Tap +'}
                </span>
              </div>

              <div className="public-syt__plate-stage" aria-label="Interactive circular food plate preview">
                <svg viewBox="0 0 240 240" className="public-syt__svg-ring" aria-hidden="true">
                  <defs>
                    <path
                      id="sytPlatterRing"
                      d="M 120, 120 m -104, 0 a 104,104 0 1,1 208,0 a 104,104 0 1,1 -208,0"
                    />
                  </defs>
                  <text>
                    <textPath href="#sytPlatterRing" startOffset="0%">
                      SET YOUR OWN TABLE • FRESHLY PLATED • LIVE KITCHEN MENU •
                    </textPath>
                  </text>
                </svg>

                <div ref={platterTiltRef} className="public-syt__platter-wrap">
                  <div className="public-syt__platter">
                    {focalDish ? (
                      <div key={focalDish.id} className="public-syt__focal">
                        <img src={menuItemPhoto(focalDish)} alt={focalDish.name} decoding="async" />
                      </div>
                    ) : (
                      <div className="text-center text-xs text-slate-500 px-6">
                        <UtensilsCrossed className="mx-auto mb-2 opacity-60" size={24} />
                        <span>Select dishes from the menu</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Percentage-positioned orbiting selected dishes */}
                {orbitingDishes.map((entry, idx) => {
                  const count = Math.max(orbitingDishes.length, 1);
                  const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
                  const leftPct = 50 + Math.cos(angle) * 43;
                  const topPct = 50 + Math.sin(angle) * 43;
                  return (
                    <button
                      key={entry.item.id}
                      type="button"
                      onClick={() => setFocusedItemId(entry.item.id)}
                      className="public-syt__orbit-dish"
                      style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                      title={`Focus ${entry.item.name} (×${entry.qty})`}
                      aria-label={`${entry.item.name}, quantity ${entry.qty}`}
                    >
                      <img src={menuItemPhoto(entry.item)} alt={entry.item.name} loading="lazy" />
                      <span className="public-syt__orbit-qty">×{entry.qty}</span>
                    </button>
                  );
                })}
              </div>

              {focalDish && (
                <div className="public-syt__spotlight">
                  <div className="public-syt__spotlight-info">
                    <span className="public-syt__spotlight-cat">
                      {focalDish.categoryName || 'Live Kitchen'}
                    </span>
                    <div className="public-syt__spotlight-name">{focalDish.name}</div>
                    <div className="public-syt__spotlight-price">
                      {formatCurrency(itemUnitPrice(focalDish), 'LKR', 0)}
                      {cart[focalDish.id] ? ` • ×${cart[focalDish.id]} on table` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="public-syt__spotlight-add"
                    onClick={() => addDish(focalDish)}
                  >
                    <Plus size={14} />
                    {cart[focalDish.id] ? 'Add More' : 'Add Dish'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT — Editorial Bistro Menu Sheet */}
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
                <strong>No matching dishes found.</strong>
                <p>Try another category or clear your search to explore our full kitchen menu.</p>
                <button
                  type="button"
                  className="public-button public-button--secondary mt-2"
                  onClick={() => {
                    setActiveTab('all');
                    setSearchQuery('');
                  }}
                >
                  Show All Dishes
                </button>
              </div>
            ) : (
              <div key={`${activeTab}-${searchQuery}`} className="public-syt__list public-syt__list--animated">
                {visibleItems.map((item, idx) => {
                  const qty = cart[item.id] || 0;
                  const unitPrice = itemUnitPrice(item);
                  const isFocused = focalDish?.id === item.id;
                  return (
                    <article
                      key={item.id}
                      onMouseEnter={() => setFocusedItemId(item.id)}
                      className={`public-syt__row${qty > 0 ? ' is-selected' : ''}${
                        isFocused ? ' is-focused' : ''
                      }`}
                    >
                      <span className="public-syt__index" aria-hidden="true">
                        {String(idx + 1).padStart(2, '0')}
                      </span>

                      <button
                        type="button"
                        className="public-syt__thumb"
                        onClick={() => setFocusedItemId(item.id)}
                        aria-label={`Preview ${item.name} on the plate`}
                      >
                        <img src={menuItemPhoto(item)} alt={item.name} loading="lazy" decoding="async" />
                      </button>

                      <div className="public-syt__info">
                        <div className="public-syt__info-head">
                          <span
                            className="public-syt__dish-name"
                            onClick={() => setFocusedItemId(item.id)}
                          >
                            {item.name}
                          </span>
                          <span className="public-syt__leader" aria-hidden="true" />
                          <span className="public-syt__price">{formatCurrency(unitPrice, 'LKR', 0)}</span>
                        </div>

                        <p className="public-syt__dish-desc">
                          {item.description || 'Prepared fresh to order in our kitchen with roasted island spices.'}
                        </p>

                        {(item.isPopular || item.isVeg || item.prepTimeMins) && (
                          <div className="public-syt__tags">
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
                            {item.prepTimeMins && (
                              <span className="public-syt__dish-tag">
                                <Clock size={10} aria-hidden="true" /> {item.prepTimeMins}m
                              </span>
                            )}
                          </div>
                        )}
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
        )}
      </div>

      {/* Creative Floating Table Tray Dock */}
      {totalCount > 0 && (
        <aside
          className={`public-syt__dock${dockExpanded ? ' is-expanded' : ''}`}
          aria-label="Your selected table summary"
        >
          {dockExpanded && (
            <div className="public-syt__dock-drawer">
              <div className="public-syt__dock-drawer-head">
                <span>
                  <Sparkles size={12} aria-hidden="true" /> Your Selected Table ({totalCount})
                </span>
                <button type="button" className="public-syt__dock-clear-link" onClick={clearCart}>
                  <Trash2 size={12} aria-hidden="true" /> Clear all
                </button>
              </div>
              <div className="public-syt__dock-items">
                {selectedEntries.map(({ item, qty, lineTotal }) => (
                  <div className="public-syt__dock-item" key={item.id}>
                    <div className="public-syt__dock-item-left">
                      <img src={menuItemPhoto(item)} alt={item.name} />
                      <div>
                        <strong>{item.name}</strong>
                        <small>{formatCurrency(lineTotal, 'LKR', 0)}</small>
                      </div>
                    </div>
                    <div className="public-syt__dock-mini-stepper">
                      <button
                        type="button"
                        onClick={() => removeDish(item)}
                        aria-label={`Decrease ${item.name}`}
                      >
                        <Minus size={12} />
                      </button>
                      <span>{qty}</span>
                      <button
                        type="button"
                        onClick={() => addDish(item)}
                        aria-label={`Increase ${item.name}`}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="public-syt__dock-bar">
            <button
              type="button"
              className="public-syt__dock-summary"
              onClick={() => setDockExpanded((o) => !o)}
              aria-expanded={dockExpanded}
            >
              {/* Overlapping mini circular photos of selected dishes */}
              <div className="public-syt__dock-thumbs" aria-hidden="true">
                {selectedEntries.slice(0, 3).map(({ item }) => (
                  <img key={item.id} src={menuItemPhoto(item)} alt="" />
                ))}
                <span key={totalCount} className="public-syt__dock-count">
                  {totalCount}
                </span>
              </div>

              <span className="public-syt__dock-total">
                <strong>{formatCurrency(totalAmount, 'LKR', 0)}</strong>
                <small>
                  {selectedEntries.length} {selectedEntries.length === 1 ? 'dish' : 'dishes'} •{' '}
                  {dockExpanded ? 'Hide tray' : 'View tray'}
                </small>
              </span>

              <span className="public-syt__dock-chevron" aria-hidden="true">
                {dockExpanded ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
              </span>
            </button>

            <div className="public-syt__dock-actions">
              <button
                type="button"
                className="public-syt__dock-clear"
                onClick={clearCart}
                title="Clear selection"
                aria-label="Clear selected dishes"
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                className="public-syt__dock-continue"
                onClick={handleContinueToTable}
              >
                <span>Reserve Table</span>
                <ArrowRight size={15} className="public-syt__dock-arrow" aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>
      )}
    </section>
  );
}
