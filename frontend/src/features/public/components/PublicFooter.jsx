import { useEffect, useState } from 'react';
import { ArrowUpRight, Facebook, Flame, Instagram, MapPin, Phone, Mail, Clock3, Youtube } from 'lucide-react';
import { publicContactApi } from '../../../api/endpoints';
import './public-footer.css';

const SOCIALS = [
  { label: 'Instagram', href: import.meta.env.VITE_RESTAURANT_INSTAGRAM_URL, Icon: Instagram },
  { label: 'Facebook', href: import.meta.env.VITE_RESTAURANT_FACEBOOK_URL, Icon: Facebook },
  { label: 'YouTube', href: import.meta.env.VITE_RESTAURANT_YOUTUBE_URL, Icon: Youtube },
].filter(({ href }) => {
  try { return href && ['https:', 'http:'].includes(new URL(href).protocol); } catch { return false; }
});

function openingHoursRows(hours) {
  if (!hours || typeof hours !== 'object' || Array.isArray(hours)) return [];
  return Object.entries(hours).flatMap(([day, value]) => {
    if (typeof value === 'string' && value.trim()) return [[day, value]];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (value.open && value.close) return [[day, `${value.open} – ${value.close}`]];
      if (value.closed) return [[day, 'Closed']];
    }
    return [];
  });
}

export function PublicFooter() {
  const [contact, setContact] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const hours = openingHoursRows(contact?.openingHours);

  useEffect(() => {
    let active = true;
    publicContactApi.get().then((response) => {
      if (active) setContact(response?.data || null);
    }).catch(() => {}).finally(() => {
      if (active) setLoaded(true);
    });
    return () => { active = false; };
  }, []);

  return (
    <footer className="public-footer">
      <div className="public-container">
        <div className="public-footer__main">
          <div className="public-footer__brand-column">
            <a className="public-footer__brand" href="#home" aria-label={`${contact?.name || 'Ceylon Spice'} home`}>
              <span className="public-footer__mark" aria-hidden="true"><Flame size={23} strokeWidth={1.6} /></span>
              <span><strong>{contact?.name || 'Ceylon Spice'}</strong><small>Kitchen &amp; Grill</small></span>
            </a>
            <p>{contact?.tagline || 'Island warmth, thoughtful cooking, and a table made for good company.'}</p>
            {SOCIALS.length > 0 && (
              <div className="public-footer__socials" aria-label="Social media">
                {SOCIALS.map(({ label, href, Icon }) => <a href={href} key={label} target="_blank" rel="noreferrer" aria-label={`Visit us on ${label}`}><Icon size={17} aria-hidden="true" /></a>)}
              </div>
            )}
          </div>

          <nav className="public-footer__column" aria-label="Quick links">
            <h2>Explore</h2>
            <a href="#home">Home</a><a href="#about">Our story</a><a href="#offers">Offers</a><a href="#gallery">Gallery</a><a href="#contact">Contact</a>
          </nav>

          <nav className="public-footer__column" aria-label="Menu links">
            <h2>From our menu</h2>
            <a href="#menu">Food categories</a><a href="#popular-dishes">Popular dishes</a><a href="#live-offers">Current offers</a><a href="#reservation">Book a table</a>
          </nav>

          <div className="public-footer__column public-footer__contact">
            <h2>Find us</h2>
            {contact?.address && <p><MapPin size={15} aria-hidden="true" />{contact.address}</p>}
            {contact?.phone && <a href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}><Phone size={15} aria-hidden="true" />{contact.phone}</a>}
            {contact?.email && <a href={`mailto:${contact.email}`}><Mail size={15} aria-hidden="true" />{contact.email}</a>}
            {!contact?.address && !contact?.phone && !contact?.email && loaded && <p>Contact details have not been added yet.</p>}
            {hours.length > 0 && <div className="public-footer__hours"><h3><Clock3 size={15} aria-hidden="true" />Opening hours</h3>{hours.map(([day, value]) => <div key={day}><span>{day}</span><span>{value}</span></div>)}</div>}
            <a className="public-footer__reservation-link" href="#reservation">Reserve your table <ArrowUpRight size={15} aria-hidden="true" /></a>
          </div>
        </div>

        <div className="public-footer__bottom">
          <span>© {new Date().getFullYear()} {contact?.name || 'Ceylon Spice'}. All rights reserved.</span>
          {contact?.website && <a href={contact.website.startsWith('http') ? contact.website : `https://${contact.website}`} target="_blank" rel="noreferrer">Visit our website <ArrowUpRight size={13} aria-hidden="true" /></a>}
          <a href="#home" className="public-footer__back-top">Back to top ↑</a>
        </div>
      </div>
    </footer>
  );
}
