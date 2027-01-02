import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Lock, Menu, ShoppingBag, X } from 'lucide-react';
import { usePublicRestaurant } from '../PublicRestaurantContext';
import './public-header-creative.css';

const NAV_LINKS = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'about', label: 'Our Story', href: '#about' },
  { id: 'menu', label: 'Menu', href: '#menu' },
  { id: 'offers', label: 'Offers', href: '#offers' },
  { id: 'gallery', label: 'Gallery', href: '#gallery' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];

const HEADER_OFFSET = 88;

export function PublicHeader() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSection, setActiveSection] = useState('home');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { contact } = usePublicRestaurant();
  const restaurantName = contact?.name || 'Ceylon Spice';
  const lockSpyUntil = useRef(0);

  // Accurate scroll-position spy + progress bar (throttled via requestAnimationFrame)
  useEffect(() => {
    let rafId = null;

    const updateOnScroll = () => {
      rafId = null;
      const y = window.scrollY || 0;
      setIsScrolled(y > 20);

      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0);

      // Avoid fighting active highlight during programmatic smooth scroll
      if (Date.now() < lockSpyUntil.current) return;

      // If near the very bottom of the page, highlight Contact
      if (docHeight > 0 && y >= docHeight - 60) {
        setActiveSection('contact');
        return;
      }

      let current = 'home';
      for (const link of NAV_LINKS) {
        const el = document.getElementById(link.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= HEADER_OFFSET + 60) {
          current = link.id;
        }
      }
      setActiveSection(current);
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateOnScroll);
      }
    };

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };

    updateOnScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('keydown', onKeyDown);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Lock background scroll when mobile menu is open
  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isMenuOpen]);

  const scrollToSection = useCallback((event, id) => {
    event.preventDefault();
    setIsMenuOpen(false);
    setActiveSection(id);
    lockSpyUntil.current = Date.now() + 700;

    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      window.history.replaceState(null, '', '#home');
      return;
    }

    const target = document.getElementById(id);
    if (target) {
      const top = target.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      window.history.replaceState(null, '', `#${id}`);
    }
  }, []);

  return (
    <>
      {/* Top Scroll Progress Ribbon */}
      <div className="pub-nav-progress" aria-hidden="true">
        <div
          className="pub-nav-progress__fill"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>

      <header className={`pub-nav-shell${isScrolled ? ' is-scrolled' : ''}`}>
        <div className="pub-nav-bar">
          {/* Brand Logo */}
          <a
            className="pub-nav-brand"
            href="#home"
            onClick={(e) => scrollToSection(e, 'home')}
            aria-label={`${restaurantName} home`}
          >
            <img
              src="/ceylon-spice-mark.svg"
              alt=""
              className="pub-nav-brand__logo"
              width="40"
              height="40"
            />
            <span className="pub-nav-brand__text">
              <strong>{restaurantName}</strong>
              <small>Kitchen &amp; Grill</small>
            </span>
          </a>

          {/* Desktop Center Navigation */}
          <nav className="pub-nav-links" aria-label="Main navigation">
            {NAV_LINKS.map(({ id, label, href }) => {
              const active = activeSection === id;
              return (
                <a
                  key={id}
                  href={href}
                  onClick={(e) => scrollToSection(e, id)}
                  className={`pub-nav-link${active ? ' is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  {label}
                </a>
              );
            })}
          </nav>

          {/* Desktop Right Actions */}
          <div className="pub-nav-actions">
            <a
              href="#reservation"
              onClick={(e) => scrollToSection(e, 'reservation')}
              className="pub-nav-btn pub-nav-btn--ghost"
            >
              <CalendarDays size={14} aria-hidden="true" />
              <span>Book Table</span>
            </a>

            <a
              href="#menu"
              onClick={(e) => scrollToSection(e, 'menu')}
              className="pub-nav-btn pub-nav-btn--primary"
            >
              <ShoppingBag size={14} aria-hidden="true" />
              <span>Order Now</span>
            </a>

            <Link
              to="/login"
              className="pub-nav-staff"
              title="Staff Portal Sign In"
              aria-label="Staff Portal Sign In"
            >
              <Lock size={14} aria-hidden="true" />
              <span>Staff</span>
            </Link>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            className="pub-nav-toggle"
            aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMenuOpen}
            aria-controls="public-mobile-drawer"
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Mobile Backdrop & Slide-Down Drawer */}
        {isMenuOpen && (
          <div
            className="pub-nav-backdrop"
            aria-hidden="true"
            onClick={() => setIsMenuOpen(false)}
          />
        )}

        <nav
          id="public-mobile-drawer"
          className={`pub-nav-drawer${isMenuOpen ? ' is-open' : ''}`}
          aria-label="Mobile navigation"
          aria-hidden={!isMenuOpen}
        >
          <div className="pub-nav-drawer__links">
            {NAV_LINKS.map(({ id, label, href }) => {
              const active = activeSection === id;
              return (
                <a
                  key={id}
                  href={href}
                  onClick={(e) => scrollToSection(e, id)}
                  className={`pub-nav-drawer__link${active ? ' is-active' : ''}`}
                  tabIndex={isMenuOpen ? 0 : -1}
                >
                  <span>{label}</span>
                  {active && <span className="pub-nav-drawer__dot" aria-hidden="true" />}
                </a>
              );
            })}
          </div>

          <div className="pub-nav-drawer__actions">
            <a
              href="#menu"
              onClick={(e) => scrollToSection(e, 'menu')}
              className="pub-nav-btn pub-nav-btn--primary w-full justify-center"
              tabIndex={isMenuOpen ? 0 : -1}
            >
              <ShoppingBag size={15} aria-hidden="true" />
              <span>Order Now</span>
            </a>
            <a
              href="#reservation"
              onClick={(e) => scrollToSection(e, 'reservation')}
              className="pub-nav-btn pub-nav-btn--ghost w-full justify-center"
              tabIndex={isMenuOpen ? 0 : -1}
            >
              <CalendarDays size={15} aria-hidden="true" />
              <span>Book a Table</span>
            </a>
            <Link
              to="/login"
              onClick={() => setIsMenuOpen(false)}
              className="pub-nav-drawer__staff"
              tabIndex={isMenuOpen ? 0 : -1}
            >
              <Lock size={14} aria-hidden="true" />
              <span>Staff Portal Sign In</span>
            </Link>
          </div>
        </nav>
      </header>
    </>
  );
}
