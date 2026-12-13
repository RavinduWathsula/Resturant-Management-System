const RESTAURANT_TIMEZONE = 'Asia/Colombo';

function formatColomboDateTime(dateInput) {
  if (!dateInput) return null;
  return new Intl.DateTimeFormat('en-LK', {
    timeZone: RESTAURANT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(new Date(dateInput));
}

function formatColomboDate(dateInput) {
  if (!dateInput) return null;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: RESTAURANT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(dateInput));
}

module.exports = {
  RESTAURANT_TIMEZONE,
  formatColomboDateTime,
  formatColomboDate,
};
