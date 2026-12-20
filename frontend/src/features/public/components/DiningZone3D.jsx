import { Check, Compass, Users } from 'lucide-react';
import './dining-zone-3d.css';

const DINING_ZONES = [
  {
    id: 'Main Dining Hall',
    vibe: 'Warm candlelit indoor dining',
    capacity: '2–6 guests',
    svg: (
      <svg viewBox="0 0 120 64" fill="none" aria-hidden="true">
        <rect x="12" y="10" width="26" height="18" rx="4" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.14" />
        <rect x="48" y="10" width="26" height="18" rx="4" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.14" />
        <rect x="84" y="10" width="24" height="18" rx="4" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.14" />
        <rect x="24" y="36" width="72" height="18" rx="5" stroke="#d9a441" strokeWidth="1.8" fill="#d9a441" fillOpacity="0.22" />
      </svg>
    ),
  },
  {
    id: 'Garden Terrace',
    vibe: 'Open-air tropical courtyard',
    capacity: '2–6 guests',
    svg: (
      <svg viewBox="0 0 120 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="15" stroke="#d9a441" strokeWidth="1.8" fill="#d9a441" fillOpacity="0.2" />
        <circle cx="88" cy="32" r="15" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.14" />
        <circle cx="60" cy="14" r="5" fill="#10b981" fillOpacity="0.45" />
        <circle cx="60" cy="50" r="5" fill="#10b981" fillOpacity="0.45" />
      </svg>
    ),
  },
  {
    id: 'VIP Lounge',
    vibe: 'Private family & group suite',
    capacity: '6–10 guests',
    svg: (
      <svg viewBox="0 0 120 64" fill="none" aria-hidden="true">
        <rect x="10" y="8" width="100" height="48" rx="10" stroke="#d9a441" strokeWidth="1.4" strokeDasharray="4 3" />
        <rect x="26" y="20" width="68" height="24" rx="8" stroke="#d9a441" strokeWidth="2" fill="#d9a441" fillOpacity="0.24" />
      </svg>
    ),
  },
];

export function DiningZone3D({ selectedZone, onSelectZone }) {
  return (
    <div className="public-zones" aria-label="Preferred dining zone selector">
      <div className="public-zones__header">
        <span className="public-zones__label">
          <Compass size={14} aria-hidden="true" /> Preview &amp; Pick Your Vibe
        </span>
        <span className="public-zones__hint">Optional seating preference</span>
      </div>

      <div className="public-zones__grid">
        {DINING_ZONES.map((zone) => {
          const active = selectedZone === zone.id;
          return (
            <button
              key={zone.id}
              type="button"
              onClick={() => onSelectZone(active ? '' : zone.id)}
              aria-pressed={active}
              className={`public-zone-card${active ? ' is-selected' : ''}`}
            >
              {active && (
                <span className="public-zone-card__check" aria-hidden="true">
                  <Check size={12} strokeWidth={2.8} />
                </span>
              )}
              <div className="public-zone-card__plan">{zone.svg}</div>
              <span className="public-zone-card__title">{zone.id}</span>
              <span className="public-zone-card__vibe">{zone.vibe}</span>
              <span className="public-zone-card__cap">
                <Users size={11} aria-hidden="true" /> {zone.capacity}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
