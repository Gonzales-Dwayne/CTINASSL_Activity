// Catalog values were originally entered in USD. This fixed mid-market rate
// was captured from Wise on 2026-12-02 and recorded with migrated records.
const USD_TO_PHP_RATE = 63.96;

function usdCentsToPesoCents(value) {
  return Math.round((Number(value) || 0) * USD_TO_PHP_RATE);
}

module.exports = { USD_TO_PHP_RATE, usdCentsToPesoCents };
