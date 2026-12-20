import { useEffect, useRef, useState } from 'react';
import {
  Armchair,
  ChefHat,
  Clock3,
  HeartHandshake,
  Leaf,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { use3DTilt } from '../hooks/use3DTilt';
import './story-and-benefits.css';
import './gallery-story-3d.css';

const INTERIOR_IMAGE =
  'https://images.unsplash.com/photo-1744242540661-19880b2f9691?auto=format&fit=crop&fm=jpg&q=85&w=1800';

const BENEFITS = [
  {
    icon: Leaf,
    title: 'Fresh Ingredients',
    description: 'A focus on freshness lets the natural character of every ingredient come through.',
  },
  {
    icon: ChefHat,
    title: 'Experienced Chefs',
    description: 'Thoughtful hands bring skill, care, and attention to the food we serve.',
  },
  {
    icon: UtensilsCrossed,
    title: 'Quality Food',
    description: 'Balanced seasoning and considered preparation make every plate feel complete.',
  },
  {
    icon: Clock3,
    title: 'Fast Service',
    description: 'We keep service moving smoothly so you can settle in and enjoy more of the moment.',
  },
  {
    icon: Armchair,
    title: 'Comfortable Dining',
    description: 'A welcoming setting for easy lunches, relaxed dinners, and time well spent.',
  },
  {
    icon: HeartHandshake,
    title: 'Friendly Staff',
    description: 'Warm hospitality is part of the experience from the moment you arrive.',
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
      { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, isVisible];
}

export function StoryAndBenefits() {
  const [aboutRef, aboutVisible] = useScrollReveal();
  const [benefitsRef, benefitsVisible] = useScrollReveal();
  const [imageFailed, setImageFailed] = useState(false);
  const storyTiltRef = use3DTilt({ maxTilt: 6, smoothness: 0.12 });

  return (
    <>
      <section id="about" className="public-story" aria-labelledby="about-title">
        <div ref={aboutRef} className={`public-story__inner public-container${aboutVisible ? ' is-visible' : ''}`}>
          <div className="public-story__copy">
            <span className="public-eyebrow">A seat at our table</span>
            <h2 id="about-title">The warmth of Ceylon,<br /><em>served with heart.</em></h2>
            <p className="public-story__lead">
              Ceylon Spice Kitchen &amp; Grill is a place to slow down, pass a plate, and enjoy the
              flavours that make a meal memorable.
            </p>

            <div className="public-story__principles public-story__principles--threaded">
              <article>
                <span className="public-story__principle-mark" aria-hidden="true"><Leaf size={17} /></span>
                <div>
                  <h3>Our food philosophy</h3>
                  <p>Let fresh ingredients, lively spice, and careful cooking lead the way. We celebrate Ceylon’s layered flavours with balance and generosity.</p>
                </div>
              </article>
              <article>
                <span className="public-story__principle-mark" aria-hidden="true"><Sparkles size={17} /></span>
                <div>
                  <h3>A moment to enjoy</h3>
                  <p>From the first welcome to the last shared bite, our aim is a relaxed dining experience that gives good company room to linger.</p>
                </div>
              </article>
            </div>

            <a className="public-button public-button--primary public-story__cta" href="#why-us">
              Learn More <span aria-hidden="true">↗</span>
            </a>
          </div>

          <div className="public-story__visual-stage">
            <div ref={storyTiltRef} className="public-story__visual public-story__visual--3d">
              <div className="public-story__image-frame">
                {!imageFailed ? (
                  <img
                    className="public-story__image"
                    src={INTERIOR_IMAGE}
                    alt="Warmly lit restaurant interior with intimate dining tables"
                    loading="lazy"
                    decoding="async"
                    onError={() => setImageFailed(true)}
                  />
                ) : (
                  <div className="public-story__image-fallback" role="img" aria-label="Warm restaurant inspired interior colors">
                    <Armchair size={36} aria-hidden="true" />
                    <span>A place to gather</span>
                  </div>
                )}
                <div className="public-story__image-overlay" aria-hidden="true" />
              </div>
              <div className="public-story__image-caption">
                <span className="public-story__caption-symbol" aria-hidden="true">C</span>
                <span><strong>Gather. Share. Savour.</strong><small>A little Ceylon warmth, at every table.</small></span>
              </div>
              <div className="public-story__image-ornament" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      <section id="why-us" className="public-benefits" aria-labelledby="benefits-title">
        <div ref={benefitsRef} className={`public-benefits__inner public-container${benefitsVisible ? ' is-visible' : ''}`}>
          <div className="public-benefits__heading">
            <span className="public-eyebrow">The little things matter</span>
            <h2 id="benefits-title">Good reasons to <em>stay awhile.</em></h2>
            <p>Thoughtful food and warm hospitality come together to make every visit feel easy.</p>
          </div>

          <div className="public-benefits__grid">
            {BENEFITS.map(({ icon: Icon, title, description }, index) => (
              <article className="public-benefit-card" key={title} style={{ '--benefit-index': index }}>
                <span className="public-benefit-card__icon" aria-hidden="true"><Icon size={23} strokeWidth={1.65} /></span>
                <span className="public-benefit-card__number">0{index + 1}</span>
                <h3>{title}</h3>
                <p>{description}</p>
                <span className="public-benefit-card__accent" aria-hidden="true" />
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
