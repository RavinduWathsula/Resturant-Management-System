import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Flame,
  Percent,
  RefreshCw,
  Sparkles,
  Tag,
  UtensilsCrossed,
} from 'lucide-react';
import { getErrorMessage } from '../../../api/axios';
import { publicMenuApi, publicOffersApi } from '../../../api/endpoints';
import { formatCurrency } from '../../../utils/formatters';
import { useRevealInView } from '../hooks/useRevealInView';
import './deals-editorial.css';

const PROMO_PHOTOS = [
  'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=84',
  'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&w=1200&q=84',
  'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=1200&q=84',
  'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1200&q=84',
];

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(
  /\/api\/v1\/?$/,
  ''
);

function resolveImage(item, fallbackIdx = 0) {
  if (item?.imageUrl) {
    return item.imageUrl.startsWith('http') || item.imageUrl.startsWith('data:')
      ? item.imageUrl
      : `${API_ORIGIN}${item.imageUrl}`;
  }
  return PROMO_PHOTOS[fallbackIdx % PROMO_PHOTOS.length];
}

function itemPrice(item) {
  return Number(item?.variants?.find((v) => v.isDefault)?.price ?? item?.basePrice ?? 0);
}

function formatOfferHeadline(offer) {
  if (offer.type === 'PERCENTAGE') {
    return `${Number(offer.value).toLocaleString('en-LK', { maximumFractionDigits: 2 })}%`;
  }
  return formatCurrency(offer.value, 'LKR', 0);
}

function formatOfferDate(dateString) {
  return new Intl.DateTimeFormat('en-LK', {
    timeZone: 'Asia/Colombo',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(dateString));
}

function buildOfferTerms(offer) {
  const terms = [];
  if (offer.minOrderAmount > 0) {
    terms.push(`Min. order ${formatCurrency(offer.minOrderAmount, 'LKR', 0)}`);
  }
  if (offer.maxDiscount) {
    terms.push(`Max saving ${formatCurrency(offer.maxDiscount, 'LKR', 0)}`);
  }
  if (offer.endsAt) {
    terms.push(`Valid until ${formatOfferDate(offer.endsAt)}`);
  }
  return terms;
}

function buildOfferDescription(offer) {
  const headline = formatOfferHeadline(offer);
  if (offer.type === 'PERCENTAGE') {
    return `Save ${headline} on eligible restaurant orders${
      offer.maxDiscount ? ` (up to ${formatCurrency(offer.maxDiscount, 'LKR', 0)})` : ''
    }. Present code ${offer.code} when dining or reserving.`;
  }
  return `Enjoy ${headline} off eligible restaurant orders. Present code ${offer.code} when dining or reserving.`;
}

function makeFeaturedCombos(items) {
  const mains = items.filter((item) =>
    /main|rice|curry|kottu|grill|signature|burger|pizza|pasta/i.test(item.categoryName || '')
  );
  const companions = items.filter((item) =>
    /beverage|drink|dessert|sweet|starter|short eat|juice|tea/i.test(item.categoryName || '')
  );

  const primaryPool = mains.length ? mains : items;
  const secondaryPool = companions.length
    ? companions
    : items.filter((item) => !primaryPool.some((m) => m.id === item.id));

  if (!primaryPool.length || !secondaryPool.length) return [];

  return primaryPool.slice(0, 3).map((main, idx) => ({
    id: `${main.id}-${secondaryPool[idx % secondaryPool.length].id}`,
    main,
    companion: secondaryPool[idx % secondaryPool.length],
  }));
}

function PromoOfferCard({ offer, index, visualPhoto, onClaimOffer }) {
  const [ref, inView] = useRevealInView({ threshold: 0.14 });
  const [copied, setCopied] = useState(false);
  const terms = buildOfferTerms(offer);
  const isLimited = Boolean(offer.endsAt);
  const toneClass = `deal-card--tone-${index % 4}`;
  const isReversed = index % 2 === 1;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(offer.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <article
      ref={ref}
      className={`deal-card ${toneClass} ${isReversed ? 'deal-card--reversed' : ''} ${
        inView ? 'is-inview' : ''
      }`}
    >
      <div className="deal-card__content">
        <div className="deal-card__badges">
          <span className={`deal-pill ${isLimited ? 'deal-pill--urgent' : ''}`}>
            {isLimited ? <Clock size={12} /> : <Sparkles size={12} />}
            {isLimited ? 'Limited-Time Offer' : 'Special Promotion'}
          </span>
          <span className="deal-pill">
            <Tag size={12} />
            Live Deal #{String(index + 1).padStart(2, '0')}
          </span>
        </div>

        <div className="deal-card__discount-wrap">
          <strong className="deal-card__discount-value">{formatOfferHeadline(offer)}</strong>
          <span className="deal-card__discount-suffix">off your table</span>
        </div>

        <h4 className="deal-card__title">{offer.name}</h4>
        <p className="deal-card__desc">{buildOfferDescription(offer)}</p>

        <div className="deal-code-bar">
          <div className="deal-code-bar__meta">
            <span>Promo Code</span>
            <strong>{offer.code}</strong>
          </div>
          <button
            type="button"
            className={`deal-code-bar__copy ${copied ? 'is-copied' : ''}`}
            onClick={handleCopy}
            aria-label={`Copy promo code ${offer.code}`}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {terms.length > 0 && (
          <ul className="deal-card__terms">
            {terms.map((term) => (
              <li key={term}>
                <CalendarDays size={13} />
                {term}
              </li>
            ))}
          </ul>
        )}

        <div className="deal-card__actions">
          <button
            type="button"
            className="deal-cta"
            onClick={() => onClaimOffer(offer)}
          >
            Reserve with Offer
            <ArrowRight size={15} />
          </button>
          <a href="#menu" className="deal-cta deal-cta--ghost">
            View Menu
          </a>
        </div>
      </div>

      <div className="deal-card__visual">
        <div className="deal-card__photo-frame">
          <img
            src={visualPhoto}
            alt={offer.name}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = PROMO_PHOTOS[0];
            }}
          />
        </div>
        <div className="deal-card__floating-badge" aria-hidden="true">
          <strong>{isLimited ? 'Limited' : 'Active'}</strong>
          <span>{offer.type === 'PERCENTAGE' ? 'Save Big' : 'Live Deal'}</span>
        </div>
      </div>
    </article>
  );
}

function FeaturedComboCard({ combo, index, onReserveCombo }) {
  const combinedPrice = itemPrice(combo.main) + itemPrice(combo.companion);
  const surfaceClass = `combo-card--surface-${index % 3}`;

  return (
    <article className={`combo-card ${surfaceClass}`}>
      <div className="combo-card__media">
        <img
          src={resolveImage(combo.main, index)}
          alt={combo.main.name}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = PROMO_PHOTOS[index % PROMO_PHOTOS.length];
          }}
        />
        <span className="combo-card__tag">
          <Flame size={12} />
          Featured Combo
        </span>
        <div className="combo-card__companion">
          <img
            src={resolveImage(combo.companion, index + 2)}
            alt={combo.companion.name}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = PROMO_PHOTOS[(index + 2) % PROMO_PHOTOS.length];
            }}
          />
        </div>
      </div>

      <div className="combo-card__body">
        <div className="combo-card__pair">
          <span className="combo-card__cat">
            {combo.main.categoryName} + {combo.companion.categoryName}
          </span>
          <h4 className="combo-card__names">
            {combo.main.name}
            <span className="combo-card__plus">&amp;</span>
            {combo.companion.name}
          </h4>
        </div>

        <p className="combo-card__note">
          Curated pairing from our live menu. Combined from individual listed menu prices; apply any active promo code at billing.
        </p>

        <div className="combo-card__footer">
          <div className="combo-card__price">
            <small>Combined Menu Price</small>
            <strong>{formatCurrency(combinedPrice, 'LKR', 0)}</strong>
          </div>
          <button
            type="button"
            className="combo-card__btn"
            onClick={() => onReserveCombo(combo)}
          >
            Reserve
            <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </article>
  );
}

export function SpecialOffersSection() {
  const [offers, setOffers] = useState([]);
  const [offerLoading, setOfferLoading] = useState(true);
  const [offerError, setOfferError] = useState('');
  const [items, setItems] = useState([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState('');

  const loadOffers = useCallback(async () => {
    setOfferLoading(true);
    setOfferError('');
    try {
      const response = await publicOffersApi.list();
      setOffers(response?.data || []);
    } catch (error) {
      setOfferError(getErrorMessage(error, 'Live promotions are temporarily unavailable.'));
    } finally {
      setOfferLoading(false);
    }
  }, []);

  const loadMenuItems = useCallback(async () => {
    setMenuLoading(true);
    setMenuError('');
    try {
      const response = await publicMenuApi.listItems();
      setItems(response?.data || []);
    } catch (error) {
      setMenuError(getErrorMessage(error, 'Featured menu combos are temporarily unavailable.'));
    } finally {
      setMenuLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOffers();
    loadMenuItems();
  }, [loadOffers, loadMenuItems]);

  const combos = useMemo(() => makeFeaturedCombos(items), [items]);

  // Dynamic ticker items built strictly from live backend offers + brand statements (zero invented deals)
  const topTickerItems = useMemo(() => {
    const liveTags = offers.map(
      (offer) => `${offer.name} • ${formatOfferHeadline(offer)} OFF • CODE ${offer.code}`
    );
    const baseTags = [
      'GOOD FOOD. BETTER DEALS.',
      'FEATURED COMBO PAIRINGS',
      'LIVE RESTAURANT PROMOTIONS',
      'FRESH FROM OUR CEYLON KITCHEN',
    ];
    return liveTags.length ? [...liveTags, ...baseTags] : baseTags;
  }, [offers]);

  const bottomTickerItems = [
    'DINE-IN & RESERVATIONS',
    'LIVE MENU PRICING IN LKR',
    'LIMITED-TIME KITCHEN SPECIALS',
    'CEYLON SPICE KITCHEN & GRILL',
  ];

  const handleClaimOffer = (offer) => {
    window.dispatchEvent(
      new CustomEvent('rms:hero-prefill-reservation', {
        detail: {
          note: `Using live promotion "${offer.name}" (Code: ${offer.code})`,
        },
      })
    );
    document.getElementById('reservation')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleReserveCombo = (combo) => {
    window.dispatchEvent(
      new CustomEvent('rms:hero-prefill-reservation', {
        detail: {
          note: `Interested in combo pairing: ${combo.main.name} + ${combo.companion.name}`,
        },
      })
    );
    document.getElementById('reservation')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="offers" className="deals-section" aria-labelledby="deals-main-heading">
      {/* Top Animated Horizontal Promotional Ticker */}
      <div className="deals-ticker" aria-hidden="true">
        <div className="deals-ticker__track">
          {[0, 1].map((dup) => (
            <div className="deals-ticker__group" key={dup}>
              {topTickerItems.map((text, idx) => (
                <span className="deals-ticker__item" key={`${dup}-${idx}`}>
                  {text}
                  <span className="deals-ticker__dot" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="deals-inner">
        {/* Oversized Editorial Header + Rotating Circular Stamp */}
        <header className="deals-hero">
          <div>
            <span className="deals-hero__eyebrow">
              <Percent size={13} />
              Promotions &amp; Featured Combos
            </span>
            <h2 id="deals-main-heading" className="deals-hero__title">
              <span>GOOD FOOD.</span>
              <em>Better Deals.</em>
            </h2>
            <p className="deals-hero__subtitle">
              Real-time restaurant offers synced directly from our live promotions desk, alongside
              chef-curated combo pairings built from today&apos;s kitchen menu.
            </p>
          </div>

          <div className="deals-rotating-stamp" aria-hidden="true">
            <svg viewBox="0 0 120 120" className="deals-rotating-stamp__svg">
              <defs>
                <path
                  id="dealsStampCircle"
                  d="M 60, 60 m -44, 0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
                />
              </defs>
              <text className="deals-rotating-stamp__text">
                <textPath href="#dealsStampCircle" startOffset="0%">
                  GOOD FOOD • BETTER DEALS • LIVE OFFERS •
                </textPath>
              </text>
            </svg>
            <div className="deals-rotating-stamp__core">
              <Sparkles size={20} />
            </div>
          </div>
        </header>

        {/* Live Backend Promotions & Limited-Time Offers */}
        <div id="live-offers" aria-labelledby="live-offers-heading">
          <div className="deals-block-head">
            <div>
              <h3 id="live-offers-heading">
                Active Promotions &amp; <em>Limited-Time Offers.</em>
              </h3>
            </div>
            <p>
              Every discount below comes directly from our active restaurant promotions — no
              placeholder codes or invented savings.
            </p>
          </div>

          {offerError && (
            <div className="deals-error" role="alert">
              <span>{offerError}</span>
              <button type="button" className="deals-retry" onClick={loadOffers}>
                <RefreshCw size={13} /> Retry
              </button>
            </div>
          )}

          {offerLoading ? (
            <div className="deals-offers-stack" aria-busy="true" aria-label="Loading live promotions">
              <div className="deals-skeleton" />
            </div>
          ) : offers.length > 0 ? (
            <div className="deals-offers-stack">
              {offers.map((offer, index) => {
                const matchingDish = items[index % Math.max(items.length, 1)];
                const visualPhoto = resolveImage(matchingDish, index);
                return (
                  <PromoOfferCard
                    key={offer.id}
                    offer={offer}
                    index={index}
                    visualPhoto={visualPhoto}
                    onClaimOffer={handleClaimOffer}
                  />
                );
              })}
            </div>
          ) : !offerError ? (
            <div className="deals-empty" role="status">
              <span>
                <strong>No active discount promotions right now.</strong> New limited-time offers
                will appear here automatically as soon as they go live.
              </span>
              <a href="#menu" className="deal-cta">
                Explore Full Menu <ArrowRight size={14} />
              </a>
            </div>
          ) : null}
        </div>

        {/* Featured Combo Meals (Live Menu Pairings) */}
        <div className="deals-combos" aria-labelledby="featured-combos-heading">
          <div className="deals-block-head">
            <div>
              <h3 id="featured-combos-heading">
                Featured <em>Combo Meals.</em>
              </h3>
            </div>
            <p>
              Chef-paired dishes from our live menu priced transparently at their combined menu
              rates in LKR.
            </p>
          </div>

          {menuError && (
            <div className="deals-error" role="alert">
              <span>{menuError}</span>
              <button type="button" className="deals-retry" onClick={loadMenuItems}>
                <RefreshCw size={13} /> Retry
              </button>
            </div>
          )}

          {menuLoading ? (
            <div className="deals-combo-grid" aria-busy="true" aria-label="Loading combo meals">
              {[0, 1, 2].map((key) => (
                <div className="deals-skeleton" key={key} />
              ))}
            </div>
          ) : combos.length > 0 ? (
            <div className="deals-combo-grid">
              {combos.map((combo, index) => (
                <FeaturedComboCard
                  key={combo.id}
                  combo={combo}
                  index={index}
                  onReserveCombo={handleReserveCombo}
                />
              ))}
            </div>
          ) : !menuError ? (
            <div className="deals-empty" role="status">
              <span>
                <UtensilsCrossed size={16} style={{ display: 'inline', marginRight: '0.5rem' }} />
                <strong>Featured combos are being prepared.</strong> Add at least two menu dishes to
                display live pairings.
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Bottom Reverse-Scrolling Ticker */}
      <div className="deals-ticker deals-ticker--bottom" aria-hidden="true">
        <div className="deals-ticker__track">
          {[0, 1].map((dup) => (
            <div className="deals-ticker__group" key={dup}>
              {bottomTickerItems.map((text, idx) => (
                <span className="deals-ticker__item" key={`${dup}-${idx}`}>
                  {text}
                  <span className="deals-ticker__dot" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
