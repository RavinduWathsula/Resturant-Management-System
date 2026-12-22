import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Clock3, Mail, MapPin, Phone, Send, Globe2 } from 'lucide-react';
import { getErrorMessage } from '../../../api/axios';
import { publicReservationsApi } from '../../../api/endpoints';
import { usePublicRestaurant } from '../PublicRestaurantContext';
import { DiningZone3D } from './DiningZone3D';
import './reservation-contact.css';

const INITIAL_FORM = {
  customerName: '', customerPhone: '', customerEmail: '', date: '', time: '', partySize: '2', specialRequests: '',
};

function colomboDateTime() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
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
  const [form, setForm] = useState(INITIAL_FORM);
  const [selectedZone, setSelectedZone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const { contact, loading: contactLoading, unavailable: contactUnavailable } = usePublicRestaurant();
  const requestLock = useRef(false);
  const today = colomboDateTime();
  const minimumDate = `${today.year}-${today.month}-${today.day}`;
  const hours = formatOpeningHours(contact?.openingHours);
  const website = safeWebsite(contact?.website);

  useEffect(() => {
    const onHeroPrefill = (event) => {
      const { date, partySize, preOrderSummary } = event.detail || {};
      setForm((current) => ({
        ...current,
        ...(date ? { date } : {}),
        ...(partySize ? { partySize: String(partySize) } : {}),
        ...(preOrderSummary ? { specialRequests: preOrderSummary.slice(0, 255) } : {}),
      }));
      setSuccess(false);
      setSubmitError('');
    };
    window.addEventListener('rms:hero-prefill-reservation', onHeroPrefill);
    return () => window.removeEventListener('rms:hero-prefill-reservation', onHeroPrefill);
  }, []);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setSuccess(false);
    setSubmitError('');
  };

  const handleSelectZone = (zoneName) => {
    setSelectedZone(zoneName);
    setForm((current) => {
      const stripped = current.specialRequests.replace(/^Preferred seating:\s*[^|•\n]+(\s*\|\s*)?/i, '').trim();
      const nextNotes = zoneName
        ? stripped
          ? `Preferred seating: ${zoneName} | ${stripped}`
          : `Preferred seating: ${zoneName}`
        : stripped;
      return { ...current, specialRequests: nextNotes.slice(0, 255) };
    });
    setSuccess(false);
    setSubmitError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (requestLock.current) return;
    const digits = form.customerPhone.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) {
      setSubmitError('Please enter a valid phone number with 9 to 15 digits.');
      return;
    }
    if (form.date < minimumDate) {
      setSubmitError('Please choose a date from today onward.');
      return;
    }
    const reservationTime = new Date(`${form.date}T${form.time}:00+05:30`);
    if (Number.isNaN(reservationTime.getTime()) || reservationTime <= new Date()) {
      setSubmitError('Please choose a future reservation time.');
      return;
    }

    requestLock.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      await publicReservationsApi.create({
        customerName: form.customerName.trim(),
        customerPhone: form.customerPhone.trim(),
        customerEmail: form.customerEmail.trim(),
        reservationTime: reservationTime.toISOString(),
        partySize: Number(form.partySize),
        specialRequests: form.specialRequests.trim(),
      });
      setSuccess(true);
      setForm(INITIAL_FORM);
      setSelectedZone('');
    } catch (error) {
      setSubmitError(getErrorMessage(error, 'We could not send your request. Please try again.'));
    } finally {
      requestLock.current = false;
      setSubmitting(false);
    }
  };

  return (
    <>
      <section id="reservation" className="public-reservation public-section" aria-labelledby="reservation-title">
        <div className="public-container public-reservation__layout">
          <div className="public-reservation__intro">
            <span className="public-eyebrow">Make it an occasion</span>
            <h2 id="reservation-title">Your table<br /><em>is waiting.</em></h2>
            <p>Tell us when you’d like to join us. Our team will review your request and get in touch to confirm your table.</p>
            <div className="public-reservation__aside">
              <span className="public-reservation__aside-mark" aria-hidden="true">“</span>
              <span>Good food is even better<br />when shared.</span>
            </div>
            <DiningZone3D selectedZone={selectedZone} onSelectZone={handleSelectZone} />
          </div>

          <form className="public-reservation__form" onSubmit={submit}>
            <div className="public-reservation__form-heading">
              <span className="public-eyebrow">Reserve with us</span>
              <p>Fields marked <b>*</b> are required</p>
            </div>
            {success && <div className="public-reservation__notice public-reservation__notice--success" role="status">Your request has been received. Our team will be in touch to confirm it.</div>}
            {submitError && <div className="public-reservation__notice public-reservation__notice--error" role="alert">{submitError}</div>}

            <div className="public-reservation__fields">
              <label className="public-reservation__field public-reservation__field--wide">Full name <b>*</b>
                <input name="customerName" value={form.customerName} onChange={update} autoComplete="name" required minLength="2" maxLength="120" placeholder="Your full name" />
              </label>
              <label className="public-reservation__field">Phone number <b>*</b>
                <input name="customerPhone" type="tel" value={form.customerPhone} onChange={update} autoComplete="tel" required maxLength="30" placeholder="+94 77 123 4567" />
              </label>
              <label className="public-reservation__field">Email address <b>*</b>
                <input name="customerEmail" type="email" value={form.customerEmail} onChange={update} autoComplete="email" required maxLength="160" placeholder="you@example.com" />
              </label>
              <label className="public-reservation__field">Date <b>*</b>
                <input name="date" type="date" value={form.date} onChange={update} min={minimumDate} required />
              </label>
              <label className="public-reservation__field">Time <b>*</b>
                <input name="time" type="time" value={form.time} onChange={update} required />
              </label>
              <label className="public-reservation__field">Guests <b>*</b>
                <select name="partySize" value={form.partySize} onChange={update} required>
                  {Array.from({ length: 12 }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count} {count === 1 ? 'guest' : 'guests'}</option>)}
                  <option value="15">13–15 guests</option>
                  <option value="20">16–20 guests</option>
                  <option value="25">More than 20 guests</option>
                </select>
              </label>
              <label className="public-reservation__field public-reservation__field--wide">Special requests <span>(optional)</span>
                <textarea name="specialRequests" value={form.specialRequests} onChange={update} maxLength="255" rows="3" placeholder="Dietary needs, occasion, or anything we should know" />
              </label>
            </div>
            <button className="public-button public-button--primary public-reservation__submit" type="submit" disabled={submitting}>
              {submitting ? 'Sending request…' : 'Request a Table'} <Send size={16} aria-hidden="true" />
            </button>
            <p className="public-reservation__privacy">Your details are used only to manage this reservation request.</p>
          </form>
        </div>
      </section>

      <section id="contact" className="public-contact public-section" aria-labelledby="contact-title">
        <div className="public-container">
          <div className="public-contact__heading">
            <div><span className="public-eyebrow">Come find us</span><h2 id="contact-title">A seat at <em>our table.</em></h2></div>
            <p>{contact?.tagline || 'Questions, plans, or simply craving something good? We’d love to hear from you.'}</p>
          </div>
          {contactUnavailable && <p className="public-contact__empty">Restaurant contact details are temporarily unavailable.</p>}
          {!contactLoading && !contactUnavailable && !contact?.address && !contact?.phone && !contact?.email && !hours.length && !website && <p className="public-contact__empty">Contact information has not been added yet.</p>}
          <div className="public-contact__grid">
            {contact?.address && <article className="public-contact__card"><span className="public-contact__icon"><MapPin size={20} /></span><h3>Visit us</h3><p>{contact.address}</p></article>}
            {contact?.phone && <a className="public-contact__card" href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}><span className="public-contact__icon"><Phone size={20} /></span><h3>Call us</h3><p>{contact.phone}</p></a>}
            {contact?.email && <a className="public-contact__card" href={`mailto:${contact.email}`}><span className="public-contact__icon"><Mail size={20} /></span><h3>Email us</h3><p>{contact.email}</p></a>}
            {hours.length > 0 && <article className="public-contact__card public-contact__card--hours"><span className="public-contact__icon"><Clock3 size={20} /></span><h3>Opening hours</h3><dl>{hours.map(([day, value]) => <div key={day}><dt>{day}</dt><dd>{value}</dd></div>)}</dl></article>}
            {website && <a className="public-contact__card" href={website} target="_blank" rel="noreferrer"><span className="public-contact__icon"><Globe2 size={20} /></span><h3>Our website</h3><p>{new URL(website).hostname}</p><ArrowUpRight className="public-contact__arrow" size={18} /></a>}
          </div>
        </div>
      </section>
    </>
  );
}
