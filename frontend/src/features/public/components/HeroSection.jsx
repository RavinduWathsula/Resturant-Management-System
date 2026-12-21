import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, CalendarDays, Flame, Sparkles, Users } from 'lucide-react';
import { usePublicRestaurant } from '../PublicRestaurantContext';
import { use3DTilt } from '../hooks/use3DTilt';
import { EmberCanvas } from './EmberCanvas';
import './hero-3d.css';

const SPOTLIGHT_COURSES = [
  {
    id: 'spice',
    code: '01',
    shortLabel: '01 • Spice Table',
    tag: 'Signature Feast',
    title: 'Ceylon Spice Table',
    description: 'Slow-roasted island curries, fragrant basmati, and handmade accompaniments.',
    image:
      'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&fm=jpg&q=85&w=2200',
    alt: 'A colorful spread of Sri Lankan curries, rice, and fresh accompaniments',
  },
  {
    id: 'grill',
    code: '02',
    shortLabel: '02 • Wood-Fire',
    tag: 'Open Flame',
    title: 'Char-Grilled Seer & Cuttlefish',
    description: 'Seared over glowing embers with chilli garlic butter and coastal herbs.',
    image:
      'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&fm=jpg&q=85&w=1900',
    alt: 'Freshly grilled signature seafood and meats plated for sharing',
  },
  {
    id: 'ambiance',
    code: '03',
    shortLabel: '03 • The Room',
    tag: 'Evening Ambiance',
    title: 'Candlelit Colombo Dining',
    description: 'Intimate indoor tables, open-air garden terrace, and private VIP lounge.',
    image:
      'https://images.unsplash.com/photo-1744242540661-19880b2f9691?auto=format&fit=crop&fm=jpg&q=85&w=1900',
    alt: 'Warmly lit luxury restaurant dining room ready for evening service',
  },
];

const MARQUEE_ITEMS = [
  'Ceylon Wood-Fire Grill',
  'Fresh Island Spices',
  'Main Dining Hall',
  'Garden Terrace Courtyard',
  'Private VIP Lounge',
  'Handcrafted Curries & Kottu',
  'Live Table Reservations',
];

function todayColomboIso() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${map.year}-${map.month}-${map.day}`;
}

export function HeroSection() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failedSlides, setFailedSlides] = useState({});
  const [quickGuests, setQuickGuests] = useState('2');
  const [quickDate, setQuickDate] = useState(todayColomboIso);
  const { contact } = usePublicRestaurant();
  const tiltRef = use3DTilt({ maxTilt: 8, smoothness: 0.11 });

  const minDate = todayColomboIso();
  const course = SPOTLIGHT_COURSES[activeSlide];
  const cityLabel = contact?.address
    ? contact.address.split(',').slice(-2).join(',').trim()
    : 'Colombo, Sri Lanka';

  // Gentle auto-cycle across the 3 signature spotlights (pauses on hover)
  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      setActiveSlide((i) => (i + 1) % SPOTLIGHT_COURSES.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [paused]);

  const handleQuickBook = (e) => {
    e.preventDefault();
    window.dispatchEvent(
      new CustomEvent('rms:hero-prefill-reservation', {
        detail: { date: quickDate, partySize: quickGuests },
      })
    );
    document.getElementById('reservation')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const imageFailed = !!failedSlides[course.id];

  return (
    <section id="home" className="public-hero public-hero--advanced" aria-labelledby="hero-title">
      <EmberCanvas count={38} />
      <div className="public-hero__ornament public-hero__ornament--top" aria-hidden="true" />

      <div className="public-hero__inner public-container">
        <section className="public-hero__copy public-reveal" aria-labelledby="hero-title">
          <div className="public-hero__kicker">
            <span className="public-hero__kicker-rule" />
            <span>Colombo Flagship • Authentic Ceylon Grill</span>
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

          {/* Instant Hero Quick-Reserve Bar */}
          <form className="public-hero__quickbook" onSubmit={handleQuickBook} aria-label="Quick table finder">
            <label className="public-hero__qb-field" aria-label="Reservation date">
              <CalendarDays size={15} aria-hidden="true" />
              <input
                type="date"
                min={minDate}
                value={quickDate}
                onChange={(e) => setQuickDate(e.target.value)}
                required
              />
            </label>
            <label className="public-hero__qb-field" aria-label="Number of guests">
              <Users size={15} aria-hidden="true" />
              <select value={quickGuests} onChange={(e) => setQuickGuests(e.target.value)}>
                {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} {n === 1 ? 'Guest' : 'Guests'}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="public-hero__qb-submit">
              Find a Table <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          </form>

          <div className="public-hero__actions">
            <a className="public-button public-button--primary" href="#menu">
              Explore Our Menu <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a className="public-button public-button--secondary" href="#offers">
              VIP Dining Offers <Sparkles size={15} aria-hidden="true" />
            </a>
          </div>

          <div className="public-hero__metrics" aria-label="Restaurant highlights">
            <div className="public-hero__metric">
              <strong>3 Zones</strong>
              <span>Hall, Garden &amp; VIP</span>
            </div>
            <div className="public-hero__metric">
              <strong>100%</strong>
              <span>Fresh Island Spices</span>
            </div>
            <div className="public-hero__metric">
              <strong>Live</strong>
              <span>Instant Booking</span>
            </div>
          </div>
        </section>

        {/* Interactive 3D Multi-Course Arched Stage */}
        <div
          className="public-hero__stage"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="public-hero__floor-shadow" aria-hidden="true" />
          <figure
            ref={tiltRef}
            className={`public-hero__visual public-hero__visual--3d${
              imageFailed ? ' public-hero__visual--fallback' : ''
            }`}
          >
            {!imageFailed && (
              <img
                key={course.id}
                className="public-hero__image public-hero__image--animated"
                src={course.image}
                alt={course.alt}
                fetchPriority="high"
                decoding="async"
                onError={() => setFailedSlides((prev) => ({ ...prev, [course.id]: true }))}
              />
            )}
            {imageFailed && (
              <div className="public-hero__image-fallback" role="img" aria-label={course.alt}>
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

            <div className="public-hero__spotlight-dock">
              <div className="public-hero__spotlight-top">
                <div>
                  <span className="public-hero__spotlight-tag">{course.tag}</span>
                  <h2 className="public-hero__spotlight-title">{course.title}</h2>
                  <p className="public-hero__spotlight-desc">{course.description}</p>
                </div>
                <a
                  href="#menu"
                  className="shrink-0 rounded-full border border-amber-300/40 bg-amber-400/15 p-2 text-amber-200 hover:bg-amber-400 hover:text-slate-950 transition"
                  aria-label="Explore full menu"
                >
                  <ArrowUpRight size={15} />
                </a>
              </div>

              <div className="public-hero__spotlight-tabs" role="tablist" aria-label="Hero showcase scenes">
                {SPOTLIGHT_COURSES.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === activeSlide}
                    onClick={() => setActiveSlide(idx)}
                    className={`public-hero__spotlight-tab${idx === activeSlide ? ' is-active' : ''}`}
                  >
                    {slide.shortLabel}
                  </button>
                ))}
              </div>
            </div>
          </figure>
        </div>
      </div>

      {/* Infinite Luxury Editorial Marquee Ticker */}
      <div className="public-hero__marquee" aria-hidden="true">
        <div className="public-hero__marquee-track">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span className="public-hero__marquee-item" key={`${item}-${idx}`}>
              <Sparkles size={12} className="public-hero__marquee-star" />
              {item}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
