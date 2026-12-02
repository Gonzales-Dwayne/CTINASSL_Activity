const pesoFormatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const USD_TO_PHP_RATE = 63.96;

export function convertUsdCentsToPesoCents(cents) {
  return Math.round((Number(cents) || 0) * USD_TO_PHP_RATE);
}

export function formatPesoCents(cents) {
  return pesoFormatter.format((Number(cents) || 0) / 100);
}

export function formatPesos(amount) {
  return pesoFormatter.format(Number(amount) || 0);
}
