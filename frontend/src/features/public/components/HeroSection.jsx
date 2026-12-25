import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Flame, Leaf, Sparkles, UtensilsCrossed } from 'lucide-react';
import { usePublicRestaurant } from '../PublicRestaurantContext';
import { use3DTilt } from '../hooks/use3DTilt';
import './hero-3d.css';

const MAIN_PLATE_IMG =
  'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&fm=jpg&q=85&w=1800';
const TOP_ORB_IMG =
  'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=82';
const BOTTOM_ORB_IMG =
  'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=900&q=82';

const HEADLINE_LINES = [
  { text: 'GOOD FOOD.', className: '' },
  { text: 'Big Mood.', className: 'public-ed-hero__line--accent' },
  { text: 'ZERO BORING BITES.', className: 'public-ed-hero__line--burgundy' },
];

const MARQUEE_WORDS = [
  'GOOD FOOD • BIG MOOD',
  'ZERO BORING BITES',
  'WOOD-FIRE CEYLON GRILL',
  'HAND-ROASTED SPICES',
  'COLOMBO FLAGSHIP DINING',
  'GARDEN TERRACE & VIP LOUNGE',
];

function AnimatedLine({ text, startDelay, className = '' }) {
  const words = text.split(' ');
  let charOffset = 0;

  return (
    <span className={`public-ed-hero__line ${className}`}>
      {words.map((word, wordIdx) => {
        const wordStart = charOffset;
        charOffset += word.length + 1;
        return (
          <span key={`${word}-${wordIdx}`} className="public-ed-hero__word">
            {Array.from(word).map((char, idx) => (
              <span
                key={`${char}-${idx}`}
                className="public-ed-hero__char"
                style={{ '--char-delay': `${startDelay + (wordStart + idx) * 22}ms` }}
              >
                {char}
              </span>
            ))}
            {wordIdx < words.length - 1 ? '\u00A0' : ''}
          </span>
        );
      })}
    </span>
  );
}

export function HeroSection() {
  const [mainFailed, setMainFailed] = useState(false);
  const { contact } = usePublicRestaurant();
  const orbTiltRef = use3DTilt({ maxTilt: 7, smoothness: 0.12 });

  const cityLabel = contact?.address
    ? contact.address.split(',').slice(-2).join(',').trim()
    : 'Colombo, Sri Lanka';

  return (
    <section id="home" className="public-ed-hero" aria-labelledby="hero-title">
      {/* Subtle drifting background organic blobs */}
      <div className="public-ed-hero__blob public-ed-hero__blob--one" aria-hidden="true" />
      <div className="public-ed-hero__blob public-ed-hero__blob--two" aria-hidden="true" />

      <div className="public-container public-ed-hero__grid">
        {/* LEFT SIDE: Asymmetric Editorial Headline & CTAs */}
        <div className="public-ed-hero__copy">
          <div className="public-ed-hero__labels">
            <span className="public-ed-hero__tag public-ed-hero__tag--blush">
              <Sparkles size={12} aria-hidden="true" /> Ceylon Spice Kitchen
            </span>
            <span className="public-ed-hero__tag public-ed-hero__tag--live">
              <span className="public-ed-hero__live-dot" aria-hidden="true" />
              Live Fire • {cityLabel}
            </span>
          </div>

          <h1 id="hero-title" className="public-ed-hero__headline" aria-label="Good Food. Big Mood. Zero Boring Bites.">
            {HEADLINE_LINES.map((line, i) => (
              <AnimatedLine
                key={line.text}
                text={line.text}
                className={line.className}
                startDelay={i * 190}
              />
            ))}
          </h1>

          <p className="public-ed-hero__desc">
            Bold island spices, smoky wood-fire plates, and vibrant pours crafted for unhurried
            evenings. Step into Colombo’s most expressive dining table.
          </p>

          <div className="public-ed-hero__actions">
            <a className="public-ed-btn public-ed-btn--primary" href="#menu">
              <span>Explore Menu</span>
              <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a className="public-ed-btn public-ed-btn--outline" href="#reservation">
              <span>Reserve Table</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>

          <div className="public-ed-hero__micro" aria-label="Dining highlights">
            <span>
              <Flame size={14} aria-hidden="true" /> Open-Flame Grill
            </span>
            <span>
              <Leaf size={14} aria-hidden="true" /> Whole Island Spices
            </span>
            <span>
              <UtensilsCrossed size={14} aria-hidden="true" /> 3 Signature Dining Zones
            </span>
          </div>
        </div>

        {/* RIGHT SIDE: Oversized Circular Food Composition + Layered Orbs */}
        <div className="public-ed-hero__stage">
          <div className="public-ed-hero__orbit-ring" aria-hidden="true" />
          <div className="public-ed-hero__orbit-ring public-ed-hero__orbit-ring--inner" aria-hidden="true" />

          {/* Main Oversized Circular Plate (scales & rotates into position + 3D hover tilt) */}
          <div ref={orbTiltRef} className="public-ed-hero__main-orb-wrap">
            <div className="public-ed-hero__main-orb">
              {!mainFailed ? (
                <img
                  src={MAIN_PLATE_IMG}
                  alt="Overhead circular spread of signature Sri Lankan curries, spiced rice, and vibrant accompaniments"
                  fetchPriority="high"
                  decoding="async"
                  onError={() => setMainFailed(true)}
                />
              ) : (
                <div className="grid h-full w-full place-items-center bg-[#f7e6ec] text-[#850d35] font-bold">
                  Ceylon Spice Feast
                </div>
              )}
            </div>
          </div>

          {/* Layered Circular Satellite Food Photography */}
          <div className="public-ed-hero__sub-orb public-ed-hero__sub-orb--top" aria-hidden="true">
            <img src={TOP_ORB_IMG} alt="" loading="eager" decoding="async" />
          </div>
          <div className="public-ed-hero__sub-orb public-ed-hero__sub-orb--bottom" aria-hidden="true">
            <img src={BOTTOM_ORB_IMG} alt="" loading="eager" decoding="async" />
          </div>

          {/* Floating Ingredient Decorations */}
          <div className="public-ed-hero__ingredient public-ed-hero__ingredient--one" aria-hidden="true">
            <Flame size={14} /> Roasted Kochchi &amp; Pepper
          </div>
          <div className="public-ed-hero__ingredient public-ed-hero__ingredient--two" aria-hidden="true">
            <Leaf size={14} /> Fresh Curry Leaf &amp; Lime
          </div>

          {/* Promotional Circular Badge */}
          <a href="#offers" className="public-ed-hero__promo-sticker" aria-label="View current dining offers">
            <span>Dine-In</span>
            <strong>10% OFF</strong>
            <small>WELCOME10</small>
          </a>
        </div>
      </div>

      {/* Expressive Marquee Typography Band */}
      <div className="public-ed-hero__marquee" aria-hidden="true">
        <div className="public-ed-hero__marquee-track">
          {[...MARQUEE_WORDS, ...MARQUEE_WORDS].map((word, idx) => (
            <span className="public-ed-hero__marquee-item" key={`${word}-${idx}`}>
              <Sparkles size={13} />
              {word}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
