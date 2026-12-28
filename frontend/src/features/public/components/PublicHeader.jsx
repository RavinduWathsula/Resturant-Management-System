import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Lock, Menu, ShoppingBag, X } from 'lucide-react';
import { usePublicRestaurant } from '../PublicRestaurantContext';
import './public-header-creative.css';

const NAV_LINKS = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'about', label: 'Our Story', href: '#about' },
  { id: 'menu', label: 'Menu', href: '#menu' },
  { id: 'offers', label: 'Offers', href: '#offers' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];

export function PublicHeader() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSection, setActiveSection] = useState('home');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { contact } = usePublicRestaurant();
  const restaurantName = contact?.name || 'Ceylon Spice';

  useEffect(() => {
    const updateScrollState = () => {
      const y = window.scrollY || 0;
      setIsScrolled(y > 24);
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0);
    };

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };

    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const sections = NAV_LINKS.map((l) => document.getElementById(l.id)).filter(Boolean);
    if (!sections.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-28% 0px -52% 0px', threshold: [0.1, 0.35, 0.6] }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, []);

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <>
      <div className="public-header__progress-track" aria-hidden="true">
        <div
          className="public-header__progress-fill"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>

      <header
        className={`public-header public-header--creative${
          isScrolled ? ' public-header--scrolled' : ''
        }`}
      >
        <div className="public-header__capsule">
          <a
            className="public-brand"
            href="#home"
            onClick={closeMenu}
            aria-label={`${restaurantName} home`}
          >
            <span className="public-brand__mark" aria-hidden="true">
              <img
                src="/ceylon-spice-mark.svg"
                alt=""
                className="w-full h-full object-cover rounded-full"
              />
            </span>
            <span className="public-brand__wordmark">
              <span className="public-brand__name">{restaurantName}</span>
              <span className="public-brand__descriptor">Kitchen &amp; Grill</span>
            </span>
          </a>

          <nav className="public-nav" aria-label="Main navigation">
            {NAV_LINKS.map(({ id, label, href }) => {
              const active = activeSection === id;
              return (
                <a
                  className={`public-nav__link${active ? ' is-active' : ''}`}
                  href={href}
                  key={id}
                  aria-current={active ? 'page' : undefined}
                >
                  {label}
                </a>
              );
            })}
          </nav>

          <div className="public-header__actions">
            <Link
              to="/login"
              className="public-header__staff-link"
              title="Staff Portal Sign In"
              aria-label="Staff Portal Sign In"
            >
              <Lock size={14} aria-hidden="true" />
            </Link>
            <a className="public-header__cta" href="#menu">
              <ShoppingBag size={14} aria-hidden="true" />
              <span>Order Now</span>
            </a>
          </div>

          <button
            type="button"
            className="public-header__menu-toggle"
            aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMenuOpen}
            aria-controls="public-mobile-navigation"
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav
          id="public-mobile-navigation"
          className={`public-mobile-nav${isMenuOpen ? ' public-mobile-nav--open' : ''}`}
          aria-label="Mobile navigation"
          aria-hidden={!isMenuOpen}
        >
          {NAV_LINKS.map(({ id, label, href }, index) => (
            <a
              className="public-mobile-nav__link"
              href={href}
              key={id}
              onClick={closeMenu}
              tabIndex={isMenuOpen ? 0 : -1}
              style={{ '--menu-item-index': index }}
            >
              {label}
            </a>
          ))}
          <div className="flex flex-col gap-2.5 pt-2">
            <a
              className="public-button public-button--primary public-mobile-nav__booking"
              href="#menu"
              onClick={closeMenu}
              tabIndex={isMenuOpen ? 0 : -1}
            >
              <ShoppingBag size={15} aria-hidden="true" /> Order Now
            </a>
            <Link
              to="/login"
              onClick={closeMenu}
              tabIndex={isMenuOpen ? 0 : -1}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-900/20 py-2.5 text-xs font-semibold text-slate-700 hover:bg-white"
            >
              <Lock size={13} aria-hidden="true" /> Staff Portal Sign In
            </Link>
          </div>
        </nav>
      </header>
    </>
  );
}
