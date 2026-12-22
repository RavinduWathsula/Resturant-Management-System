import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Expand,
  GalleryHorizontal,
  Images,
  LayoutGrid,
  X,
} from 'lucide-react';
import { publicMenuApi } from '../../../api/endpoints';
import { useRevealInView } from '../hooks/useRevealInView';
import './feast-gallery.css';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(
  /\/api\/v1\/?$/,
  ''
);

const CURATED_GALLERY_PHOTOS = {
  dish1: 'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&w=1200&q=82',
  dish2: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=82',
  atmosphere: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1400&q=84',
  chefs: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1200&q=82',
  preparation: 'https://images.unsplash.com/photo-1556911220-dabc1f02913a?auto=format&fit=crop&w=1100&q=82',
  dining: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1400&q=84',
  spices: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=1100&q=82',
};

const FILTER_TABS = [
  { id: 'all', label: 'All Moments' },
  { id: 'dishes', label: 'Signature Dishes' },
  { id: 'atmosphere', label: 'Atmosphere' },
  { id: 'chefs', label: 'Chef Activities' },
  { id: 'preparation', label: 'Preparation' },
  { id: 'dining', label: 'Dining Experiences' },
];

const MOSAIC_SLOTS = [
  'feast-tile--hero',
  'feast-tile--tall',
  'feast-tile--square',
  'feast-tile--wide',
  'feast-tile--feature-left',
  'feast-tile--feature-mid',
  'feast-tile--feature-right',
];

function resolveMenuPhoto(item, fallbackUrl) {
  if (item?.imageUrl) {
    return item.imageUrl.startsWith('http') || item.imageUrl.startsWith('data:')
      ? item.imageUrl
      : `${API_ORIGIN}${item.imageUrl}`;
  }
  return fallbackUrl;
}

function MagazineTile({ photo, slotClass, index, parallaxY, onOpen }) {
  const [ref, inView] = useRevealInView({ threshold: 0.1 });
  const [failed, setFailed] = useState(false);

  // Apply subtle opposing parallax only to alternating tiles
  const shift = index % 2 === 0 ? parallaxY : -parallaxY * 0.7;

  return (
    <button
      ref={ref}
      type="button"
      className={`feast-tile ${slotClass} ${inView ? 'is-inview' : ''}`}
      style={{ transitionDelay: `${(index % 4) * 65}ms` }}
      onClick={() => onOpen(index)}
      aria-label={`Open full-screen photo: ${photo.title}`}
    >
      <div
        className="feast-tile__media"
        style={{ transform: `translate3d(0, ${shift}px, 0)` }}
      >
        {!failed ? (
          <img
            src={photo.src}
            alt={photo.alt}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-rose-900">
            <Images size={32} />
          </div>
        )}
      </div>
      <div className="feast-tile__shade" aria-hidden="true" />
      <span className="feast-tile__expand" aria-hidden="true">
        <Expand size={16} />
      </span>
      <div className="feast-tile__caption">
        <span className="feast-tile__tag">{photo.categoryLabel}</span>
        <strong className="feast-tile__title">{photo.title}</strong>
        <span className="feast-tile__desc">{photo.caption}</span>
      </div>
    </button>
  );
}

function FeastLightbox({ photos, activeIndex, onClose, onSelect }) {
  const photo = photos[activeIndex];
  const prev = useCallback(
    () => onSelect((activeIndex - 1 + photos.length) % photos.length),
    [activeIndex, onSelect, photos.length]
  );
  const next = useCallback(
    () => onSelect((activeIndex + 1) % photos.length),
    [activeIndex, onSelect, photos.length]
  );

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, prev, next]);

  if (!photo) return null;

  return (
    <div
      className="feast-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`${photo.categoryLabel}: ${photo.title}`}
      onClick={onClose}
    >
      <div className="feast-lightbox__topbar" onClick={(e) => e.stopPropagation()}>
        <span className="feast-lightbox__counter" aria-live="polite">
          {String(activeIndex + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}
        </span>
        <button
          type="button"
          className="feast-lightbox__close"
          onClick={onClose}
          aria-label="Close full-screen gallery"
          autoFocus
        >
          <X size={20} />
        </button>
      </div>

      <div className="feast-lightbox__stage" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="feast-lightbox__nav feast-lightbox__nav--prev"
          onClick={prev}
          aria-label="Previous photograph"
        >
          <ArrowLeft size={20} />
        </button>

        <figure className="feast-lightbox__figure">
          <img src={photo.src} alt={photo.alt} />
          <figcaption className="feast-lightbox__caption">
            <span>{photo.categoryLabel}</span>
            <strong>{photo.title}</strong>
            <small>{photo.caption}</small>
          </figcaption>
        </figure>

        <button
          type="button"
          className="feast-lightbox__nav feast-lightbox__nav--next"
          onClick={next}
          aria-label="Next photograph"
        >
          <ArrowRight size={20} />
        </button>
      </div>

      <div className="feast-lightbox__thumbs" onClick={(e) => e.stopPropagation()}>
        {photos.map((thumb, idx) => (
          <button
            key={thumb.id}
            type="button"
            className={`feast-lightbox__thumb ${idx === activeIndex ? 'is-active' : ''}`}
            onClick={() => onSelect(idx)}
            aria-label={`View ${thumb.title}`}
          >
            <img src={thumb.src} alt="" loading="lazy" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function GallerySection() {
  const [menuItems, setMenuItems] = useState([]);
  const [viewMode, setViewMode] = useState('mosaic'); // 'mosaic' | 'strip'
  const [activeFilter, setActiveFilter] = useState('all');
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [parallaxY, setParallaxY] = useState(0);
  const sectionRef = useRef(null);
  const stripRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    publicMenuApi
      .listItems()
      .then((res) => {
        if (mounted && Array.isArray(res?.data)) {
          setMenuItems(res.data);
        }
      })
      .catch((err) => {
        console.warn('GallerySection: using curated gallery photography', err?.message || err);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Subtle GPU parallax across mosaic tiles
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    let raf = null;
    const update = () => {
      raf = null;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const progress = (vh * 0.5 - (rect.top + rect.height * 0.5)) / vh;
      const clamped = Math.max(-1, Math.min(1, progress));
      setParallaxY(clamped * 14);
    };

    const onScroll = () => {
      if (raf === null) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf !== null) window.cancelAnimationFrame(raf);
    };
  }, []);

  const allPhotos = useMemo(() => {
    const featured1 = menuItems[0];
    const featured2 = menuItems[1];

    return [
      {
        id: 'gal-dish-1',
        group: 'dishes',
        categoryLabel: 'Signature Dish',
        title: featured1?.name || 'Signature Island Platter',
        caption: featured1?.description || 'Vibrant house-spiced flavours plated fresh from our live kitchen.',
        src: resolveMenuPhoto(featured1, CURATED_GALLERY_PHOTOS.dish1),
        alt: featured1?.name || 'Signature restaurant dish plated for service',
      },
      {
        id: 'gal-atmosphere',
        group: 'atmosphere',
        categoryLabel: 'Restaurant Atmosphere',
        title: 'Warm Evening Dining Room',
        caption: 'Soft lighting, natural textures, and inviting corners built for lingering evenings.',
        src: CURATED_GALLERY_PHOTOS.atmosphere,
        alt: 'Warmly lit restaurant dining room interior',
      },
      {
        id: 'gal-chefs',
        group: 'chefs',
        categoryLabel: 'Chef Activities',
        title: 'Live Kitchen Craft',
        caption: 'Precision timing and fire-kissed finishes across every kitchen station.',
        src: CURATED_GALLERY_PHOTOS.chefs,
        alt: 'Chefs cooking fresh dishes in the kitchen',
      },
      {
        id: 'gal-dining',
        group: 'dining',
        categoryLabel: 'Customer Dining',
        title: 'Shared Tables & Celebrations',
        caption: 'Unforgettable meals meant to be passed around and savoured together.',
        src: CURATED_GALLERY_PHOTOS.dining,
        alt: 'Guests enjoying dinner together at a beautifully set restaurant table',
      },
      {
        id: 'gal-dish-2',
        group: 'dishes',
        categoryLabel: 'Signature Dish',
        title: featured2?.name || 'Chargrilled House Special',
        caption: featured2?.description || 'Cooked over open heat and finished with freshly roasted spices.',
        src: resolveMenuPhoto(featured2, CURATED_GALLERY_PHOTOS.dish2),
        alt: featured2?.name || 'Freshly grilled signature dish served hot',
      },
      {
        id: 'gal-prep-1',
        group: 'preparation',
        categoryLabel: 'Food Preparation',
        title: 'Fresh Daily Mise en Place',
        caption: 'Crisp produce and hand-trimmed ingredients prepared every morning before service.',
        src: CURATED_GALLERY_PHOTOS.preparation,
        alt: 'Fresh culinary ingredients being prepared in the kitchen',
      },
      {
        id: 'gal-prep-2',
        group: 'preparation',
        categoryLabel: 'Food Preparation',
        title: 'Whole Spices & Aromatics',
        caption: 'Layered aroma built from whole spices measured and toasted in small batches.',
        src: CURATED_GALLERY_PHOTOS.spices,
        alt: 'Whole spices and fresh culinary aromatics arranged for cooking',
      },
    ];
  }, [menuItems]);

  const visiblePhotos = useMemo(() => {
    if (activeFilter === 'all') return allPhotos;
    return allPhotos.filter((p) => p.group === activeFilter);
  }, [allPhotos, activeFilter]);

  const scrollStripBy = (delta) => {
    stripRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <section
      id="gallery"
      ref={sectionRef}
      className="feast-gallery"
      aria-labelledby="feast-gallery-heading"
    >
      <div className="feast-gallery__container">
        <header className="feast-gallery__header">
          <div>
            <span className="feast-gallery__kicker">
              <Camera size={13} />
              Visual Archive • Photography
            </span>
            <h2 id="feast-gallery-heading" className="feast-gallery__title">
              A FEAST FOR
              <em>Your Eyes.</em>
            </h2>
          </div>

          <div
            className="feast-gallery__mode-switch"
            role="group"
            aria-label="Gallery layout view"
          >
            <button
              type="button"
              className={`feast-gallery__mode-btn ${viewMode === 'mosaic' ? 'is-active' : ''}`}
              onClick={() => setViewMode('mosaic')}
              aria-pressed={viewMode === 'mosaic'}
            >
              <LayoutGrid size={14} />
              Magazine
            </button>
            <button
              type="button"
              className={`feast-gallery__mode-btn ${viewMode === 'strip' ? 'is-active' : ''}`}
              onClick={() => setViewMode('strip')}
              aria-pressed={viewMode === 'strip'}
            >
              <GalleryHorizontal size={14} />
              Horizontal Strip
            </button>
          </div>
        </header>

        {/* Category Filters */}
        <div className="feast-gallery__filters" role="tablist" aria-label="Filter gallery photos">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeFilter === tab.id}
              className={`feast-filter-pill ${activeFilter === tab.id ? 'is-active' : ''}`}
              onClick={() => {
                setActiveFilter(tab.id);
                setLightboxIndex(null);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Mode 1: Asymmetric Editorial Magazine Mosaic */}
        {viewMode === 'mosaic' ? (
          <div className="feast-mosaic">
            {visiblePhotos.map((photo, index) => (
              <MagazineTile
                key={photo.id}
                photo={photo}
                slotClass={MOSAIC_SLOTS[index % MOSAIC_SLOTS.length]}
                index={index}
                parallaxY={parallaxY}
                onOpen={setLightboxIndex}
              />
            ))}
          </div>
        ) : (
          /* Mode 2: Optional Horizontal Scrolling Gallery */
          <div className="feast-strip-wrap">
            <div className="feast-strip-controls">
              <span className="feast-strip-hint">
                Scroll or swipe horizontally • Click any photo for full screen
              </span>
              <div className="feast-strip-arrows">
                <button
                  type="button"
                  className="feast-strip-arrow"
                  onClick={() => scrollStripBy(-420)}
                  aria-label="Scroll gallery left"
                >
                  <ArrowLeft size={17} />
                </button>
                <button
                  type="button"
                  className="feast-strip-arrow"
                  onClick={() => scrollStripBy(420)}
                  aria-label="Scroll gallery right"
                >
                  <ArrowRight size={17} />
                </button>
              </div>
            </div>

            <div ref={stripRef} className="feast-strip">
              {visiblePhotos.map((photo, index) => (
                <button
                  key={photo.id}
                  type="button"
                  className={`feast-strip__card ${index % 2 === 1 ? 'feast-strip__card--arch' : ''}`}
                  onClick={() => setLightboxIndex(index)}
                  aria-label={`Open full-screen photo: ${photo.title}`}
                >
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="feast-tile__shade" aria-hidden="true" />
                  <span className="feast-tile__expand" aria-hidden="true">
                    <Expand size={16} />
                  </span>
                  <div className="feast-tile__caption">
                    <span className="feast-tile__tag">{photo.categoryLabel}</span>
                    <strong className="feast-tile__title">{photo.title}</strong>
                    <span className="feast-tile__desc">{photo.caption}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Full-Screen Lightbox */}
      {lightboxIndex !== null && (
        <FeastLightbox
          photos={visiblePhotos}
          activeIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onSelect={setLightboxIndex}
        />
      )}
    </section>
  );
}
