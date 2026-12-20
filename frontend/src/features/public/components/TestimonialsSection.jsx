import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Quote, Star } from 'lucide-react';
import './testimonials-section.css';

// Clearly marked visual examples only: the existing schema has no customer review records.
const DEMONSTRATION_REVIEWS = [
  {
    name: 'Sample Guest 01',
    rating: 5,
    review: 'A warm welcome, a lively table, and flavours made for sharing. It felt like a lovely place to slow down and enjoy the evening.',
  },
  {
    name: 'Sample Guest 02',
    rating: 5,
    review: 'The menu made it easy to find something comforting and something new. A relaxed meal with plenty to talk about.',
  },
  {
    name: 'Sample Guest 03',
    rating: 5,
    review: 'Good conversation, generous plates, and a welcoming atmosphere made the whole visit feel special.',
  },
  {
    name: 'Sample Guest 04',
    rating: 5,
    review: 'A thoughtful dining experience with bold flavours and a setting that invites you to stay a little longer.',
  },
];

export function TestimonialsSection() {
  const sectionRef = useRef(null);
  const trackRef = useRef(null);
  const [canGoPrevious, setCanGoPrevious] = useState(false);
  const [canGoNext, setCanGoNext] = useState(true);
  const [currentCard, setCurrentCard] = useState(0);

  const handleCandleMove = (e) => {
    const el = sectionRef.current;
    if (!el || e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--candle-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--candle-y', `${e.clientY - rect.top}px`);
    el.setAttribute('data-candle-active', 'true');
  };

  const handleCandleLeave = () => {
    sectionRef.current?.removeAttribute('data-candle-active');
  };

  const updatePosition = () => {
    const track = trackRef.current;
    if (!track) return;
    const firstCard = track.querySelector('.public-review-card');
    const gap = Number.parseFloat(window.getComputedStyle(track).columnGap) || 0;
    const cardStep = firstCard ? firstCard.getBoundingClientRect().width + gap : 1;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    setCanGoPrevious(track.scrollLeft > 3);
    setCanGoNext(track.scrollLeft < maxScroll - 3);
    setCurrentCard(Math.min(DEMONSTRATION_REVIEWS.length - 1, Math.round(track.scrollLeft / cardStep)));
  };

  useEffect(() => {
    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, []);

  const moveCarousel = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * track.clientWidth * 0.88, behavior: 'smooth' });
  };

  return (
    <section
      ref={sectionRef}
      onPointerMove={handleCandleMove}
      onPointerLeave={handleCandleLeave}
      className="public-testimonials public-testimonials--candlelight"
      aria-labelledby="testimonials-title"
    >
      <div className="public-testimonials__candle-glow" aria-hidden="true" />
      <div className="public-testimonials__container public-container">
        <div className="public-testimonials__heading">
          <div>
            <span className="public-eyebrow">Kind words, thoughtfully shared</span>
            <h2 id="testimonials-title">A table full of <em>good moments.</em></h2>
          </div>
          <div className="public-testimonials__controls">
            <span className="public-testimonials__position" aria-live="polite">
              {String(currentCard + 1).padStart(2, '0')} <i /> {String(DEMONSTRATION_REVIEWS.length).padStart(2, '0')}
            </span>
            <button type="button" onClick={() => moveCarousel(-1)} disabled={!canGoPrevious} aria-label="Previous customer review">
              <ArrowLeft size={18} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => moveCarousel(1)} disabled={!canGoNext} aria-label="Next customer review">
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <p className="public-testimonials__demo-note" role="note">
          Demonstration reviews only — replace these examples with verified customer feedback before publishing.
        </p>

        <div
          className="public-testimonials__track"
          ref={trackRef}
          onScroll={updatePosition}
          aria-label="Demonstration customer review carousel"
          tabIndex="0"
        >
          {DEMONSTRATION_REVIEWS.map((review, index) => (
            <article className="public-review-card" key={review.name} aria-label={`Demonstration review ${index + 1}`}>
              <div className="public-review-card__topline">
                <span className="public-review-card__quote" aria-hidden="true"><Quote size={21} fill="currentColor" /></span>
                <span className="public-review-card__demo-tag">Demo</span>
              </div>
              <div className="public-review-card__stars" aria-label={`${review.rating} out of 5 sample stars`}>
                {Array.from({ length: 5 }).map((_, starIndex) => <Star key={starIndex} size={15} fill="currentColor" aria-hidden="true" />)}
                <span>Sample rating</span>
              </div>
              <blockquote>{review.review}</blockquote>
              <div className="public-review-card__author">
                <span className="public-review-card__avatar" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span><strong>{review.name}</strong><small>Example content</small></span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
