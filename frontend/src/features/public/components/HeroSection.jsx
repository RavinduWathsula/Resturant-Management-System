import { useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, Sparkles } from 'lucide-react';

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&fm=jpg&q=85&w=2200';

export function HeroSection() {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <main id="home" className="public-hero">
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

          <p id="about" className="public-hero__intro">
            A little fire, a lot of flavour. Gather around for soulful Ceylonese cooking,
            thoughtful pours, and the kind of evening that lingers.
          </p>

          <div className="public-hero__actions">
            <a id="menu" className="public-button public-button--primary" href="#menu">
              Explore Our Menu <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a id="contact" className="public-button public-button--secondary" href="#contact">
              Reserve a Table <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>

          <div id="offers" className="public-hero__note">
            <span className="public-hero__note-icon" aria-hidden="true">
              <Sparkles size={17} />
            </span>
            <span>
              <strong>A little something extra</strong>
              <small>Join us for a welcome drink on your first visit.</small>
            </span>
          </div>

          <a className="public-hero__scroll" href="#gallery" aria-label="Scroll to discover the restaurant">
            <span>Scroll to discover</span>
            <ArrowDown size={15} aria-hidden="true" />
          </a>
        </section>

        <figure id="gallery" className={`public-hero__visual${imageFailed ? ' public-hero__visual--fallback' : ''}`}>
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

          <div className="public-hero__offer-badge">
            <span>Made with</span>
            <strong>island<br />spice</strong>
            <Sparkles size={15} aria-hidden="true" />
          </div>

          <figcaption className="public-hero__image-caption">
            <span className="public-hero__caption-mark" aria-hidden="true">C</span>
            <span>
              <strong>Rooted in Ceylon</strong>
              <small>Made to be shared</small>
            </span>
            <span className="public-hero__caption-line" aria-hidden="true" />
          </figcaption>
        </figure>
      </div>

      <div className="public-hero__ornament public-hero__ornament--bottom" aria-hidden="true" />
    </main>
  );
}
