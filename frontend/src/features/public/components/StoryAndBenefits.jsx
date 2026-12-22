import { useEffect, useRef, useState } from 'react';
import {
  Armchair,
  ArrowUpRight,
  Award,
  ChefHat,
  Clock3,
  Flame,
  HeartHandshake,
  Leaf,
  Quote,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { use3DTilt } from '../hooks/use3DTilt';
import './story-and-benefits.css';
import './gallery-story-3d.css';
import './story-advanced.css';

const STORY_CHAPTERS = [
  {
    id: 'roots',
    number: '01',
    label: 'Our Roots',
    title: 'Born from Ceylon’s coastal spice kitchens',
    text: 'Every dish begins before dawn — whole cinnamon quills, black pepper, cardamom, and curry leaves toasted slowly over clay hearths to unlock layers of warmth without ever overpowering fresh local produce.',
    quote: 'True Ceylonese cooking is never rushed; it is built layer by layer with patience and generosity.',
    author: 'Chef Nimal Fernando • Head Chef',
    mainImage:
      'https://images.unsplash.com/photo-1744242540661-19880b2f9691?auto=format&fit=crop&fm=jpg&q=85&w=1800',
    insetImage:
      'https://images.unsplash.com/photo-1556911220-dabc1f02913a?auto=format&fit=crop&w=900&q=82',
    badgeTitle: 'Roasted Whole Daily',
    badgeSub: 'Authentic Island Spices',
  },
  {
    id: 'fire',
    number: '02',
    label: 'Wood-Fire Craft',
    title: 'Live embers, iron griddles & clay pots',
    text: 'Our open-flame grill and traditional iron kottu station bring theatre and depth to every plate — from char-seared Lankan seer fish to smoky hot butter cuttlefish served straight from the fire.',
    quote: 'Fire gives food a heartbeat. You can taste the difference in the very first bite.',
    author: 'Culinary Grill Station • Colombo Flagship',
    mainImage:
      'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&fm=jpg&q=85&w=1800',
    insetImage:
      'https://images.unsplash.com/photo-1764408182167-043042cb086e?auto=format&fit=crop&w=900&q=82',
    badgeTitle: '6 Kitchen Stations',
    badgeSub: 'Cooked Fresh to Order',
  },
  {
    id: 'table',
    number: '03',
    label: 'The Table',
    title: 'Designed for lingering evenings & celebration',
    text: 'Whether you gather in our candlelit Main Dining Hall, unwind in the tropical Garden Terrace, or host family in the private VIP Lounge, every table is set for unhurried conversation and shared plates.',
    quote: 'A great restaurant feels like the warmest home in the city — only with better food.',
    author: 'Ceylon Spice Hospitality Team',
    mainImage:
      'https://images.unsplash.com/photo-1768508947996-254fae7aefc6?auto=format&fit=crop&fm=jpg&q=85&w=1800',
    insetImage:
      'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&w=900&q=82',
    badgeTitle: '3 Signature Zones',
    badgeSub: 'Hall • Terrace • VIP',
  },
];

const BENEFITS = [
  {
    icon: Leaf,
    title: 'Fresh Island Produce',
    description: 'Daily market seafood, crisp greens, and freshly roasted whole Ceylon spices in every dish.',
  },
  {
    icon: ChefHat,
    title: 'Master Culinary Team',
    description: 'Six dedicated kitchen stations led by seasoned chefs who craft every plate to order.',
  },
  {
    icon: UtensilsCrossed,
    title: 'Balanced Signature Flavours',
    description: 'Layered heritage recipes refined for modern palates without losing authentic island soul.',
  },
  {
    icon: Clock3,
    title: 'Seamless Live Service',
    description: 'Real-time kitchen coordination keeps courses flowing smoothly from grill to table.',
  },
  {
    icon: Armchair,
    title: 'Three Distinct Dining Vibes',
    description: 'Choose the candlelit Main Hall, breezy Garden Terrace, or our private VIP Lounge.',
  },
  {
    icon: HeartHandshake,
    title: 'Warm Sri Lankan Hospitality',
    description: 'Attentive, genuine care from the moment you step through the doors to the final pour.',
  },
];

function useScrollReveal() {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;

    if (!('IntersectionObserver' in window)) {
      setIsVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, isVisible];
}

function BentoCard3D({ spanClass, variantClass, children }) {
  const tiltRef = use3DTilt({ maxTilt: 5.5, smoothness: 0.13 });
  return (
    <div className={`public-bento-stage ${spanClass}`}>
      <article ref={tiltRef} className={`public-bento-card ${variantClass}`}>
        <div className="public-bento-card__glare" aria-hidden="true" />
        {children}
      </article>
    </div>
  );
}

export function StoryAndBenefits() {
  const [aboutRef, aboutVisible] = useScrollReveal();
  const [benefitsRef, benefitsVisible] = useScrollReveal();
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failedImages, setFailedImages] = useState({});
  const collageTiltRef = use3DTilt({ maxTilt: 6.5, smoothness: 0.12 });

  // Automatically cycle story chapters & photos every 5 seconds (pauses on hover)
  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      setActiveChapterIdx((idx) => (idx + 1) % STORY_CHAPTERS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [paused]);

  const chapter = STORY_CHAPTERS[activeChapterIdx];

  return (
    <>
      <section id="about" className="public-story public-story--advanced" aria-labelledby="about-title">
        <div
          ref={aboutRef}
          className={`public-story__inner public-container${aboutVisible ? ' is-visible' : ''}`}
        >
          {/* Left Editorial Narrative & Interactive 3-Chapter Switcher */}
          <div className="public-story__copy">
            <span className="public-eyebrow">Our culinary heritage</span>
            <h2 id="about-title">
              The warmth of Ceylon,
              <br />
              <em>served with heart.</em>
            </h2>
            <p className="public-story__lead">
              Ceylon Spice Kitchen &amp; Grill is a place to slow down, pass a plate, and savour
              the craft behind every spice, flame, and gathering.
            </p>

            {/* Active Chapter Narrative Panel (auto-cycles smoothly) */}
            <div key={chapter.id} className="public-story__chapter-panel">
              <div className="public-story__chapter-heading">
                <span className="public-story__chapter-num">{chapter.number}</span>
                <h3>{chapter.title}</h3>
              </div>
              <p className="public-story__chapter-text">{chapter.text}</p>
              <div className="public-story__chef-quote">
                <Quote size={18} className="text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <blockquote>“{chapter.quote}”</blockquote>
                  <cite>{chapter.author}</cite>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 mt-6">
              <a className="public-button public-button--primary" href="#reservation">
                Reserve Your Evening <ArrowUpRight size={16} aria-hidden="true" />
              </a>
              <a className="public-button public-button--secondary" href="#why-us">
                Why Guests Love Us <Sparkles size={15} aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right Multi-Plane 3D Editorial Photo Collage */}
          <div
            className="public-story__collage-stage"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <div ref={collageTiltRef} className="public-story__collage">
              <div className="public-story__collage-main">
                {!failedImages[chapter.mainImage] ? (
                  <img
                    key={chapter.mainImage}
                    src={chapter.mainImage}
                    alt={chapter.title}
                    loading="lazy"
                    decoding="async"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [chapter.mainImage]: true }))
                    }
                  />
                ) : (
                  <div className="public-story__image-fallback" role="img" aria-label={chapter.title}>
                    <Flame size={36} aria-hidden="true" />
                    <span>Ceylon Spice Kitchen</span>
                  </div>
                )}
                <div className="public-story__image-overlay" aria-hidden="true" />
                <div className="public-story__collage-glare" aria-hidden="true" />
              </div>

              {/* Floating 3D Inset Detail Frame */}
              {!failedImages[chapter.insetImage] && (
                <div className="public-story__collage-inset" aria-hidden="true">
                  <img
                    key={chapter.insetImage}
                    src={chapter.insetImage}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [chapter.insetImage]: true }))
                    }
                  />
                </div>
              )}

              {/* Floating 3D Heritage Badge */}
              <div className="public-story__heritage-pill">
                <Award size={18} className="text-amber-400 shrink-0" aria-hidden="true" />
                <div>
                  <strong>{chapter.badgeTitle}</strong>
                  <small>{chapter.badgeSub}</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="why-us" className="public-benefits" aria-labelledby="benefits-title">
        <div
          ref={benefitsRef}
          className={`public-benefits__inner public-container${benefitsVisible ? ' is-visible' : ''}`}
        >
          <div className="public-benefits__heading">
            <span className="public-eyebrow">The little things matter</span>
            <h2 id="benefits-title">
              Good reasons to <em>stay awhile.</em>
            </h2>
            <p>Thoughtful food, live kitchen precision, and warm Sri Lankan hospitality come together at every table.</p>
          </div>

          <div className="public-bento-grid">
            {/* 01: Wide Culinary Photo Feature */}
            <BentoCard3D spanClass="public-bento-stage--span-7" variantClass="public-bento-card--photo">
              <img
                className="public-bento-card__bg-img"
                src="https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=1400&q=82"
                alt="Freshly ground Ceylon whole spices and herbs"
                loading="lazy"
                decoding="async"
              />
              <div className="public-bento-card__bg-shade" aria-hidden="true" />
              <div className="public-bento-card__top">
                <span className="public-bento-card__icon" aria-hidden="true">
                  <Leaf size={22} />
                </span>
                <span className="public-bento-card__pill">
                  <Sparkles size={11} aria-hidden="true" /> Market Fresh Daily
                </span>
              </div>
              <div className="public-bento-card__content">
                <h3>Fresh Island Produce</h3>
                <p>
                  Daily coastal seafood, crisp local greens, and whole Ceylon spices toasted fresh every morning
                  before the first flame is lit.
                </p>
              </div>
              <div className="public-bento-card__tags">
                <span className="public-bento-card__tag">Ceylon Cinnamon</span>
                <span className="public-bento-card__tag">Coastal Seafood</span>
                <span className="public-bento-card__tag">Organic Herbs</span>
              </div>
              <span className="public-bento-card__watermark" aria-hidden="true">01</span>
            </BentoCard3D>

            {/* 02: Deep Burgundy Velvet Feature */}
            <BentoCard3D spanClass="public-bento-stage--span-5" variantClass="public-bento-card--burgundy">
              <div className="public-bento-card__top">
                <span className="public-bento-card__icon" aria-hidden="true">
                  <ChefHat size={22} />
                </span>
                <span className="public-bento-card__pill">6 Kitchen Stations</span>
              </div>
              <div className="public-bento-card__content">
                <h3>Master Culinary Team</h3>
                <p>
                  Dedicated wok, open-flame grill, curry hearth, bakery, dessert, and beverage stations crafting
                  every order fresh — never reheated.
                </p>
              </div>
              <div className="public-bento-card__tags">
                <span className="public-bento-card__tag">Wood-Fire Grill</span>
                <span className="public-bento-card__tag">Live Kottu Iron</span>
              </div>
              <span className="public-bento-card__watermark" aria-hidden="true">02</span>
            </BentoCard3D>

            {/* 03: Ivory Sculptural Card */}
            <BentoCard3D spanClass="public-bento-stage--span-4" variantClass="public-bento-card--ivory">
              <div className="public-bento-card__top">
                <span className="public-bento-card__icon" aria-hidden="true">
                  <UtensilsCrossed size={21} />
                </span>
                <span className="public-bento-card__pill">Heritage Craft</span>
              </div>
              <div className="public-bento-card__content">
                <h3>Balanced Signature Flavours</h3>
                <p>
                  Layered Sri Lankan recipes refined for modern palates — bold spice balanced with rich coconut
                  warmth.
                </p>
              </div>
              <a className="public-bento-card__link" href="#menu">
                Explore signature dishes <ArrowUpRight size={14} aria-hidden="true" />
              </a>
              <span className="public-bento-card__watermark" aria-hidden="true">03</span>
            </BentoCard3D>

            {/* 04: Obsidian Charcoal & Gold Card */}
            <BentoCard3D spanClass="public-bento-stage--span-4" variantClass="public-bento-card--charcoal">
              <div className="public-bento-card__top">
                <span className="public-bento-card__icon" aria-hidden="true">
                  <Clock3 size={21} />
                </span>
                <span className="public-bento-card__pill">Live Kitchen Sync</span>
              </div>
              <div className="public-bento-card__content">
                <h3>Seamless Live Service</h3>
                <p>
                  Real-time table-to-kitchen coordination ensures piping-hot dishes arrive together at the exact
                  right moment.
                </p>
              </div>
              <div className="public-bento-card__tags">
                <span className="public-bento-card__tag">Zero-Delay Pacing</span>
                <span className="public-bento-card__tag">Piping Hot</span>
              </div>
              <span className="public-bento-card__watermark" aria-hidden="true">04</span>
            </BentoCard3D>

            {/* 05: Ivory Sculptural Card — 3 Dining Zones */}
            <BentoCard3D spanClass="public-bento-stage--span-4" variantClass="public-bento-card--ivory">
              <div className="public-bento-card__top">
                <span className="public-bento-card__icon" aria-hidden="true">
                  <Armchair size={21} />
                </span>
                <span className="public-bento-card__pill">3 Ambiances</span>
              </div>
              <div className="public-bento-card__content">
                <h3>Three Distinct Dining Vibes</h3>
                <p>
                  Choose the candlelit Main Hall, breezy tropical Garden Terrace, or our private VIP family suite.
                </p>
              </div>
              <a className="public-bento-card__link" href="#reservation">
                Preview &amp; pick your zone <ArrowUpRight size={14} aria-hidden="true" />
              </a>
              <span className="public-bento-card__watermark" aria-hidden="true">05</span>
            </BentoCard3D>

            {/* 06: Full-Width Signature Hospitality Strip */}
            <div className="public-bento-stage public-bento-stage--span-12">
              <article className="public-bento-card public-bento-card--banner">
                <div className="flex items-start gap-4 max-w-2xl">
                  <span className="public-bento-card__icon" aria-hidden="true">
                    <HeartHandshake size={23} />
                  </span>
                  <div className="public-bento-card__content">
                    <h3>Warm Sri Lankan Hospitality — From Welcome to Final Pour</h3>
                    <p>
                      Whether it’s an intimate dinner for two or a family celebration for ten, our team prepares your
                      table with genuine warmth and attention to every detail.
                    </p>
                  </div>
                </div>
                <a className="public-button public-button--primary shrink-0" href="#reservation">
                  Book Your Table Now <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              </article>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
