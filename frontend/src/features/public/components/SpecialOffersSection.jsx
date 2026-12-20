import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowRight, CalendarDays, Check, Copy, Flame, RefreshCw, Sparkles, UtensilsCrossed } from 'lucide-react';
import { getErrorMessage } from '../../../api/axios';
import { publicMenuApi, publicOffersApi } from '../../../api/endpoints';
import { formatCurrency } from '../../../utils/formatters';
import { use3DTilt } from '../hooks/use3DTilt';
import './special-offers.css';
import './offers-3d.css';

const PROMO_IMAGE = 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1900&q=85';
const MENU_IMAGE = 'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&w=1200&q=82';
const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '');

function imageFor(item) {
  if (!item?.imageUrl) return MENU_IMAGE;
  return item.imageUrl.startsWith('http') || item.imageUrl.startsWith('data:')
    ? item.imageUrl
    : `${API_ORIGIN}${item.imageUrl}`;
}

function itemPrice(item) {
  return item?.variants?.find((variant) => variant.isDefault)?.price ?? item?.basePrice ?? 0;
}

function currentOfferValue(offer) {
  if (offer.type === 'PERCENTAGE') {
    return `${Number(offer.value).toLocaleString('en-LK', { maximumFractionDigits: 2 })}%`;
  }
  return formatCurrency(offer.value, 'LKR', 0);
}

function offerTerms(offer) {
  const details = [];
  if (offer.minOrderAmount > 0) details.push(`Minimum spend ${formatCurrency(offer.minOrderAmount, 'LKR', 0)}`);
  if (offer.maxDiscount) details.push(`Maximum saving ${formatCurrency(offer.maxDiscount, 'LKR', 0)}`);
  if (offer.endsAt) {
    details.push(`Valid through ${new Intl.DateTimeFormat('en-LK', {
      timeZone: 'Asia/Colombo', day: 'numeric', month: 'short', year: 'numeric',
    }).format(new Date(offer.endsAt))}`);
  }
  return details;
}

function offerDescription(offer) {
  const value = currentOfferValue(offer);
  return offer.type === 'PERCENTAGE'
    ? `${value} off eligible orders${offer.maxDiscount ? `, up to ${formatCurrency(offer.maxDiscount, 'LKR', 0)}` : ''}.`
    : `${formatCurrency(offer.value, 'LKR', 0)} off an eligible order.`;
}

function makeSuggestedPairings(items) {
  const mains = items.filter((item) => /main|rice|curry|kottu|grill|signature/i.test(item.categoryName));
  const companions = items.filter((item) => /beverage|drink|dessert|sweet/i.test(item.categoryName));
  const selectedMains = mains.length ? mains : items;
  const selectedCompanions = companions.length
    ? companions
    : items.filter((item) => !selectedMains.some((main) => main.id === item.id));

  if (!selectedMains.length || !selectedCompanions.length) return [];

  return selectedMains.slice(0, 3).map((main, index) => ({
    id: `${main.id}-${selectedCompanions[index % selectedCompanions.length].id}`,
    main,
    companion: selectedCompanions[index % selectedCompanions.length],
  }));
}

function OfferCard({ offer, index }) {
  const terms = offerTerms(offer);
  const tiltRef = use3DTilt({ maxTilt: 7.5, smoothness: 0.13 });
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(offer.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="public-offer-3d-stage">
      <article ref={tiltRef} className={`public-offer-card public-offer-card--3d public-offer-card--${index % 3}`}>
        <div className="public-offer-3d__foil" aria-hidden="true" />
        <div className="public-offer-card__topline">
          <span className="public-offer-card__icon"><Sparkles size={17} aria-hidden="true" /></span>
          <span className="public-offer-card__kind">VIP Dining Pass</span>
        </div>
        <div className="public-offer-card__amount">
          <strong>{currentOfferValue(offer)}</strong>
          <span>OFF</span>
        </div>
        <h3>{offer.name}</h3>
        <p className="public-offer-card__description">{offerDescription(offer)}</p>
        <div className="public-offer-card__code">
          <div className="public-offer-card__code-row">
            <div>
              <span>Use offer code</span>
              <strong>{offer.code}</strong>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className={`public-offer-card__copy-btn${copied ? ' is-copied' : ''}`}
              aria-label={`Copy offer code ${offer.code}`}
            >
              {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
        {!!terms.length && (
          <ul className="public-offer-card__terms">
            {terms.map((term) => <li key={term}><CalendarDays size={13} aria-hidden="true" /> {term}</li>)}
          </ul>
        )}
        <a className="public-offer-card__link" href="#menu">
          Explore the menu <ArrowRight size={15} aria-hidden="true" />
        </a>
      </article>
    </div>
  );
}

function PairingCard({ pairing }) {
  const total = itemPrice(pairing.main) + itemPrice(pairing.companion);
  return (
    <article className="public-pairing-card">
      <div className="public-pairing-card__visual">
        <img src={imageFor(pairing.main)} alt={pairing.main.name} loading="lazy" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = MENU_IMAGE; }} />
        <span className="public-pairing-card__label"><Flame size={13} aria-hidden="true" /> Suggested pairing</span>
        <div className="public-pairing-card__companion">
          <img src={imageFor(pairing.companion)} alt={pairing.companion.name} loading="lazy" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = MENU_IMAGE; }} />
        </div>
      </div>
      <div className="public-pairing-card__body">
        <div className="public-pairing-card__items">
          <div><span>{pairing.main.categoryName}</span><strong>{pairing.main.name}</strong></div>
          <span className="public-pairing-card__plus" aria-hidden="true">+</span>
          <div><span>{pairing.companion.categoryName}</span><strong>{pairing.companion.name}</strong></div>
        </div>
        <div className="public-pairing-card__footer">
          <span><small>Combined menu price</small><strong>{formatCurrency(total, 'LKR', 0)}</strong></span>
          <a href="#menu" aria-label={`View ${pairing.main.name} and ${pairing.companion.name} on the menu`}>
            View dishes <ArrowRight size={14} aria-hidden="true" />
          </a>
        </div>
        <p className="public-pairing-card__note">Suggested pairing from the current menu. Items are priced individually; no bundle discount is applied.</p>
      </div>
    </article>
  );
}

function SectionError({ message, onRetry }) {
  return (
    <div className="public-specials__error" role="alert">
      <span>{message}</span>
      <button type="button" onClick={onRetry}><RefreshCw size={14} aria-hidden="true" /> Retry</button>
    </div>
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
      setOfferError(getErrorMessage(error, 'Offers are temporarily unavailable.'));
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
      setMenuError(getErrorMessage(error, 'Menu pairings are temporarily unavailable.'));
    } finally {
      setMenuLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOffers();
    loadMenuItems();
  }, [loadOffers, loadMenuItems]);

  const pairings = useMemo(() => makeSuggestedPairings(items), [items]);

  return (
    <section id="offers" className="public-specials" aria-labelledby="specials-title">
      <div className="public-specials__container public-container">
        <div className="public-specials__banner">
          <img className="public-specials__banner-image" src={PROMO_IMAGE} alt="A freshly grilled meal served for sharing" loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
          <div className="public-specials__banner-shade" aria-hidden="true" />
          <div className="public-specials__banner-copy">
            <span className="public-specials__banner-eyebrow"><Sparkles size={14} aria-hidden="true" /> Gather a little closer</span>
            <h2 id="specials-title">Good things<br />are <em>on the table.</em></h2>
            <p>Thoughtful offers, island flavours, and more reasons to make an evening of it.</p>
            <a className="public-button public-button--light" href="#live-offers">
              See what’s on <ArrowDownRight size={16} aria-hidden="true" />
            </a>
          </div>
          <div className="public-specials__banner-stamp" aria-hidden="true">
            <span>CEYLON</span><strong>made<br />to share</strong><Sparkles size={15} />
          </div>
        </div>

        <div id="live-offers" className="public-specials__offers" aria-labelledby="offers-heading">
          <div className="public-specials__section-heading">
            <div>
              <span className="public-eyebrow">A little extra joy</span>
              <h2 id="offers-heading">Offers worth <em>sharing.</em></h2>
            </div>
            <p>Only current offers from the restaurant’s live promotions are shown here.</p>
          </div>

          {offerError && <SectionError message={offerError} onRetry={loadOffers} />}
          {offerLoading ? (
            <div className="public-offer-grid" aria-label="Loading current offers" aria-busy="true">
              {[0, 1, 2].map((key) => <div className="public-offer-skeleton" key={key} />)}
            </div>
          ) : offers.length ? (
            <div className="public-offer-grid">
              {offers.map((offer, index) => <OfferCard offer={offer} index={index} key={offer.id} />)}
            </div>
          ) : !offerError ? (
            <div className="public-specials__empty" role="status">
              <Sparkles size={21} aria-hidden="true" />
              <span><strong>No active offers right now.</strong> Our next little treat will appear here.</span>
            </div>
          ) : null}
        </div>

        <div className="public-specials__pairings" aria-labelledby="pairings-heading">
          <div className="public-specials__section-heading public-specials__section-heading--pairings">
            <div>
              <span className="public-eyebrow">A table set for good company</span>
              <h2 id="pairings-heading">Made to go <em>together.</em></h2>
            </div>
            <p>Suggested pairings made from dishes on our current menu. Prices are the listed menu prices, with no bundle discount.</p>
          </div>

          {menuError && <SectionError message={menuError} onRetry={loadMenuItems} />}
          {menuLoading ? (
            <div className="public-pairing-grid" aria-label="Loading menu pairings" aria-busy="true">
              {[0, 1].map((key) => <div className="public-pairing-skeleton" key={key} />)}
            </div>
          ) : pairings.length ? (
            <div className="public-pairing-grid">
              {pairings.map((pairing) => <PairingCard pairing={pairing} key={pairing.id} />)}
            </div>
          ) : !menuError ? (
            <div className="public-specials__empty public-specials__empty--pairings" role="status">
              <UtensilsCrossed size={21} aria-hidden="true" />
              <span><strong>Pairings are on their way.</strong> We need at least two available dishes to suggest a combination.</span>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
