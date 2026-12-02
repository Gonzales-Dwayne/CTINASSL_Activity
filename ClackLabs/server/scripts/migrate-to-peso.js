require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');
const { USD_TO_PHP_RATE, usdCentsToPesoCents } = require('../utils/currency');

const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/';
const dbName = process.env.MONGODB_DB || 'clacklabs';
const colorSuffixes = ['space gray', 'space grey', 'flamingo', 'marble', 'nebula', 'silver', 'white', 'black', 'petal', 'volt', 'olive', 'grey', 'gray', 'purple', 'yellow', 'green', 'blue', 'pink', 'red', 'cream', 'beige', 'navy'];
const researchedKeyboardDetails = {
  'ClackLabs Moru': {
    sourceUrl: 'https://www.lofree.co/products/lofree-1-moru-transparent-mechanical-keyboard',
    sourceUsdPrice: 239,
    description: 'A 68-key keyboard with reeded-glass textured DIY keycaps, warm yellow backlighting, and Kailh linear switches. It supports Bluetooth 5.1 and wired USB-C connections.',
    details: ['68-key (65%) layout', 'Kailh Jellyfish MX linear switches', 'Warm yellow backlight with 7 modes', 'Bluetooth 5.1 and USB-C wired', '2000mAh battery; up to 60 hours', 'Hot-swappable switches'],
    specs: { layout: '68-key (65%)', switch: 'Kailh Jellyfish MX linear, 50 gf ± 10 gf', travel: '3.6 ± 0.3 mm', connectivity: 'Bluetooth 5.1 and USB-C wired', battery: '2000mAh; up to 60 hours', hotSwap: 'Yes', dimensions: '320 × 117 × 40 mm', weight: '812 g', frame: 'PC', keycaps: 'PC' },
  },
  'ClackLabs Transparent': {
    sourceUrl: 'https://www.lofree.co/products/lofree-1-transparent-mechanical-keyboard',
    sourceUsdPrice: 219,
    description: 'A 68-key transparent keyboard with PC keycaps, a mirror-like base, white backlighting, and Kailh Jellyfish MX linear switches. It connects over Bluetooth 5.1 or wired USB-C.',
    details: ['68-key (65%) layout', 'Kailh Jellyfish MX linear switches', 'White backlight with 7 effects', 'Bluetooth 5.1 and USB-C wired', '2000mAh battery; up to 60 hours', 'Hot-swappable switches: no'],
    specs: { layout: '68-key (65%)', switch: 'Kailh Jellyfish MX linear, 50 gf ± 10 gf', travel: '3.6 ± 0.3 mm', connectivity: 'Bluetooth 5.1 and USB-C wired', battery: '2000mAh; up to 60 hours', hotSwap: 'No', dimensions: '306 × 144 × 30.6 mm', weight: '812 g', frame: 'PC', keycaps: 'PC' },
  },
};

function variantFields(product) {
  const name = String(product.name || '').trim();
  const color = colorSuffixes.find((candidate) => new RegExp(`\\s${candidate.replace(/ /g, '\\s')}$`, 'i').test(name));
  const baseName = color ? name.replace(new RegExp(`\\s${color.replace(/ /g, '\\s')}$`, 'i'), '').trim() : name;
  const variantGroupId = `${String(product.category || '').toLowerCase()}:${baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return { variantGroupId, variantColor: color ? color.replace(/\b\w/g, (letter) => letter.toUpperCase()) : null };
}

function migrateProduct(product) {
  if (product.currency === 'PHP') return product;
  const researched = researchedKeyboardDetails[product.name];
  const sourcePriceCents = researched
    ? researched.sourceUsdPrice * 100
    : Number.isInteger(product.priceCents)
    ? product.priceCents
    : Math.round((Number(product.price) || 0) * 100);
  const priceCents = usdCentsToPesoCents(sourcePriceCents);
  return {
    ...product,
    originalUsdPrice: sourcePriceCents / 100,
    ...(researched ? { replacedPlaceholderUsdPrice: product.price } : {}),
    originalUsdPriceCents: sourcePriceCents,
    ...(researched ? {
      description: researched.description,
      details: researched.details,
      specs: researched.specs,
      sourceUrl: researched.sourceUrl,
      detailsUpdatedAt: '2026-12-02T00:00:00.000Z',
    } : {}),
    price: priceCents / 100,
    priceCents,
    currency: 'PHP',
    currencyExchangeRate: USD_TO_PHP_RATE,
    imageAlt: product.imageAlt || product.name,
    gallery: Array.isArray(product.gallery) && product.gallery.length ? product.gallery : product.image ? [product.image] : [],
    sku: product.sku || String(product.id || product._id || '').toUpperCase(),
    ...variantFields(product),
  };
}

function migrateOrder(order) {
  if (order.currency === 'PHP') return order;
  const originalUsd = {
    totalCents: order.totalCents,
    subtotalCents: order.subtotalCents,
    shippingCents: order.shippingCents,
    taxCents: order.taxCents,
    items: (order.items || []).map(({ productId, unitPriceCents }) => ({ productId, unitPriceCents })),
  };
  return {
    ...order,
    originalUsd,
    totalCents: usdCentsToPesoCents(order.totalCents),
    subtotalCents: usdCentsToPesoCents(order.subtotalCents),
    shippingCents: usdCentsToPesoCents(order.shippingCents),
    taxCents: usdCentsToPesoCents(order.taxCents),
    items: (order.items || []).map((item) => ({
      ...item,
      unitPriceCents: usdCentsToPesoCents(item.unitPriceCents),
    })),
    currency: 'PHP',
    currencyExchangeRate: USD_TO_PHP_RATE,
  };
}

async function main() {
  const dataPath = path.join(__dirname, '..', 'data', 'products.json');
  const sourceProducts = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const migratedProducts = sourceProducts.map(migrateProduct);

  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db(dbName);
    let productsUpdated = 0;
    let ordersUpdated = 0;
    for (const product of await db.collection('products').find({ currency: { $ne: 'PHP' } }).toArray()) {
      const migrated = migrateProduct(product);
      await db.collection('products').replaceOne({ _id: product._id }, migrated);
      productsUpdated += 1;
    }
    for (const order of await db.collection('orders').find({ currency: { $ne: 'PHP' } }).toArray()) {
      const migrated = migrateOrder(order);
      await db.collection('orders').replaceOne({ _id: order._id }, migrated);
      ordersUpdated += 1;
    }
    fs.writeFileSync(dataPath, `${JSON.stringify(migratedProducts, null, 2)}\n`, 'utf8');
    console.log(`Peso conversion complete at ${USD_TO_PHP_RATE} PHP per USD. Updated ${productsUpdated} products and ${ordersUpdated} orders.`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
