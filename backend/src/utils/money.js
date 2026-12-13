/**
 * Decimal-safe monetary arithmetic engine using exact integer cents (1 LKR = 100 cents).
 * Avoids IEEE-754 floating-point drift (e.g. 0.1 + 0.2 !== 0.3).
 */

function toCents(value) {
  if (value === null || value === undefined || value === '') return 0;
  const raw = String(value).trim();
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const cleaned = unsigned.replace(/,/g, '');

  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    throw new Error(`Invalid monetary value: ${value}`);
  }

  const [wholePart, fracPart = ''] = cleaned.split('.');
  const paddedFrac = (fracPart + '000').slice(0, 3);
  const firstTwo = Number(paddedFrac.slice(0, 2));
  const roundUp = Number(paddedFrac[2]) >= 5 ? 1 : 0;
  const cents = Number(wholePart) * 100 + firstTwo + roundUp;

  return negative ? -cents : cents;
}

function centsToDecimalString(cents) {
  const safe = Math.trunc(Number(cents || 0));
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${whole}.${frac}`;
}

function centsToNumber(cents) {
  return Number(centsToDecimalString(cents));
}

/**
 * Exact percentage calculation in integer cents.
 * ratePercent e.g. 18 or 12.5 is converted to basis-points (rate * 100).
 */
function mulPercentCents(baseCents, ratePercent) {
  const rateBasis = toCents(ratePercent); // e.g., 18.00% -> 1800
  // baseCents * rateBasis / 10000 with half-up rounding
  const numerator = BigInt(Math.trunc(baseCents)) * BigInt(rateBasis);
  const absNum = numerator < 0n ? -numerator : numerator;
  const rounded = (absNum + 5000n) / 10000n;
  const result = numerator < 0n ? -rounded : rounded;
  return Number(result);
}

function calculateBillCents({
  subtotalCents,
  discountCents = 0,
  taxRate = 18,
  serviceChargeRate = 10,
  orderType = 'DINE_IN',
}) {
  const safeSubtotal = Math.max(0, Math.trunc(subtotalCents));
  const safeDiscount = Math.min(safeSubtotal, Math.max(0, Math.trunc(discountCents)));
  const taxableBase = safeSubtotal - safeDiscount;
  const serviceChargeCents =
    orderType === 'DINE_IN' ? mulPercentCents(taxableBase, serviceChargeRate) : 0;
  const taxCents = mulPercentCents(taxableBase + serviceChargeCents, taxRate);
  const totalCents = taxableBase + serviceChargeCents + taxCents;

  return {
    subtotalCents: safeSubtotal,
    discountCents: safeDiscount,
    serviceChargeCents,
    taxCents,
    totalCents,
  };
}

function computePaymentCoverage({ totalCents, completedPaymentsCents, completedRefundsCents = 0 }) {
  const netPaidCents = Math.max(0, Math.trunc(completedPaymentsCents) - Math.trunc(completedRefundsCents));
  const balanceDueCents = Math.max(0, Math.trunc(totalCents) - netPaidCents);

  let paymentStatus = 'UNPAID';
  if (completedRefundsCents > 0 && netPaidCents === 0) {
    paymentStatus = 'REFUNDED';
  } else if (totalCents > 0 && netPaidCents >= totalCents) {
    paymentStatus = 'PAID';
  } else if (netPaidCents > 0) {
    paymentStatus = 'PARTIAL';
  }

  return {
    totalCents: Math.trunc(totalCents),
    netPaidCents,
    balanceDueCents,
    paymentStatus,
  };
}

module.exports = {
  toCents,
  centsToDecimalString,
  centsToNumber,
  mulPercentCents,
  calculateBillCents,
  computePaymentCoverage,
};
