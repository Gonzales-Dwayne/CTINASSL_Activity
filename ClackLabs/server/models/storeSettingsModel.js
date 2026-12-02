const { collection } = require('./collections');

const DEFAULT_STORE_SETTINGS = Object.freeze({
  _id: 'store',
  storeName: 'ClackLabs',
  currency: 'PHP',
  taxRate: 0.08,
  shippingMethods: {
    standard: { label: 'Standard delivery', priceCents: 51168, freeThresholdCents: 639600 },
    express: { label: 'Express delivery', priceCents: 115128, freeThresholdCents: null },
  },
  updatedAt: null,
});

async function getStoreSettings() {
  const stored = await collection('settings').findOne({ _id: 'store' });
  return {
    ...DEFAULT_STORE_SETTINGS,
    ...(stored || {}),
    shippingMethods: {
      standard: { ...DEFAULT_STORE_SETTINGS.shippingMethods.standard, ...(stored?.shippingMethods?.standard || {}) },
      express: { ...DEFAULT_STORE_SETTINGS.shippingMethods.express, ...(stored?.shippingMethods?.express || {}) },
    },
  };
}

async function saveStoreSettings(settings) {
  const { _id, ...fields } = settings;
  await collection('settings').updateOne(
    { _id: 'store' },
    { $set: { ...fields, updatedAt: new Date().toISOString() } },
    { upsert: true },
  );
  return getStoreSettings();
}

module.exports = { DEFAULT_STORE_SETTINGS, getStoreSettings, saveStoreSettings };
