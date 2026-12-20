import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChefHat, Clock, Flame, Leaf, RefreshCw, RotateCcw, Sparkles, UtensilsCrossed } from 'lucide-react';
import { getErrorMessage } from '../../../api/axios';
import { publicMenuApi } from '../../../api/endpoints';
import { formatCurrency } from '../../../utils/formatters';
import { use3DTilt } from '../hooks/use3DTilt';
import './menu-3d.css';

const CATEGORY_PHOTOS = [
  { test: /rice|curry|kottu|ceylon|lankan/i, src: 'https://images.unsplash.com/photo-1743525700011-afac212694d7?auto=format&fit=crop&w=1000&q=82' },
  { test: /burger/i, src: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1000&q=82' },
  { test: /pizza/i, src: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1000&q=82' },
  { test: /main|grill|signature|seafood|starter|short eat/i, src: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1000&q=82' },
  { test: /beverage|drink|tea|juice/i, src: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=1000&q=82' },
  { test: /dessert|sweet|cake/i, src: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=1000&q=82' },
];

const DEFAULT_CATEGORY_PHOTO = 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1000&q=82';
const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '');

function categoryPhoto(name = '') {
  return CATEGORY_PHOTOS.find(({ test }) => test.test(name))?.src || DEFAULT_CATEGORY_PHOTO;
}

function menuItemPhoto(item) {
  const uploadedImage = item.imageUrl;
  if (uploadedImage) {
    return uploadedImage.startsWith('http') || uploadedImage.startsWith('data:')
      ? uploadedImage
      : `${API_ORIGIN}${uploadedImage}`;
  }
  return categoryPhoto(item.categoryName);
}

function FoodImage({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [src]);

  return (
    <div className={`public-menu__image-wrap ${className}`}>
      {failed ? (
        <div className="public-menu__image-fallback" role="img" aria-label={alt}>
          <UtensilsCrossed size={28} aria-hidden="true" />
          <span>Fresh from our kitchen</span>
        </div>
      ) : (
        <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} />
      )}
    </div>
  );
}

function MenuLoadingState() {
  return (
    <div className="public-menu__cards" aria-label="Loading menu" aria-busy="true">
      {Array.from({ length: 3 }).map((_, index) => (
        <div className="public-menu__skeleton" key={index}>
          <div className="public-menu__skeleton-image" />
          <div className="public-menu__skeleton-copy">
            <span />
            <span />
            <span />
          </div>
        </div>
      ))}
    </div>
  );
}

function MenuError({ message, onRetry }) {
  return (
    <div className="public-menu__error" role="alert">
      <div>
        <strong>We couldn’t load the menu just now.</strong>
        <p>{message}</p>
      </div>
      <button className="public-button public-button--secondary" type="button" onClick={onRetry}>
        <RefreshCw size={15} aria-hidden="true" /> Try again
      </button>
    </div>
  );
}

function DishCard3D({ item }) {
  const [flipped, setFlipped] = useState(false);
  const tiltRef = use3DTilt({ maxTilt: 6.5, smoothness: 0.14 });

  const defaultVariant = item.variants?.find((variant) => variant.isDefault);
  const price = defaultVariant?.price ?? item.basePrice;
  const prepMins = item.prepTimeMins || 15;

  return (
    <div className="public-dish-3d-stage">
      <div ref={tiltRef} className="public-dish-3d-tilt">
        <div className={`public-dish-3d-flipper${flipped ? ' is-flipped' : ''}`}>
          {/* FRONT FACE */}
          <article className="public-dish-card public-dish-3d-face public-dish-3d-face--front">
            <div className="public-dish-3d-glare" aria-hidden="true" />
            <div className="public-dish-card__media">
              <FoodImage src={menuItemPhoto(item)} alt={item.name} className="public-dish-card__photo" />
              {item.isPopular && (
                <span className="public-dish-card__popular">
                  <Flame size={13} fill="currentColor" aria-hidden="true" /> Popular
                </span>
              )}
              {item.isVeg && (
                <span className="public-dish-card__vegetarian" title="Vegetarian">
                  <Leaf size={15} aria-label="Vegetarian" />
                </span>
              )}
            </div>
            <div className="public-dish-card__body">
              <div className="public-dish-card__meta">{item.categoryName}</div>
              <h3>{item.name}</h3>
              <p>{item.description || 'Prepared fresh in our kitchen with the flavours of the island.'}</p>
              <div className="public-dish-card__footer">
                <div>
                  <span className="public-dish-card__price">{formatCurrency(price, 'LKR', 0)}</span>
                  <span className="public-dish-card__price-caption"> per serving</span>
                </div>
                <button
                  type="button"
                  className="public-dish-card__flip-btn"
                  onClick={() => setFlipped(true)}
                  aria-label={`View chef's note for ${item.name}`}
                >
                  <ChefHat size={13} aria-hidden="true" /> Chef’s Note
                </button>
              </div>
            </div>
          </article>

          {/* BACK FACE — CHEF'S NOTE */}
          <div className="public-dish-3d-face public-dish-3d-face--back" aria-hidden={!flipped}>
            <div className="public-dish-3d-back__header">
              <div>
                <span className="public-dish-3d-back__eyebrow">
                  <Sparkles size={12} aria-hidden="true" /> Chef’s Tasting Note
                </span>
                <h3 className="public-dish-3d-back__title">{item.name}</h3>
              </div>
              <button
                type="button"
                className="public-dish-3d-back__close"
                onClick={() => setFlipped(false)}
                aria-label={`Flip back ${item.name}`}
              >
                <RotateCcw size={12} aria-hidden="true" /> Back
              </button>
            </div>

            <div className="public-dish-3d-back__body">
              <p className="public-dish-3d-back__note">
                {item.description || 'Slow-crafted with roasted Ceylon spices and fresh local produce, plated to order.'}
              </p>

              <div className="public-dish-3d-back__pills">
                <span className="public-dish-3d-back__pill">
                  <Clock size={12} aria-hidden="true" /> ~{prepMins} mins fresh
                </span>
                <span className="public-dish-3d-back__pill">
                  {item.isVeg ? <Leaf size={12} aria-hidden="true" /> : <Flame size={12} aria-hidden="true" />}
                  {item.isVeg ? 'Vegetarian' : 'House Special'}
                </span>
              </div>

              {item.variants?.length > 0 && (
                <div className="public-dish-3d-back__variants">
                  <span className="public-dish-3d-back__variants-label">Available Portions</span>
                  {item.variants.slice(0, 3).map((v) => (
                    <div className="public-dish-3d-back__variant-row" key={v.id || v.name}>
                      <span>{v.name}</span>
                      <strong>{formatCurrency(v.price, 'LKR', 0)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="public-dish-3d-back__footer">
              <span className="text-xs text-amber-200/80">{item.categoryName}</span>
              <a className="public-dish-3d-back__cta" href="#reservation">
                Reserve a Table <ArrowRight size={13} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MenuShowcase() {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMenu = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [categoryResponse, itemResponse] = await Promise.all([
        publicMenuApi.listCategories(),
        publicMenuApi.listItems(),
      ]);
      setCategories(categoryResponse?.data || []);
      setItems(itemResponse?.data || []);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Please check your connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  const visibleItems = useMemo(() => {
    const filtered = selectedCategory
      ? items.filter((item) => item.categoryId === selectedCategory)
      : items;
    return filtered.slice(0, 6);
  }, [items, selectedCategory]);

  const exploreCategory = (categoryId) => {
    setSelectedCategory(categoryId);
    document.getElementById('popular-dishes')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const selectedCategoryName = categories.find((category) => category.id === selectedCategory)?.name;

  return (
    <section id="menu" className="public-menu" aria-labelledby="categories-title">
      <div className="public-menu__container public-container">
        <div className="public-menu__heading">
          <span className="public-eyebrow">A taste of the island</span>
          <h2 id="categories-title">Find your <em>favourite.</em></h2>
          <p>From familiar comfort to a little culinary adventure, there’s a place at our table for you.</p>
        </div>

        {error && <MenuError message={error} onRetry={loadMenu} />}

        {loading ? (
          <div className="public-category-grid" aria-label="Loading food categories" aria-busy="true">
            {Array.from({ length: 6 }).map((_, index) => <div className="public-category-skeleton" key={index} />)}
          </div>
        ) : categories.length ? (
          <div className="public-category-grid">
            {categories.map((category, index) => (
              <button
                className={`public-category-card${selectedCategory === category.id ? ' public-category-card--active' : ''}`}
                type="button"
                key={category.id}
                onClick={() => exploreCategory(category.id)}
                aria-pressed={selectedCategory === category.id}
              >
                <FoodImage src={categoryPhoto(category.name)} alt={`${category.name} cuisine`} className="public-category-card__photo" />
                <span className="public-category-card__shade" aria-hidden="true" />
                <span className="public-category-card__content">
                  <span className="public-category-card__count">{String(index + 1).padStart(2, '0')} / {String(categories.length).padStart(2, '0')}</span>
                  <strong>{category.name}</strong>
                  <span className="public-category-card__description">
                    {category.description || `Discover the ${category.name.toLowerCase()} our kitchen loves to make.`}
                  </span>
                  <span className="public-category-card__link">Explore category <ArrowRight size={15} aria-hidden="true" /></span>
                </span>
                <span className="public-category-card__item-count">{category.itemCount} {category.itemCount === 1 ? 'dish' : 'dishes'}</span>
              </button>
            ))}
          </div>
        ) : !error ? (
          <div className="public-menu__empty" role="status">
            <UtensilsCrossed size={25} aria-hidden="true" />
            <strong>Our menu is being refreshed.</strong>
            <p>Please check back soon for the latest from our kitchen.</p>
          </div>
        ) : null}

        <section id="popular-dishes" className="public-dishes" aria-labelledby="popular-dishes-title">
          <div className="public-dishes__heading">
            <div>
              <span className="public-eyebrow">Made for sharing</span>
              <h2 id="popular-dishes-title">Popular <em>dishes.</em></h2>
              <p>Guest favourites, prepared fresh and served with a little Ceylon warmth.</p>
            </div>
            <a className="public-dishes__all-link" href="#categories-title" onClick={() => setSelectedCategory(null)}>
              Browse all categories <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>

          <div className="public-dishes__filters" aria-label="Filter dishes by category">
            <button
              type="button"
              className={`public-dishes__filter${selectedCategory === null ? ' is-active' : ''}`}
              onClick={() => setSelectedCategory(null)}
              aria-pressed={selectedCategory === null}
            >
              All dishes
            </button>
            {categories.map((category) => (
              <button
                type="button"
                className={`public-dishes__filter${selectedCategory === category.id ? ' is-active' : ''}`}
                key={category.id}
                onClick={() => setSelectedCategory(category.id)}
                aria-pressed={selectedCategory === category.id}
              >
                {category.name}
              </button>
            ))}
          </div>

          {loading ? (
            <MenuLoadingState />
          ) : !error && visibleItems.length ? (
            <div className="public-menu__cards">
              {visibleItems.map((item) => (
                <DishCard3D key={item.id} item={item} />
              ))}
            </div>
          ) : !error ? (
            <div className="public-menu__empty public-menu__empty--dishes" role="status">
              <UtensilsCrossed size={25} aria-hidden="true" />
              <strong>{selectedCategoryName ? `No available dishes in ${selectedCategoryName} right now.` : 'No dishes are available right now.'}</strong>
              <p>Our kitchen updates availability throughout the day. Please check back soon.</p>
              {selectedCategory !== null && (
                <button type="button" className="public-button public-button--secondary" onClick={() => setSelectedCategory(null)}>
                  Show all dishes
                </button>
              )}
            </div>
          ) : null}
        </section>
      </div>
    </section>
  );
}
