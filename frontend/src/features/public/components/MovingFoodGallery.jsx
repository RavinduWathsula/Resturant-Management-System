import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react';
import './moving-food-gallery.css';

const ROW_ONE_DISHES = [
  {
    id: 'burger-1',
    category: 'Burgers',
    title: 'Smoked Brioche Craft Burger',
    note: 'Flame-grilled patty, caramelized onion jam & spiced house aioli.',
    shape: 'wide',
    src: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'rice-1',
    category: 'Rice Dishes',
    title: 'Ceylon Spice Feast & Rice',
    note: 'Fragrant saffron basmati paired with slow-cooked island curries.',
    shape: 'circle',
    src: 'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'pizza-1',
    category: 'Pizza',
    title: 'Wood-Fired Artisan Pizza',
    note: 'Blistered sourdough crust, San Marzano tomato & fresh basil.',
    shape: 'arch',
    src: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'pasta-1',
    category: 'Pasta',
    title: 'Truffle & Chili Tagliatelle',
    note: 'Silky hand-cut pasta tossed in roasted garlic cream & herbs.',
    shape: 'pill',
    src: 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'signature-1',
    category: 'Signature Dish',
    title: 'Char-Grilled Seafood Platter',
    note: 'Seared over live wood embers with chili lime butter.',
    shape: 'squircle',
    src: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'dessert-1',
    category: 'Desserts',
    title: 'Spiced Berry & Custard Tart',
    note: 'Silky handcrafted dessert plated with toasted nuts & glaze.',
    shape: 'circle',
    src: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'beverage-1',
    category: 'Beverages',
    title: 'Ruby Hibiscus Craft Pour',
    note: 'Chilled botanical mocktail infused with island citrus & mint.',
    shape: 'arch',
    src: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=720&q=80',
  },
];

const ROW_TWO_DISHES = [
  {
    id: 'signature-2',
    category: 'Signature Dish',
    title: 'Sizzling Herb-Crusted Steak',
    note: 'Rested in rosemary butter with charred seasonal greens.',
    shape: 'pill',
    src: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'pasta-2',
    category: 'Pasta',
    title: 'Arrabbiata Rigatoni',
    note: 'Slow-simmered crushed tomato, roasted chili & aged parmesan.',
    shape: 'circle',
    src: 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'burger-2',
    category: 'Burgers',
    title: 'Crispy Chicken & Slaw Burger',
    note: 'Spiced buttermilk crunch with pickled slaw on toasted brioche.',
    shape: 'squircle',
    src: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'dessert-2',
    category: 'Desserts',
    title: 'Warm Dark Chocolate Fondant',
    note: 'Molten cocoa center paired with Madagascar vanilla gelato.',
    shape: 'arch',
    src: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'pizza-2',
    category: 'Pizza',
    title: 'Roasted Pepper & Burrata Flatbread',
    note: 'Stone-baked crisp dough finished with chili honey drizzle.',
    shape: 'wide',
    src: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'rice-2',
    category: 'Rice Dishes',
    title: 'Wok-Tossed Seafood Nasi Goreng',
    note: 'Smoky island fried rice topped with golden bullseye egg.',
    shape: 'circle',
    src: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'beverage-2',
    category: 'Beverages',
    title: 'Iced Ceylon Espresso Tonic',
    note: 'Single-origin dark roast layered over sparkling citrus.',
    shape: 'squircle',
    src: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=720&q=80',
  },
];

const ALL_DISHES = [...ROW_ONE_DISHES, ...ROW_TWO_DISHES];

const SUB_MARQUEE_TAGS = [
  'CRAFT BURGERS',
  'WOOD-FIRED PIZZA',
  'CEYLON RICE & CURRIES',
  'HANDMADE PASTA',
  'SIGNATURE GRILLS',
  'ARTISAN DESSERTS',
  'BOTANICAL BEVERAGES',
];

function FoodTrackRow({ dishes, direction, onPreview }) {
  const repeated = [...dishes, ...dishes];
  return (
    <div className="public-food-motion__viewport">
      <div className={`public-food-motion__track public-food-motion__track--${direction}`}>
        {repeated.map((dish, idx) => (
          <div className="public-food-motion__cell" key={`${dish.id}-${idx}`}>
            <button
              type="button"
              onClick={() => onPreview(dish)}
              className={`public-food-motion__card public-food-motion__card--${dish.shape}`}
              aria-label={`Preview ${dish.title} (${dish.category})`}
            >
              <img
                src={dish.src}
                alt={dish.title}
                loading="lazy"
                decoding="async"
                width="720"
                height="540"
              />
              <span className="public-food-motion__shade" aria-hidden="true" />
              <span className="public-food-motion__meta">
                <span className="public-food-motion__cat">{dish.category}</span>
                <span className="public-food-motion__title">{dish.title}</span>
              </span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MovingFoodGallery() {
  const [previewIdx, setPreviewIdx] = useState(null);

  const openPreview = (dish) => {
    const idx = ALL_DISHES.findIndex((d) => d.id === dish.id);
    if (idx >= 0) setPreviewIdx(idx);
  };

  useEffect(() => {
    if (previewIdx === null) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setPreviewIdx(null);
      if (e.key === 'ArrowRight') setPreviewIdx((i) => (i + 1) % ALL_DISHES.length);
      if (e.key === 'ArrowLeft') setPreviewIdx((i) => (i - 1 + ALL_DISHES.length) % ALL_DISHES.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewIdx]);

  const activeDish = previewIdx !== null ? ALL_DISHES[previewIdx] : null;

  return (
    <section className="public-food-motion" aria-label="Moving culinary showcase">
      {/* Large Moving Typography Banner */}
      <div className="public-food-motion__banner" aria-hidden="true">
        <div className="public-food-motion__banner-track">
          {[0, 1, 2, 3].map((copy) => (
            <span className="public-food-motion__banner-item" key={copy}>
              <span>FRESH FOOD</span>
              <Sparkles size={22} />
              <em>Good Vibes</em>
              <Sparkles size={22} />
              <span className="is-outline">GREAT MOMENTS</span>
              <Sparkles size={22} />
            </span>
          ))}
        </div>
      </div>

      {/* Dual Counter-Scrolling Food Photography Rows */}
      <div className="public-food-motion__rows">
        <FoodTrackRow dishes={ROW_ONE_DISHES} direction="rtl" onPreview={openPreview} />
        <FoodTrackRow dishes={ROW_TWO_DISHES} direction="ltr" onPreview={openPreview} />
      </div>

      {/* Secondary Scrolling Text Line Below Gallery */}
      <div className="public-food-motion__sub-marquee" aria-hidden="true">
        <div className="public-food-motion__sub-track">
          {[...SUB_MARQUEE_TAGS, ...SUB_MARQUEE_TAGS].map((tag, idx) => (
            <span className="public-food-motion__sub-item" key={`${tag}-${idx}`}>
              <span>{tag}</span>
              <span className="public-food-motion__sub-dot" />
            </span>
          ))}
        </div>
      </div>

      {/* Click-to-Preview Lightbox */}
      {activeDish && (
        <div
          className="public-food-preview"
          role="dialog"
          aria-modal="true"
          aria-label={activeDish.title}
          onClick={() => setPreviewIdx(null)}
        >
          <div className="public-food-preview__box" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="public-food-preview__close"
              onClick={() => setPreviewIdx(null)}
              aria-label="Close image preview"
              autoFocus
            >
              <X size={20} />
            </button>
            <button
              type="button"
              className="public-food-preview__nav public-food-preview__nav--prev"
              onClick={() => setPreviewIdx((i) => (i - 1 + ALL_DISHES.length) % ALL_DISHES.length)}
              aria-label="Previous dish"
            >
              <ArrowLeft size={19} />
            </button>
            <button
              type="button"
              className="public-food-preview__nav public-food-preview__nav--next"
              onClick={() => setPreviewIdx((i) => (i + 1) % ALL_DISHES.length)}
              aria-label="Next dish"
            >
              <ArrowRight size={19} />
            </button>
            <img className="public-food-preview__img" src={activeDish.src} alt={activeDish.title} />
            <div className="public-food-preview__caption">
              <div>
                <span className="public-food-motion__cat">{activeDish.category}</span>
                <strong>{activeDish.title}</strong>
                <small>{activeDish.note}</small>
              </div>
              <a
                href="#menu"
                onClick={() => setPreviewIdx(null)}
                className="public-button public-button--primary shrink-0"
              >
                See on Menu
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
