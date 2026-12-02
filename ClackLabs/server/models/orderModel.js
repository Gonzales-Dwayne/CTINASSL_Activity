const { ObjectId } = require('mongodb');
const { orders } = require('./collections');
const { orderSchema } = require('./schemas');
const { readAccountCart, buildCartResponse, normalizeCartItems } = require('./cartModel');
const { USD_TO_PHP_RATE } = require('../utils/currency');

const SHIPPING_METHODS = {
  standard: { label: 'Standard delivery', priceCents: Math.round(800 * USD_TO_PHP_RATE), freeThresholdCents: Math.round(10000 * USD_TO_PHP_RATE) },
  express: { label: 'Express delivery', priceCents: Math.round(1800 * USD_TO_PHP_RATE), freeThresholdCents: null },
};
const TAX_RATE = 0.08;

const ORDER_STATUSES = [
  'pending',
  'paid',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
];

function productIdString(id) {
  return String(id || '').trim();
}

function checkoutTotals(subtotalCents, shippingMethod, settings = null) {
  const methods = settings?.shippingMethods || SHIPPING_METHODS;
  const method = methods[shippingMethod];
  const shippingCents =
    method.freeThresholdCents !== null && subtotalCents >= method.freeThresholdCents
      ? 0
      : method.priceCents;
  const taxRate = Number.isFinite(settings?.taxRate) ? settings.taxRate : TAX_RATE;
  const taxCents = Math.round(subtotalCents * taxRate);
  return {
    subtotalCents,
    shippingCents,
    taxCents,
    totalCents: subtotalCents + shippingCents + taxCents,
    shippingMethod,
    shippingLabel: method.label,
    taxRate,
  };
}

async function loadCheckoutDraft(userId, shippingMethod = 'standard', itemsOverride = null, settings = null) {
  const raw =
    Array.isArray(itemsOverride) && itemsOverride.length > 0
      ? itemsOverride
      : await readAccountCart(userId);
  const normalized = await normalizeCartItems(raw);
  if (normalized.items.length === 0) {
    throw new Error('Your cart is empty.');
  }
  if (normalized.warnings.length > 0) {
    return { items: [], warnings: normalized.warnings, totals: null };
  }

  const cart = await buildCartResponse(normalized.items);
  return {
    items: cart.items,
    warnings: [],
    totals: checkoutTotals(cart.subtotalCents, shippingMethod, settings),
  };
}

function validateCheckoutContact(body) {
  const contactEmail = String(body?.contactEmail || '').trim().toLowerCase();
  const shippingAddress = body?.shippingAddress || {};
  const fullName = String(shippingAddress.name || '').trim();
  const line1 = String(shippingAddress.line1 || '').trim();
  const city = String(shippingAddress.city || '').trim();
  const postalCode = String(shippingAddress.postalCode || '').trim();
  const country = String(shippingAddress.country || '').trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    throw new Error('Enter a valid contact email.');
  }
  if (!fullName || !line1 || !city || !postalCode || !country) {
    throw new Error('Complete the required shipping address fields.');
  }

  return {
    contactEmail,
    shippingAddress: {
      name: fullName,
      line1,
      line2: String(shippingAddress.line2 || '').trim(),
      city,
      state: String(shippingAddress.state || '').trim(),
      postalCode,
      country,
      phone: String(shippingAddress.phone || '').trim(),
    },
  };
}

async function nextOrderNumber() {
  const list = await orders()
    .find({ orderNumber: /^CL-\d+$/ }, { projection: { orderNumber: 1 } })
    .toArray();
  const max = list.reduce((highest, order) => {
    const value = Number.parseInt(String(order.orderNumber).replace('CL-', ''), 10);
    return Number.isFinite(value) ? Math.max(highest, value) : highest;
  }, 1000);
  return `CL-${max + 1}`;
}

function orderLookup(value) {
  const candidates = [{ orderNumber: value }, { _id: value }];
  if (ObjectId.isValid(value)) {
    candidates.push({ _id: new ObjectId(value) });
  }
  return { $or: candidates };
}

module.exports = {
  orderSchema,
  SHIPPING_METHODS,
  TAX_RATE,
  ORDER_STATUSES,
  checkoutTotals,
  loadCheckoutDraft,
  validateCheckoutContact,
  nextOrderNumber,
  productIdString,
  orderLookup,
};
