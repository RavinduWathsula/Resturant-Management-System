import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Flame,
  Leaf,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { publicMenuApi } from '../../../api/endpoints';
import { formatCurrency } from '../../../utils/formatters';
import { useRevealInView } from '../hooks/useRevealInView';
import './signature-dishes.css';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(
  /\/api\/v1\/?$/,
  ''
);

const CATEGORY_PHOTOS = [
  {
    test: /rice|curry|kottu|biryani|ceylon|lankan/i,
    src: 'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&w=1400&q=85',
  },
  {
    test: /burger/i,
    src: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1400&q=85',
  },
  {
    test: /pizza/i,
    src: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1400&q=85',
  },
  {
    test: /seafood|prawn|crab|fish|grill|main|signature/i,
    src: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1400&q=85',
  },
  {
    test: /pasta|noodle/i,
    src: 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=1400&q=85',
  },
  {
    test: /dessert|sweet|cake|watalappan/i,
    src: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=1400&q=85',
  },
  {
    test: /beverage|drink|tea|juice|cocktail/i,
    src: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=1400&q=85',
  },
];

// Graceful fallback dishes used only if the live database returns fewer than 4 items
const FALLBACK_SIGNATURES = [
  {
    id: 'sig-fallback-1',
    name: 'Wood-Fired Negombo Lagoon Crab Curry',
    categoryName: 'Chef Signature',
    description:
      'Freshly cracked lagoon crab simmered slowly in roasted Ceylon black pepper, drumstick leaves, and first-press coconut milk.',
    basePrice: 4850,
    prepTimeMins: 24,
    isPopular: true,
    isVeg: false,
    imageUrl:
      'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1400&q=85',
    variants: [],
  },
  {
    id: 'sig-fallback-2',
    name: 'Heritage Black Pork & Smoked Lamprais',
    categoryName: 'Island Classics',
    description:
      'Banana-leaf baked samba rice steamed with caramelized seeni sambol, frikkadels, and 18-spice dark roasted curry.',
    basePrice: 3400,
    prepTimeMins: 20,
    isPopular: true,
    isVeg: false,
    imageUrl:
      'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&w=1400&q=85',
    variants: [],
  },
  {
    id: 'sig-fallback-3',
    name: 'Chargrilled Jaffna Chili Tiger Prawns',
    categoryName: 'Live Grill',
    description:
      'Jumbo coastal prawns glazed in fiery Jaffna chili butter, charred lime, and crispy curry-leaf pangrattato.',
    basePrice: 4200,
    prepTimeMins: 16,
    isPopular: true,
    isVeg: false,
    imageUrl:
      'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=1400&q=85',
    variants: [],
  },
  {
    id: 'sig-fallback-4',
    name: 'Kithul Jaggery & Cardamom Watalappan',
    categoryName: 'Artisan Desserts',
    description:
      'Velvety steamed coconut custard infused with pure Sinharaja kithul treacle, crushed green cardamom, and toasted cashews.',
    basePrice: 1450,
    prepTimeMins: 10,
    isPopular: true,
    isVeg: true,
    imageUrl:
      'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=1400&q=85',
    variants: [],
  },
];

const OVERLAP_SECONDARY_PHOTO =
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=82';

const EDITORIAL_STYLES = [
  {
    badge: 'Signature Dish • 01',
    decoTop: "Chef's Obsession",
    decoBottom: 'Freshly Plated',
  },
  {
    badge: 'Signature Dish • 02',
    stampTop: 'House',
    stampBottom: 'Icon',
    decoBottom: 'Small-Batch Spices',
  },
  {
    badge: 'Signature Dish • 03',
    floatLabel: 'Tasting Note',
  },
  {
    badge: 'Signature Dish • 04',
    decoTop: 'Limited Nightly',
  },
];

function resolveDishPhoto(item, fallbackIndex = 0) {
  if (item?.imageUrl) {
    return item.imageUrl.startsWith('http') || item.imageUrl.startsWith('data:')
      ? item.imageUrl
      : `${API_ORIGIN}${item.imageUrl}`;
  }
  const haystack = `${item?.categoryName || ''} ${item?.name || ''}`;
  const match = CATEGORY_PHOTOS.find(({ test }) => test.test(haystack));
  return match?.src || FALLBACK_SIGNATURES[fallbackIndex % FALLBACK_SIGNATURES.length].imageUrl;
}

function getDishPrice(item) {
  const defaultVariant = item?.variants?.find((v) => v.isDefault);
  return Number(defaultVariant?.price ?? item?.basePrice ?? 0);
}

function SignatureDishBand({ dish, index, secondaryPhoto, onExplore }) {
  const [ref, inView] = useRevealInView({ threshold: 0.14 });
  const meta = EDITORIAL_STYLES[index] || EDITORIAL_STYLES[0];
  const photo = resolveDishPhoto(dish, index);
  const price = getDishPrice(dish);
  const numeral = String(index + 1).padStart(2, '0');

  /* LAYOUT 01 — Image Left, Text Right (Warm Cream) */
  if (index === 0) {
    return (
      <article
        ref={ref}
        className={`sig-band sig-band--cream ${inView ? 'is-inview' : ''}`}
      >
        <span className="sig-band__numeral" aria-hidden="true">
          {numeral}
        </span>
        <div className="sig-band__container sig-layout-left">
          <div className="sig-frame-arch sig-reveal-media">
            <div className="sig-frame-arch__img-wrap">
              <img src={photo} alt={dish.name} loading="lazy" />
            </div>
            <span className="sig-deco-label sig-frame-arch__deco-top public-float-slow">
              <Sparkles size={13} />
              {meta.decoTop}
            </span>
            <span className="sig-deco-label sig-deco-label--burgundy sig-frame-arch__deco-bottom public-float-reverse">
              <Flame size={13} />
              {meta.decoBottom}
            </span>
          </div>

          <div className="sig-copy-col sig-reveal-text">
            <span className="sig-badge">
              <Sparkles size={12} />
              {meta.badge}
            </span>
            {dish.categoryName && <span className="sig-category">{dish.categoryName}</span>}
            <h3 className="sig-dish-name">{dish.name}</h3>
            <p className="sig-dish-desc">
              {dish.description ||
                'Crafted to order in our live kitchen using freshly roasted spices and peak-season island produce.'}
            </p>
            <div className="sig-price-row">
              <span className="sig-price">{formatCurrency(price, 'LKR', 0)}</span>
              {dish.prepTimeMins && (
                <span className="sig-meta-pill">
                  <Clock size={14} /> {dish.prepTimeMins} mins
                </span>
              )}
              {dish.isVeg && (
                <span className="sig-meta-pill">
                  <Leaf size={14} /> Vegetarian
                </span>
              )}
            </div>
            <button type="button" className="sig-cta" onClick={() => onExplore(dish, photo)}>
              Explore Dish
              <ArrowRight size={15} className="sig-cta__icon" />
            </button>
          </div>
        </div>
      </article>
    );
  }

  /* LAYOUT 02 — Image Right, Text Left (Soft Pink / Blush) */
  if (index === 1) {
    return (
      <article
        ref={ref}
        className={`sig-band sig-band--blush ${inView ? 'is-inview' : ''}`}
      >
        <span className="sig-band__numeral" aria-hidden="true">
          {numeral}
        </span>
        <div className="sig-band__container sig-layout-right">
          <div className="sig-copy-col sig-reveal-text sig-reveal-text--from-left">
            <span className="sig-badge">
              <Flame size={12} />
              {meta.badge}
            </span>
            {dish.categoryName && <span className="sig-category">{dish.categoryName}</span>}
            <h3 className="sig-dish-name">{dish.name}</h3>
            <p className="sig-dish-desc">
              {dish.description ||
                'Slow-built layers of aroma, balanced heat, and unmistakable Ceylon character in every bite.'}
            </p>
            <div className="sig-price-row">
              <span className="sig-price">{formatCurrency(price, 'LKR', 0)}</span>
              {dish.prepTimeMins && (
                <span className="sig-meta-pill">
                  <Clock size={14} /> {dish.prepTimeMins} mins
                </span>
              )}
              {dish.isVeg && (
                <span className="sig-meta-pill">
                  <Leaf size={14} /> Vegetarian
                </span>
              )}
            </div>
            <button type="button" className="sig-cta" onClick={() => onExplore(dish, photo)}>
              Explore Dish
              <ArrowRight size={15} className="sig-cta__icon" />
            </button>
          </div>

          <div className="sig-frame-tilted sig-reveal-media">
            <div className="sig-frame-tilted__stamp public-float-slow" aria-hidden="true">
              <strong>{meta.stampTop}</strong>
              <span>{meta.stampBottom}</span>
            </div>
            <div className="sig-frame-tilted__img-wrap">
              <img src={photo} alt={dish.name} loading="lazy" />
            </div>
            <span className="sig-deco-label sig-frame-tilted__deco public-float-reverse">
              <UtensilsCrossed size={13} />
              {meta.decoBottom}
            </span>
          </div>
        </div>
      </article>
    );
  }

  /* LAYOUT 03 — Oversized Centered Food Image with Floating Text (Dark Charcoal + Burgundy Glow) */
  if (index === 2) {
    return (
      <article
        ref={ref}
        className={`sig-band sig-band--charcoal ${inView ? 'is-inview' : ''}`}
      >
        <span className="sig-band__numeral" style={{ top: '1rem', left: '4%' }} aria-hidden="true">
          {numeral}
        </span>
        <div className="sig-band__container sig-layout-center">
          <div className="sig-layout-center__header sig-reveal-text sig-reveal-text--from-bottom">
            <span className="sig-badge">
              <Sparkles size={12} />
              {meta.badge}
            </span>
            {dish.categoryName && <span className="sig-category">{dish.categoryName}</span>}
            <h3 className="sig-layout-center__title">{dish.name}</h3>
          </div>

          <div className="sig-center-stage">
            <div className="sig-center-stage__ring" aria-hidden="true" />
            <div className="sig-center-stage__orb sig-reveal-media">
              <img src={photo} alt={dish.name} loading="lazy" />
            </div>

            <div className="sig-float-card sig-float-card--left public-float-slow">
              <span className="sig-float-card__label">{meta.floatLabel}</span>
              <p>
                {dish.description ||
                  'Our most photographed centerpiece — fire-kissed, bold, and plated with dramatic coastal flair.'}
              </p>
            </div>

            <div className="sig-float-card sig-float-card--right public-float-reverse">
              <span className="sig-float-card__label">Price &amp; Pairing</span>
              <div className="sig-price-row">
                <span className="sig-price">{formatCurrency(price, 'LKR', 0)}</span>
                {dish.prepTimeMins && (
                  <span className="sig-meta-pill">
                    <Clock size={14} /> {dish.prepTimeMins}m
                  </span>
                )}
              </div>
              <button type="button" className="sig-cta" onClick={() => onExplore(dish, photo)}>
                Explore Dish
                <ArrowRight size={15} className="sig-cta__icon" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  /* LAYOUT 04 — Creative Overlapping Image Composition (Crisp White) */
  return (
    <article
      ref={ref}
      className={`sig-band sig-band--white ${inView ? 'is-inview' : ''}`}
    >
      <span className="sig-band__numeral" style={{ bottom: '0', right: '2%' }} aria-hidden="true">
        {numeral}
      </span>
      <div className="sig-band__container sig-layout-overlap">
        <div className="sig-overlap-collage sig-reveal-media">
          <div className="sig-overlap-collage__backdrop" aria-hidden="true" />
          <div className="sig-overlap-collage__primary">
            <img src={photo} alt={dish.name} loading="lazy" />
          </div>
          <div className="sig-overlap-collage__secondary" aria-hidden="true">
            <img src={secondaryPhoto} alt="" loading="lazy" />
          </div>
          <span className="sig-deco-label sig-deco-label--burgundy sig-overlap-collage__deco public-float-slow">
            <Sparkles size={13} />
            {meta.decoTop}
          </span>
        </div>

        <div className="sig-copy-col sig-reveal-text">
          <span className="sig-badge">
            <Sparkles size={12} />
            {meta.badge}
          </span>
          {dish.categoryName && <span className="sig-category">{dish.categoryName}</span>}
          <h3 className="sig-dish-name">{dish.name}</h3>
          <p className="sig-dish-desc">
            {dish.description ||
              'A layered finale crafted in small batches every evening — unforgettable from the first spoonful to the last.'}
          </p>
          <div className="sig-price-row">
            <span className="sig-price">{formatCurrency(price, 'LKR', 0)}</span>
            {dish.prepTimeMins && (
              <span className="sig-meta-pill">
                <Clock size={14} /> {dish.prepTimeMins} mins
              </span>
            )}
            {dish.isVeg && (
              <span className="sig-meta-pill">
                <Leaf size={14} /> Vegetarian
              </span>
            )}
          </div>
          <button type="button" className="sig-cta" onClick={() => onExplore(dish, photo)}>
            Explore Dish
            <ArrowRight size={15} className="sig-cta__icon" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function SignatureDishesSection() {
  const [liveItems, setLiveItems] = useState([]);
  const [activeDish, setActiveDish] = useState(null); // { dish, photo }

  useEffect(() => {
    let mounted = true;
    publicMenuApi
      .listItems()
      .then((response) => {
        if (mounted && Array.isArray(response?.data)) {
          setLiveItems(response.data);
        }
      })
      .catch((err) => {
        console.warn('SignatureDishesSection: using curated fallback menu items', err?.message || err);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Close tasting modal on Escape
  useEffect(() => {
    if (!activeDish) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setActiveDish(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDish]);

  // Prioritize real MySQL popular/imaged dishes, then top up to 4 cleanly
  const featuredDishes = useMemo(() => {
    const sorted = [...liveItems].sort((a, b) => {
      const scoreA = (a.isPopular ? 2 : 0) + (a.imageUrl ? 1 : 0);
      const scoreB = (b.isPopular ? 2 : 0) + (b.imageUrl ? 1 : 0);
      return scoreB - scoreA;
    });

    const selected = sorted.slice(0, 4);
    if (selected.length < 4) {
      const needed = 4 - selected.length;
      return [...selected, ...FALLBACK_SIGNATURES.slice(0, needed)];
    }
    return selected;
  }, [liveItems]);

  const secondaryOverlapPhoto = useMemo(() => {
    const extraDish = liveItems.find(
      (item) => !featuredDishes.some((f) => f.id === item.id) && item.imageUrl
    );
    return extraDish ? resolveDishPhoto(extraDish, 0) : OVERLAP_SECONDARY_PHOTO;
  }, [liveItems, featuredDishes]);

  const handleReserveForDish = (dish) => {
    setActiveDish(null);
    window.dispatchEvent(
      new CustomEvent('rms:hero-prefill-reservation', {
        detail: {
          note: `Interested in trying the signature dish: ${dish.name}`,
        },
      })
    );
    document.getElementById('reservation')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleGoToMenu = () => {
    setActiveDish(null);
    document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="signature-dishes"
      className="sig-showcase"
      aria-labelledby="sig-showcase-heading"
    >
      {/* Editorial Magazine Intro */}
      <header className="sig-intro">
        <div className="sig-intro__inner">
          <div>
            <span className="sig-intro__kicker">
              <span className="sig-intro__kicker-dot" aria-hidden="true" />
              Editorial Tasting Collection • Live Kitchen
            </span>
            <h2 id="sig-showcase-heading" className="sig-intro__title">
              THE DISHES YOU&apos;LL
              <em>Dream About.</em>
            </h2>
          </div>

          <div className="sig-intro__aside">
            <p className="sig-intro__lead">
              Four unmistakable plates that define our kitchen — slow-roasted island spices,
              fire-kissed coastal produce, and bold culinary theatre plated fresh to order.
            </p>
            <div className="sig-intro__meta">
              <span>04 Signature Plates</span>
              <span>•</span>
              <span>Freshly Plated Daily</span>
              <a href="#menu" className="sig-intro__all-link">
                See All Menu Items <ArrowRight size={13} />
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Four Distinct Full-Bleed Editorial Dish Presentations */}
      {featuredDishes.map((dish, index) => (
        <SignatureDishBand
          key={dish.id || index}
          dish={dish}
          index={index}
          secondaryPhoto={secondaryOverlapPhoto}
          onExplore={(selectedDish, photo) => setActiveDish({ dish: selectedDish, photo })}
        />
      ))}

      {/* Explore Dish Editorial Tasting Modal */}
      {activeDish && (
        <div
          className="sig-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sig-modal-dish-title"
          onClick={() => setActiveDish(null)}
        >
          <div className="sig-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="sig-modal__close"
              aria-label="Close dish preview"
              onClick={() => setActiveDish(null)}
            >
              <X size={18} />
            </button>

            <div className="sig-modal__media">
              <img src={activeDish.photo} alt={activeDish.dish.name} />
            </div>

            <div className="sig-modal__body">
              <span className="sig-badge">
                <Sparkles size={12} />
                Signature Dish
              </span>
              {activeDish.dish.categoryName && (
                <span className="sig-category">{activeDish.dish.categoryName}</span>
              )}
              <h3 id="sig-modal-dish-title" className="sig-modal__title">
                {activeDish.dish.name}
              </h3>
              <p className="sig-dish-desc">
                {activeDish.dish.description ||
                  'Prepared fresh to order by our chefs using house-roasted spices and daily market ingredients.'}
              </p>

              <div className="sig-price-row">
                <span className="sig-price">
                  {formatCurrency(getDishPrice(activeDish.dish), 'LKR', 0)}
                </span>
                {activeDish.dish.prepTimeMins && (
                  <span className="sig-meta-pill">
                    <Clock size={14} /> {activeDish.dish.prepTimeMins} mins prep
                  </span>
                )}
                {activeDish.dish.isVeg && (
                  <span className="sig-meta-pill">
                    <Leaf size={14} /> Vegetarian
                  </span>
                )}
              </div>

              {activeDish.dish.variants?.length > 0 && (
                <div className="sig-modal__variants">
                  {activeDish.dish.variants.map((variant) => (
                    <span key={variant.id || variant.name} className="sig-modal__variant">
                      {variant.name} — {formatCurrency(Number(variant.price || 0), 'LKR', 0)}
                    </span>
                  ))}
                </div>
              )}

              <div className="sig-modal__actions">
                <button
                  type="button"
                  className="sig-cta"
                  onClick={() => handleReserveForDish(activeDish.dish)}
                >
                  Reserve Table for This
                  <ArrowRight size={15} className="sig-cta__icon" />
                </button>
                <button
                  type="button"
                  className="sig-cta sig-cta--ghost"
                  onClick={handleGoToMenu}
                >
                  Full Menu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
