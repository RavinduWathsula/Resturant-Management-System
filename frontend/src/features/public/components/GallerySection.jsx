import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowLeft, ArrowRight, Box, Expand, Images, LayoutGrid, X } from 'lucide-react';
import { publicMenuApi } from '../../../api/endpoints';
import './gallery-section.css';
import './gallery-story-3d.css';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '');
const GALLERY_IMAGES = {
  interior: 'https://images.unsplash.com/photo-1744242540661-19880b2f9691?auto=format&fit=crop&w=1400&q=82',
  cuisine: 'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&w=1200&q=82',
  chefs: 'https://images.unsplash.com/photo-1764408182167-043042cb086e?auto=format&fit=crop&w=1200&q=82',
  preparation: 'https://images.unsplash.com/photo-1556911220-dabc1f02913a?auto=format&fit=crop&w=1000&q=82',
  dining: 'https://images.unsplash.com/photo-1768508947996-254fae7aefc6?auto=format&fit=crop&w=1400&q=82',
  grill: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=82',
};

const BASE_TILES = [
  { id: 'interior', type: 'The space', title: 'A place to gather', description: 'Warm corners and room to linger.', src: GALLERY_IMAGES.interior, alt: 'Warmly lit restaurant interior with tables and seating' },
  { id: 'chefs', type: 'Behind the scenes', title: 'In the hands of our chefs', description: 'A glimpse into the kitchen.', src: GALLERY_IMAGES.chefs, alt: 'Chefs preparing dishes in a restaurant kitchen' },
  { id: 'preparation', type: 'From the kitchen', title: 'The care behind each plate', description: 'Fresh preparation, step by step.', src: GALLERY_IMAGES.preparation, alt: 'Hands preparing fresh ingredients in a kitchen' },
  { id: 'dining', type: 'Around the table', title: 'Good food, good company', description: 'An evening made for sharing.', src: GALLERY_IMAGES.dining, alt: 'Guests enjoying a meal together at a restaurant table' },
];

const FALLBACK_DISH_TILES = [
  { id: 'flavours-1', type: 'From our menu', title: 'Ceylon flavours', description: 'A taste of the island.', src: GALLERY_IMAGES.cuisine, alt: 'A colorful spread of Sri Lankan curries and rice' },
  { id: 'flavours-2', type: 'At the table', title: 'Made to be shared', description: 'A generous meal for the table.', src: GALLERY_IMAGES.grill, alt: 'A freshly grilled meal served for sharing' },
];

function menuPhoto(item) {
  if (item.imageUrl) {
    return item.imageUrl.startsWith('http') || item.imageUrl.startsWith('data:')
      ? item.imageUrl
      : `${API_ORIGIN}${item.imageUrl}`;
  }
  if (/beverage|drink|tea|juice/i.test(item.categoryName)) return GALLERY_IMAGES.dining;
  if (/dessert|sweet/i.test(item.categoryName)) return GALLERY_IMAGES.cuisine;
  if (/grill|main|signature/i.test(item.categoryName)) return GALLERY_IMAGES.grill;
  return GALLERY_IMAGES.cuisine;
}

function Lightbox({ images, selectedIndex, onClose, onSelect }) {
  const image = images[selectedIndex];
  const [imageFailed, setImageFailed] = useState(false);
  const dialogRef = useRef(null);
  const showPrevious = useCallback(() => onSelect((selectedIndex - 1 + images.length) % images.length), [images.length, onSelect, selectedIndex]);
  const showNext = useCallback(() => onSelect((selectedIndex + 1) % images.length), [images.length, onSelect, selectedIndex]);

  useEffect(() => setImageFailed(false), [image.id]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft') showPrevious();
      if (event.key === 'ArrowRight') showNext();
      if (event.key === 'Tab') {
        const focusable = dialogRef.current?.querySelectorAll('button:not(:disabled)');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose, showNext, showPrevious]);

  return (
    <div ref={dialogRef} className="public-lightbox" role="dialog" aria-modal="true" aria-label={`${image.type}: ${image.title}`} onClick={onClose}>
      <button className="public-lightbox__close" type="button" onClick={onClose} aria-label="Close photo viewer" autoFocus><X size={22} /></button>
      <button className="public-lightbox__arrow public-lightbox__arrow--previous" type="button" onClick={(event) => { event.stopPropagation(); showPrevious(); }} aria-label="Previous photo"><ArrowLeft size={21} /></button>
      <figure className="public-lightbox__figure" onClick={(event) => event.stopPropagation()}>
        {imageFailed ? (
          <div className="public-lightbox__fallback" role="img" aria-label={image.alt}><Images size={35} /><span>Photo preview unavailable</span></div>
        ) : (
          <img src={image.fullSrc || image.src} alt={image.alt} onError={() => setImageFailed(true)} />
        )}
        <figcaption><span>{image.type}</span><strong>{image.title}</strong>{image.description && <small>{image.description}</small>}</figcaption>
      </figure>
      <button className="public-lightbox__arrow public-lightbox__arrow--next" type="button" onClick={(event) => { event.stopPropagation(); showNext(); }} aria-label="Next photo"><ArrowRight size={21} /></button>
      <div className="public-lightbox__count" aria-live="polite">{String(selectedIndex + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}</div>
    </div>
  );
}

export function GallerySection() {
  const [items, setItems] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [failedImages, setFailedImages] = useState({});
  const [viewMode, setViewMode] = useState('3d');
  const [coverIndex, setCoverIndex] = useState(1);
  const tileRefs = useRef([]);
  const openerIndex = useRef(0);

  useEffect(() => {
    let active = true;
    publicMenuApi.listItems()
      .then((response) => {
        if (active) setItems(response?.data || []);
      })
      .catch(() => {
        if (active) setItems([]);
      });
    return () => { active = false; };
  }, []);

  const galleryImages = useMemo(() => {
    const dishTiles = items.length
      ? items.slice(0, 2).map((item) => ({
          id: `menu-${item.id}`,
          type: item.categoryName,
          title: item.name,
          description: item.description || 'A dish from our current menu.',
          src: menuPhoto(item),
          fullSrc: menuPhoto(item),
          alt: item.name,
        }))
      : FALLBACK_DISH_TILES;
    return [BASE_TILES[0], dishTiles[0], BASE_TILES[1], BASE_TILES[2], dishTiles[1], BASE_TILES[3]];
  }, [items]);

  const openLightbox = (index) => {
    openerIndex.current = index;
    setSelectedIndex(index);
  };
  const closeLightbox = useCallback(() => setSelectedIndex(null), []);
  const selectLightboxImage = useCallback((next) => {
    setSelectedIndex((current) => {
      if (current === null) return current;
      return typeof next === 'function' ? next(current) : next;
    });
  }, []);

  const lightboxOpen = selectedIndex !== null;
  useEffect(() => {
    if (!lightboxOpen) return undefined;
    return () => tileRefs.current[openerIndex.current]?.focus();
  }, [lightboxOpen]);

  return (
    <section id="gallery" className="public-gallery" aria-labelledby="gallery-title">
      <div className="public-gallery__container public-container">
        <div className="public-gallery__heading">
          <div>
            <span className="public-eyebrow">A little look around</span>
            <h2 id="gallery-title">Life around <em>our table.</em></h2>
          </div>
          <p>From the first spark in the kitchen to a table full of good company, take a closer look.</p>
        </div>

        <div className="public-gallery__mode-bar">
          <div className="public-gallery__toggle" role="tablist" aria-label="Gallery view mode">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === '3d'}
              className={viewMode === '3d' ? 'is-active' : ''}
              onClick={() => setViewMode('3d')}
            >
              <Box size={14} aria-hidden="true" /> 3D Stage
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'grid'}
              className={viewMode === 'grid' ? 'is-active' : ''}
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid size={14} aria-hidden="true" /> Grid View
            </button>
          </div>
          <span className="text-xs text-slate-500">
            {viewMode === '3d' ? 'Click side frames to spin • Click center frame to expand' : 'Tap any photo to expand'}
          </span>
        </div>

        {viewMode === '3d' ? (
          <div className="public-coverflow" aria-label="3D photo coverflow showcase">
            <div className="public-coverflow__stage">
              {galleryImages.map((image, index) => {
                const len = galleryImages.length;
                let offset = index - coverIndex;
                if (offset > len / 2) offset -= len;
                if (offset < -len / 2) offset += len;
                const abs = Math.abs(offset);
                const isCenter = offset === 0;
                const visible = abs <= 2;

                const transform = isCenter
                  ? 'translateX(0%) translateZ(90px) scale(1) rotateY(0deg)'
                  : `translateX(${offset * 52}%) translateZ(${-abs * 110}px) scale(${1 - abs * 0.14}) rotateY(${
                      offset > 0 ? -32 : 32
                    }deg)`;

                return (
                  <button
                    key={image.id}
                    type="button"
                    ref={(el) => {
                      tileRefs.current[index] = el;
                    }}
                    onClick={() => (isCenter ? openLightbox(index) : setCoverIndex(index))}
                    className={`public-coverflow__slide${isCenter ? ' is-center' : ''}`}
                    style={{
                      transform,
                      zIndex: 10 - abs,
                      opacity: visible ? 1 - abs * 0.22 : 0,
                      pointerEvents: visible ? 'auto' : 'none',
                    }}
                    aria-label={isCenter ? `Expand photo: ${image.title}` : `Focus photo: ${image.title}`}
                  >
                    {!failedImages[image.id] ? (
                      <img
                        src={image.src}
                        alt={image.alt}
                        loading="lazy"
                        decoding="async"
                        onError={() => setFailedImages((current) => ({ ...current, [image.id]: true }))}
                      />
                    ) : (
                      <span className="public-gallery__fallback" role="img" aria-label={image.alt}>
                        <Images size={27} />
                        <span>Ceylon Spice</span>
                      </span>
                    )}
                    <span className="public-gallery__shade" aria-hidden="true" />
                    <span className="public-gallery__caption">
                      <span>{image.type}</span>
                      <strong>{image.title}</strong>
                      <small>{image.description}</small>
                    </span>
                    {isCenter && (
                      <span className="public-gallery__expand" aria-hidden="true">
                        <Expand size={17} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="public-coverflow__controls">
              <button
                type="button"
                className="public-coverflow__nav"
                aria-label="Previous gallery photo"
                onClick={() => setCoverIndex((i) => (i - 1 + galleryImages.length) % galleryImages.length)}
              >
                <ArrowLeft size={18} />
              </button>
              <div className="public-coverflow__dots" role="tablist" aria-label="Select gallery photo">
                {galleryImages.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    className={`public-coverflow__dot${idx === coverIndex ? ' is-active' : ''}`}
                    onClick={() => setCoverIndex(idx)}
                    aria-label={`Show ${img.title}`}
                  />
                ))}
              </div>
              <button
                type="button"
                className="public-coverflow__nav"
                aria-label="Next gallery photo"
                onClick={() => setCoverIndex((i) => (i + 1) % galleryImages.length)}
              >
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        ) : (
          <div className="public-gallery__grid">
            {galleryImages.map((image, index) => (
              <button
                className={`public-gallery__tile public-gallery__tile--${index + 1}`}
                type="button"
                key={image.id}
                ref={(element) => { tileRefs.current[index] = element; }}
                onClick={() => openLightbox(index)}
                aria-label={`Open photo: ${image.title}`}
              >
                {!failedImages[image.id] ? (
                  <img
                    src={image.src}
                    alt={image.alt}
                    loading="lazy"
                    decoding="async"
                    width="1200"
                    height="900"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    onError={() => setFailedImages((current) => ({ ...current, [image.id]: true }))}
                  />
                ) : (
                  <span className="public-gallery__fallback" role="img" aria-label={image.alt}><Images size={27} /><span>Ceylon Spice</span></span>
                )}
                <span className="public-gallery__shade" aria-hidden="true" />
                <span className="public-gallery__caption">
                  <span>{image.type}</span>
                  <strong>{image.title}</strong>
                  <small>{image.description}</small>
                </span>
                <span className="public-gallery__expand" aria-hidden="true"><Expand size={17} /></span>
              </button>
            ))}
          </div>
        )}
        <div className="public-gallery__footnote"><ArrowDownLeft size={15} aria-hidden="true" /> Tap any photo to take a closer look</div>
      </div>

      {selectedIndex !== null && (
        <Lightbox
          images={galleryImages}
          selectedIndex={selectedIndex}
          onClose={closeLightbox}
          onSelect={selectLightboxImage}
        />
      )}
    </section>
  );
}
