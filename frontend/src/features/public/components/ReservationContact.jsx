import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Globe2,
  Instagram,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { getErrorMessage } from '../../../api/axios';
import { publicReservationsApi } from '../../../api/endpoints';
import { usePublicRestaurant } from '../PublicRestaurantContext';
import { DiningZone3D } from './DiningZone3D';
import './reservation-editorial.css';

const RESERVATION_PHOTO =
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1400&q=85';

const SUGGESTED_TIMES = ['12:30', '13:30', '18:30', '19:30', '20:30'];

function colomboDateOffset(daysAhead = 0) {
  const target = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(target);
  const map = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function createInitialForm() {
  return {
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    date: colomboDateOffset(1),
    time: '19:30',
    partySize: '2',
    specialRequests: '',
  };
}

function formatOpeningHours(hours) {
  if (!hours || typeof hours !== 'object' || Array.isArray(hours)) return [];
  return Object.entries(hours).flatMap(([day, value]) => {
    if (typeof value === 'string' && value.trim()) return [[day, value]];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const open = value.open || value.opensAt;
      const close = value.close || value.closesAt;
      if (open && close) return [[day, `${open} – ${close}`]];
      if (value.closed === true) return [[day, 'Closed']];
    }
    return [];
  });
}

function safeWebsite(value) {
  if (!value) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function ReservationContact() {
  const [form, setForm] = useState(createInitialForm);
  const [selectedZone, setSelectedZone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const { contact, loading: contactLoading, unavailable: contactUnavailable } = usePublicRestaurant();
  const requestLock = useRef(false);
  const formTopRef = useRef(null);

  const minimumDate = colomboDateOffset(0);
  const hours = formatOpeningHours(contact?.openingHours);
  const website = safeWebsite(contact?.website);
  const mapsUrl = contact?.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.address)}`
    : null;

  // Listen for prefill events from Hero, Interactive Menu, Signature Dishes, and Offers
  useEffect(() => {
    const onHeroPrefill = (event) => {
      const { date, partySize, preOrderSummary, note } = event.detail || {};
      const incomingNote = preOrderSummary || note;
      setForm((current) => ({
        ...current,
        ...(date ? { date } : {}),
        ...(partySize ? { partySize: String(partySize) } : {}),
        ...(incomingNote ? { specialRequests: String(incomingNote).slice(0, 255) } : {}),
      }));
      setConfirmedBooking(null);
      setSubmitError('');
    };
    window.addEventListener('rms:hero-prefill-reservation', onHeroPrefill);
    return () => window.removeEventListener('rms:hero-prefill-reservation', onHeroPrefill);
  }, []);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setConfirmedBooking(null);
    setSubmitError('');
  };

  const handleSelectZone = (zoneName) => {
    setSelectedZone(zoneName);
    setForm((current) => {
      const stripped = current.specialRequests
        .replace(/^Preferred seating:\s*[^|•\n]+(\s*\|\s*)?/i, '')
        .trim();
      const nextNotes = zoneName
        ? stripped
          ? `Preferred seating: ${zoneName} | ${stripped}`
          : `Preferred seating: ${zoneName}`
        : stripped;
      return { ...current, specialRequests: nextNotes.slice(0, 255) };
    });
    setConfirmedBooking(null);
    setSubmitError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (requestLock.current) return;

    const cleanName = form.customerName.trim();
    if (cleanName.length < 2) {
      setSubmitError('Please enter your full name (at least 2 characters).');
      return;
    }

    const digits = form.customerPhone.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) {
      setSubmitError('Please enter a valid phone number with 9 to 15 digits.');
      return;
    }

    const emailVal = form.customerEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      setSubmitError('Please enter a valid email address.');
      return;
    }

    if (!form.date || form.date < minimumDate) {
      setSubmitError('Please choose a reservation date from today onward.');
      return;
    }

    if (!form.time) {
      setSubmitError('Please select a preferred reservation time.');
      return;
    }

    const reservationTime = new Date(`${form.date}T${form.time}:00+05:30`);
    if (Number.isNaN(reservationTime.getTime()) || reservationTime <= new Date()) {
      setSubmitError('Please choose a future reservation date and time.');
      return;
    }

    requestLock.current = true;
    setSubmitting(true);
    setSubmitError('');

    try {
      await publicReservationsApi.create({
        customerName: cleanName,
        customerPhone: form.customerPhone.trim(),
        customerEmail: emailVal,
        reservationTime: reservationTime.toISOString(),
        partySize: Number(form.partySize),
        specialRequests: form.specialRequests.trim(),
      });

      setConfirmedBooking({
        name: cleanName,
        date: form.date,
        time: form.time,
        partySize: form.partySize,
      });
      setForm(createInitialForm());
      setSelectedZone('');
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (error) {
      setSubmitError(getErrorMessage(error, 'We could not send your request. Please try again.'));
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } finally {
      requestLock.current = false;
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* SECTION 1 — "YOUR TABLE IS WAITING." */}
      <section
        id="reservation"
        className="res-editorial"
        aria-labelledby="reservation-title"
      >
        <div className="res-editorial__container">
          <header className="res-editorial__header">
            <div>
              <span className="res-editorial__kicker">
                <Sparkles size={13} />
                Table Reservations • Live Desk
              </span>
              <h2 id="reservation-title" className="res-editorial__title">
                YOUR TABLE
                <em>is Waiting.</em>
              </h2>
            </div>

            <p className="res-editorial__lead">
              Reserve your preferred evening with us. Select a date, time, and seating ambiance —
              our hospitality team will confirm your table promptly.
            </p>
          </header>

          <div className="res-editorial__grid">
            {/* Left: Editorial Restaurant Photography + Floating Labels + 3D Zone Picker */}
            <div className="res-visual-col">
              <div className="res-photo-stage">
                <div className="res-photo-main">
                  <img
                    src={RESERVATION_PHOTO}
                    alt={`Warm candlelit dining tables at ${contact?.name || 'our restaurant'}`}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <span className="res-float-badge res-float-badge--top public-float-slow">
                  <CalendarDays size={13} />
                  Direct Table Request
                </span>
                <span className="res-float-badge res-float-badge--burgundy res-float-badge--bottom public-float-reverse">
                  <Clock3 size={13} />
                  Asia / Colombo Time
                </span>
              </div>

              <DiningZone3D selectedZone={selectedZone} onSelectZone={handleSelectZone} />
            </div>

            {/* Right: Premium Booking Form */}
            <form ref={formTopRef} className="res-form-card" onSubmit={submit} noValidate>
              <div className="res-form-card__top">
                <div>
                  <h3 className="res-form-card__title">Book Your Table</h3>
                  <p className="res-form-card__sub">
                    Fields marked <b>*</b> are required
                  </p>
                </div>
              </div>

              {confirmedBooking && (
                <div className="res-confirmation" role="status">
                  <div className="res-confirmation__head">
                    <CheckCircle2 size={22} />
                    <span>Reservation Request Received</span>
                  </div>
                  <p>
                    Thank you, <strong>{confirmedBooking.name}</strong>. Our team has received your
                    request and will confirm your table shortly.
                  </p>
                  <div className="res-confirmation__meta">
                    <span className="res-confirmation__chip">{confirmedBooking.date}</span>
                    <span className="res-confirmation__chip">{confirmedBooking.time}</span>
                    <span className="res-confirmation__chip">
                      {confirmedBooking.partySize}{' '}
                      {Number(confirmedBooking.partySize) === 1 ? 'Guest' : 'Guests'}
                    </span>
                  </div>
                </div>
              )}

              {submitError && (
                <div className="res-notice res-notice--error" role="alert">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="res-fields">
                <label className="res-field res-field--wide">
                  <span className="res-field__label">
                    <User size={13} /> Full Name <b>*</b>
                  </span>
                  <input
                    name="customerName"
                    value={form.customerName}
                    onChange={update}
                    autoComplete="name"
                    required
                    minLength="2"
                    maxLength="120"
                    placeholder="Enter your full name"
                  />
                </label>

                <label className="res-field">
                  <span className="res-field__label">
                    <Phone size={13} /> Phone Number <b>*</b>
                  </span>
                  <input
                    name="customerPhone"
                    type="tel"
                    value={form.customerPhone}
                    onChange={update}
                    autoComplete="tel"
                    required
                    maxLength="30"
                    placeholder="+94 77 123 4567"
                  />
                </label>

                <label className="res-field">
                  <span className="res-field__label">
                    <Mail size={13} /> Email Address <b>*</b>
                  </span>
                  <input
                    name="customerEmail"
                    type="email"
                    value={form.customerEmail}
                    onChange={update}
                    autoComplete="email"
                    required
                    maxLength="160"
                    placeholder="you@example.com"
                  />
                </label>

                <label className="res-field">
                  <span className="res-field__label">
                    <CalendarDays size={13} /> Reservation Date <b>*</b>
                  </span>
                  <input
                    name="date"
                    type="date"
                    value={form.date}
                    onChange={update}
                    min={minimumDate}
                    required
                  />
                </label>

                <label className="res-field">
                  <span className="res-field__label">
                    <Users size={13} /> Number of Guests <b>*</b>
                  </span>
                  <select name="partySize" value={form.partySize} onChange={update} required>
                    {Array.from({ length: 12 }, (_, idx) => idx + 1).map((count) => (
                      <option key={count} value={count}>
                        {count} {count === 1 ? 'Guest' : 'Guests'}
                      </option>
                    ))}
                    <option value="15">13–15 Guests</option>
                    <option value="20">16–20 Guests</option>
                    <option value="25">20+ Guests</option>
                  </select>
                </label>

                <div className="res-field res-field--wide">
                  <label className="res-field__label" htmlFor="res-time-input">
                    <Clock3 size={13} /> Reservation Time <b>*</b>
                  </label>
                  <input
                    id="res-time-input"
                    name="time"
                    type="time"
                    value={form.time}
                    onChange={update}
                    required
                  />
                  <div className="res-time-slots" aria-label="Popular dining times">
                    {SUGGESTED_TIMES.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        className={`res-time-slot ${form.time === slot ? 'is-active' : ''}`}
                        onClick={() => {
                          setForm((curr) => ({ ...curr, time: slot }));
                          setSubmitError('');
                        }}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="res-field res-field--wide">
                  <span className="res-field__label">
                    <MessageSquare size={13} /> Special Requests <span>(optional)</span>
                  </span>
                  <textarea
                    name="specialRequests"
                    value={form.specialRequests}
                    onChange={update}
                    maxLength="255"
                    rows="3"
                    placeholder="Allergies, celebration notes, promo codes, or seating preferences"
                  />
                </label>
              </div>

              <button className="res-submit" type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Sending Request…
                  </>
                ) : (
                  <>
                    Confirm Table Request
                    <Send size={15} />
                  </>
                )}
              </button>

              <p className="res-privacy">
                Your contact information is used solely to confirm and coordinate your reservation.
              </p>
            </form>
          </div>
        </div>
      </section>

      {/* SECTION 2 — CONTACT DETAILS, LOCATION, OPENING HOURS & SOCIAL LINKS */}
      <section id="contact" className="contact-editorial" aria-labelledby="contact-title">
        <div className="contact-editorial__container">
          <header className="contact-editorial__head">
            <div>
              <span className="contact-editorial__kicker">
                <MapPin size={13} />
                Visit &amp; Connect
              </span>
              <h2 id="contact-title" className="contact-editorial__title">
                Come Find Us at <em>{contact?.name || 'Our Table'}.</em>
              </h2>
            </div>
            <p className="contact-editorial__sub">
              {contact?.tagline ||
                'Reach out for private dining, group gatherings, or any questions before your visit.'}
            </p>
          </header>

          {contactUnavailable && (
            <p className="contact-empty">Restaurant contact details are temporarily unavailable.</p>
          )}

          {!contactLoading &&
            !contactUnavailable &&
            !contact?.address &&
            !contact?.phone &&
            !contact?.email &&
            !hours.length &&
            !website && (
              <p className="contact-empty">
                Restaurant contact details have not been configured in Settings yet.
              </p>
            )}

          <div className="contact-grid">
            {contact?.address && (
              <article className="contact-card">
                <span className="contact-card__icon">
                  <MapPin size={20} />
                </span>
                <h3>Location</h3>
                <p>{contact.address}</p>
                {mapsUrl && (
                  <a
                    className="contact-card__link"
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open in Google Maps <ArrowUpRight size={14} />
                  </a>
                )}
              </article>
            )}

            {contact?.phone && (
              <article className="contact-card">
                <span className="contact-card__icon">
                  <Phone size={20} />
                </span>
                <h3>Phone</h3>
                <p>{contact.phone}</p>
                <a
                  className="contact-card__link"
                  href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}
                >
                  Call Restaurant <ArrowUpRight size={14} />
                </a>
              </article>
            )}

            {contact?.email && (
              <article className="contact-card">
                <span className="contact-card__icon">
                  <Mail size={20} />
                </span>
                <h3>Email</h3>
                <p>{contact.email}</p>
                <a className="contact-card__link" href={`mailto:${contact.email}`}>
                  Send an Email <ArrowUpRight size={14} />
                </a>
              </article>
            )}

            {hours.length > 0 && (
              <article className="contact-card contact-card--hours">
                <span className="contact-card__icon">
                  <Clock3 size={20} />
                </span>
                <h3>Opening Hours</h3>
                <dl className="contact-hours-list">
                  {hours.map(([day, value]) => (
                    <div className="contact-hours-row" key={day}>
                      <dt>{day}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            )}

            {(website || contact?.phone || contact?.email) && (
              <article className="contact-card">
                <span className="contact-card__icon">
                  <Globe2 size={20} />
                </span>
                <h3>Online &amp; Social</h3>
                <p>Follow updates or connect directly with {contact?.name || 'our restaurant'}.</p>
                <div className="contact-socials">
                  {website && (
                    <a
                      className="contact-social-pill"
                      href={website}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Globe2 size={14} />
                      {new URL(website).hostname}
                    </a>
                  )}
                  {website && (
                    <a
                      className="contact-social-pill"
                      href={website}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Restaurant social updates"
                    >
                      <Instagram size={14} />
                      Social Updates
                    </a>
                  )}
                </div>
              </article>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
