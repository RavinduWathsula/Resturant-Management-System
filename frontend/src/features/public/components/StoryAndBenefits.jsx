import { useEffect, useRef, useState } from 'react';
import {
  Armchair,
  ArrowUpRight,
  ChefHat,
  Flame,
  Heart,
  Leaf,
  MapPin,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { usePublicRestaurant } from '../PublicRestaurantContext';
import { useRevealInView } from '../hooks/useRevealInView';
import './story-editorial.css';

// Editable storytelling photography & narrative placeholders (no invented history, awards, or chef credentials)
const STORY_PHOTOS = {
  interior:
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1500&q=85',
  foodPrimary:
    'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&w=900&q=84',
  foodSecondary:
    'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=84',
};

const PASSION_STRIP_MOMENTS = [
  {
    id: 'prep-spices',
    tag: '01 • Preparation',
    title: 'Freshly Measured Spices & Daily Mise en Place',
    shape: 'passion-frame--arch',
    image:
      'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=1000&q=82',
  },
  {
    id: 'prep-flame',
    tag: '02 • Live Kitchen',
    title: 'Cooked Fresh to Order Over High Heat',
    shape: 'passion-frame--wide',
    image:
      'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1100&q=82',
  },
  {
    id: 'prep-plating',
    tag: '03 • Craftsmanship',
    title: 'Thoughtful Plating Before Every Serve',
    shape: 'passion-frame--square',
    image:
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1000&q=82',
  },
  {
    id: 'exp-drinks',
    tag: '04 • Refreshments',
    title: 'Handcrafted Beverages & Table Pairings',
    shape: 'passion-frame--pill',
    image:
      'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=1000&q=82',
  },
  {
    id: 'exp-table',
    tag: '05 • Shared Moments',
    title: 'Tables Set for Unhurried Conversation',
    shape: 'passion-frame--wide',
    image:
      'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1100&q=82',
  },
  {
    id: 'exp-ambience',
    tag: '06 • Atmosphere',
    title: 'Warm Lighting & Welcoming Dining Spaces',
    shape: 'passion-frame--arch',
    image:
      'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1000&q=82',
  },
];

export function StoryAndBenefits() {
  const { contact } = usePublicRestaurant();
  const [aboutRef, aboutInView] = useRevealInView({ threshold: 0.12 });
  const [stripRef, stripInView] = useRevealInView({ threshold: 0.12 });
  const collageRef = useRef(null);
  const [parallaxOffset, setParallaxOffset] = useState(0);

  const restaurantName = contact?.name || 'Our Restaurant';
  const restaurantTagline =
    contact?.tagline ||
    'A welcoming table where fresh ingredients, attentive cooking, and good company come together.';

  // Lightweight GPU-friendly scroll parallax for the overlapping food images
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    let rafId = null;
    const updateParallax = () => {
      rafId = null;
      const el = collageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight || 800;
      const progress = (viewportH * 0.5 - (rect.top + rect.height * 0.5)) / viewportH;
      const clamped = Math.max(-1, Math.min(1, progress));
      setParallaxOffset(clamped * 22);
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const pillars = [
    {
      num: '01',
      icon: Heart,
      title: 'Restaurant Story',
      text: `${restaurantName} was created as a gathering place for honest food and warm hospitality — a space where guests can slow down and enjoy every course together.`,
    },
    {
      num: '02',
      icon: UtensilsCrossed,
      title: 'Food Philosophy',
      text: 'We focus on balanced flavours, generous portions, and recipes cooked fresh to order rather than rushed shortcuts.',
    },
    {
      num: '03',
      icon: Leaf,
      title: 'Fresh Ingredients',
      text: 'Every service starts with carefully sourced produce, aromatic whole spices, and quality ingredients prepared fresh in our kitchen.',
    },
    {
      num: '04',
      icon: ChefHat,
      title: 'Chef Expertise',
      text: 'Our dedicated kitchen team coordinates across specialized prep, grill, and plating stations to keep every dish consistent from first bite to last.',
    },
    {
      num: '05',
      icon: Armchair,
      title: 'Restaurant Atmosphere',
      text: 'Designed for relaxed lunches, intimate dinners, and family celebrations — with comfortable seating, warm lighting, and attentive table service.',
    },
  ];

  return (
    <>
      {/* SECTION 1 — "MORE THAN JUST A MEAL." */}
      <section
        id="about"
        ref={aboutRef}
        className={`story-editorial ${aboutInView ? 'is-inview' : ''}`}
        aria-labelledby="story-editorial-title"
      >
        <div className="story-editorial__shape-blob" aria-hidden="true" />
        <div className="story-editorial__shape-ring" aria-hidden="true" />

        <div className="story-editorial__container">
          <header className="story-editorial__header story-reveal">
            <div>
              <span className="story-editorial__kicker">
                <Sparkles size={13} />
                Our Story • About Us
              </span>
              <h2 id="story-editorial-title" className="story-editorial__title">
                MORE THAN
                <em>Just a Meal.</em>
              </h2>
            </div>

            <div className="story-editorial__intro">
              <p className="story-editorial__lead">{restaurantTagline}</p>
              {contact?.address && (
                <span className="story-editorial__location">
                  <MapPin size={14} />
                  {contact.address}
                </span>
              )}
            </div>
          </header>

          <div className="story-stage">
            {/* Left: Large Photographic Composition with Overlapping Food & Parallax */}
            <div ref={collageRef} className="story-collage story-reveal">
              <div className="story-collage__accent-panel" aria-hidden="true" />

              <div className="story-collage__interior">
                <img
                  src={STORY_PHOTOS.interior}
                  alt={`Warm dining interior at ${restaurantName}`}
                  loading="lazy"
                  decoding="async"
                />
              </div>

              <div
                className="story-collage__food-arch"
                style={{ transform: `translate3d(0, ${-parallaxOffset}px, 0)` }}
                aria-hidden="true"
              >
                <img
                  src={STORY_PHOTOS.foodSecondary}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </div>

              <div
                className="story-collage__food-orb"
                style={{ transform: `translate3d(0, ${parallaxOffset}px, 0)` }}
                aria-hidden="true"
              >
                <img
                  src={STORY_PHOTOS.foodPrimary}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </div>

              <span className="story-float-label story-float-label--top public-float-slow">
                <Flame size={13} />
                Cooked Fresh to Order
              </span>

              <span className="story-float-label story-float-label--burgundy story-float-label--bottom public-float-reverse">
                <Sparkles size={13} />
                Warm Dining Atmosphere
              </span>
            </div>

            {/* Right: 5 Storytelling Pillars */}
            <div className="story-reveal story-reveal--delay">
              <div className="story-pillars">
                {pillars.map((pillar) => {
                  const Icon = pillar.icon;
                  return (
                    <article key={pillar.num} className="story-pillar">
                      <span className="story-pillar__icon" aria-hidden="true">
                        <Icon size={20} />
                      </span>
                      <div>
                        <div className="story-pillar__meta">
                          <span className="story-pillar__num">{pillar.num}</span>
                          <h3 className="story-pillar__title">{pillar.title}</h3>
                        </div>
                        <p className="story-pillar__text">{pillar.text}</p>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="story-editorial__actions">
                <a className="public-button public-button--primary" href="#reservation">
                  Reserve Your Table <ArrowUpRight size={16} />
                </a>
                <a className="public-button public-button--secondary" href="#menu">
                  Explore the Menu
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2 — "MADE WITH LOVE. SERVED WITH PASSION." */}
      <section
        id="why-us"
        ref={stripRef}
        className={`passion-strip-section ${stripInView ? 'is-inview' : ''}`}
        aria-labelledby="passion-strip-title"
      >
        <header className="passion-strip__header story-reveal">
          <div>
            <span className="passion-strip__eyebrow">
              <Heart size={13} />
              Inside the Kitchen &amp; Dining Room
            </span>
            <h2 id="passion-strip-title" className="passion-strip__title">
              MADE WITH LOVE.
              <em>Served with Passion.</em>
            </h2>
          </div>

          <p className="passion-strip__sub">
            From careful morning prep to the warmth of the evening dining room, every detail is
            shaped around genuine hospitality and memorable food.
          </p>
        </header>

        {/* Horizontal Image Strip — Food Preparation & Restaurant Experiences */}
        <div
          className="passion-marquee"
          aria-label="Food preparation and restaurant experience gallery"
        >
          <div className="passion-marquee__track">
            {[0, 1].map((dup) => (
              <div className="passion-marquee__group" key={dup} aria-hidden={dup === 1}>
                {PASSION_STRIP_MOMENTS.map((moment) => (
                  <figure key={`${dup}-${moment.id}`} className={`passion-frame ${moment.shape}`}>
                    <img
                      src={moment.image}
                      alt={moment.title}
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="passion-frame__shade" aria-hidden="true" />
                    <figcaption className="passion-frame__caption">
                      <span className="passion-frame__tag">{moment.tag}</span>
                      <div className="passion-frame__title">{moment.title}</div>
                    </figcaption>
                  </figure>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="passion-strip__footer">
          <p className="passion-strip__note">
            Every plate is prepared fresh — every table is set for you.
          </p>
          <div className="passion-strip__ctas">
            <a className="public-button public-button--primary" href="#reservation">
              Book an Experience <ArrowUpRight size={16} />
            </a>
            <a className="public-button public-button--light" href="#signature-dishes">
              View Signature Dishes
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
