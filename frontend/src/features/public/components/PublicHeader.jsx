import { useEffect, useState } from 'react';
import { ArrowUpRight, Flame, Menu, X } from 'lucide-react';
import { publicContactApi } from '../../../api/endpoints';

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Menu', href: '#menu' },
  { label: 'About', href: '#about' },
  { label: 'Offers', href: '#offers' },
  { label: 'Gallery', href: '#gallery' },
  { label: 'Contact', href: '#contact' },
];

export function PublicHeader() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [restaurantName, setRestaurantName] = useState('Ceylon Spice');

  useEffect(() => {
    const updateScrollState = () => setIsScrolled(window.scrollY > 24);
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
    let active = true;
    publicContactApi.get().then((response) => {
      if (active && response?.data?.name) setRestaurantName(response.data.name);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <header className={`public-header${isScrolled ? ' public-header--scrolled' : ''}`}>
      <div className="public-header__inner public-container">
        <a className="public-brand" href="#home" onClick={closeMenu} aria-label={`${restaurantName} home`}>
          <span className="public-brand__mark" aria-hidden="true">
            <Flame size={22} strokeWidth={1.65} />
          </span>
          <span className="public-brand__wordmark">
            <span className="public-brand__name">{restaurantName}</span>
            <span className="public-brand__descriptor">Kitchen &amp; Grill</span>
          </span>
        </a>

        <nav className="public-nav" aria-label="Main navigation">
          {NAV_LINKS.map(({ label, href }) => (
            <a className="public-nav__link" href={href} key={label}>
              {label}
            </a>
          ))}
        </nav>

        <a className="public-button public-button--primary public-header__booking" href="#reservation">
          Book a Table <ArrowUpRight size={16} aria-hidden="true" />
        </a>

        <button
          type="button"
          className="public-header__menu-toggle"
          aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isMenuOpen}
          aria-controls="public-mobile-navigation"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          {isMenuOpen ? <X size={23} /> : <Menu size={23} />}
        </button>
      </div>

      <nav
        id="public-mobile-navigation"
        className={`public-mobile-nav${isMenuOpen ? ' public-mobile-nav--open' : ''}`}
        aria-label="Mobile navigation"
        aria-hidden={!isMenuOpen}
      >
        {NAV_LINKS.map(({ label, href }, index) => (
          <a
            className="public-mobile-nav__link"
            href={href}
            key={label}
            onClick={closeMenu}
            tabIndex={isMenuOpen ? 0 : -1}
            style={{ '--menu-item-index': index }}
          >
            {label}
          </a>
        ))}
        <a
          className="public-button public-button--primary public-mobile-nav__booking"
          href="#reservation"
          onClick={closeMenu}
          tabIndex={isMenuOpen ? 0 : -1}
        >
          Book a Table <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </nav>
    </header>
  );
}
