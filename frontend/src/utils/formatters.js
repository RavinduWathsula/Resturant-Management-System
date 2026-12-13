const RESTAURANT_TIMEZONE = 'Asia/Colombo';

export function formatCurrency(amount, symbol = 'Rs.', decimals = 2) {
  const num = Number(amount || 0);
  return `${symbol} ${num.toLocaleString('en-LK', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-LK', {
    timeZone: RESTAURANT_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(new Date(value));
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-LK', {
    timeZone: RESTAURANT_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(value));
}

export function formatPercent(value) {
  return `${Number(value || 0).toFixed(2)}%`;
}
