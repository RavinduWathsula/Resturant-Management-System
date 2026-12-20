import { useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, Flame, Sparkles } from 'lucide-react';
import { usePublicRestaurant } from '../PublicRestaurantContext';
import { use3DTilt } from '../hooks/use3DTilt';
import { EmberCanvas } from './EmberCanvas';
import './hero-3d.css';

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&fm=jpg&q=85&w=2200';

export function HeroSection() {
  const [imageFailed, setImageFailed] = useState(false);
  const { contact } = usePublicRestaurant();
  const tiltRef = use3DTilt({ maxTilt: 8, smoothness: 0.11 });

  const cityLabel = contact?.address ? contact.address.split(',').slice(-2).join(',').trim() : 'Colombo, Sri Lanka';

  return (
    <section id="home" className="public-hero" aria-labelledby="hero-title">
      <EmberCanvas count={34} />
      <div className="public-hero__ornament public-hero__ornament--top" aria-hidden="true" />
      <div className="public-hero__inner public-container">
        <section className="public-hero__copy public-reveal" aria-labelledby="hero-title">
          <div className="public-hero__kicker">
            <span className="public-hero__kicker-rule" />
            <span>Colombo dining, with a little soul</span>
          </div>

          <h1 id="hero-title" className="public-hero__title">
            Good food.
            <br />
            <span>Great mood.</span>
            <br />
            Unforgettable
            <br className="public-hero__title-break" /> moments.
          </h1>

          <p className="public-hero__intro">
            A little fire, a lot of flavour. Gather around for soulful Ceylonese cooking,
            thoughtful pours, and the kind of evening that lingers.
          </p>

          <div className="public-hero__actions">
            <a className="public-button public-button--primary" href="#menu">
              Explore Our Menu <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a className="public-button public-button--secondary" href="#reservation">
              Reserve a Table <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>

          <div className="public-hero__note">
            <span className="public-hero__note-icon" aria-hidden="true">
              <Sparkles size={17} />
            </span>
            <span>
              <strong>Rooted in Ceylon</strong>
              <small>Island flavours, made for sharing.</small>
            </span>
          </div>

          <a className="public-hero__scroll" href="#gallery" aria-label="Scroll to discover the restaurant">
            <span>Scroll to discover</span>
            <ArrowDown size={15} aria-hidden="true" />
          </a>
        </section>

        <div className="public-hero__stage">
          <div className="public-hero__floor-shadow" aria-hidden="true" />
          <figure
            ref={tiltRef}
            className={`public-hero__visual public-hero__visual--3d${
              imageFailed ? ' public-hero__visual--fallback' : ''
            }`}
          >
            {!imageFailed && (
              <img
                className="public-hero__image"
                src={HERO_IMAGE}
                alt="A colorful spread of Sri Lankan curries, rice, and fresh accompaniments"
                fetchPriority="high"
                decoding="async"
                onError={() => setImageFailed(true)}
              />
            )}
            {imageFailed && (
              <div className="public-hero__image-fallback" role="img" aria-label="Warm illustrated Ceylon spice colors">
                <span>Gather around</span>
                <strong>Flavour lives here.</strong>
              </div>
            )}
            <div className="public-hero__image-wash" aria-hidden="true" />
            <div className="public-hero__glare" aria-hidden="true" />

            <div className="public-hero__offer-badge">
              <span className="public-hero__badge-orbit" aria-hidden="true" />
              <span>Made with</span>
              <strong>
                island
                <br />
                spice
              </strong>
              <Sparkles size={15} aria-hidden="true" />
            </div>

            <div className="public-hero__live-pill" aria-label="Kitchen status">
              <span className="public-hero__live-dot" aria-hidden="true" />
              <span className="public-hero__live-text">
                <strong>Wood-Fire Grill Live</strong>
                <small>{cityLabel}</small>
              </span>
              <Flame size={15} className="text-amber-400 shrink-0" aria-hidden="true" />
            </div>

            <figcaption className="public-hero__image-caption">
              <span className="public-hero__caption-mark" aria-hidden="true">
                C
              </span>
              <span>
                <strong>Rooted in Ceylon</strong>
                <small>Made to be shared</small>
              </span>
              <span className="public-hero__caption-line" aria-hidden="true" />
            </figcaption>
          </figure>
        </div>
      </div>

      <div className="public-hero__ornament public-hero__ornament--bottom" aria-hidden="true" />
    </section>
  );
}
