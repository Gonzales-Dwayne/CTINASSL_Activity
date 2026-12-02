require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');
const { USD_TO_PHP_RATE, usdCentsToPesoCents } = require('../utils/currency');

const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/';
const dbName = process.env.MONGODB_DB || 'clacklabs';
const sourceUrl = 'https://www.lofree.co/products/flow-lite84-mechanical-keyboard';
const details = [
  '84-key (75%) low-profile layout',
  'ABS keyboard body with gasket mount',
  'Specter 40 gf linear full-POM switches',
  'PBT + PC double-shot shine-through keycaps',
  'Tri-mode 2.4 GHz, Bluetooth 5.4, and USB-C connectivity',
  'Built-in volume roller and flip-out stand with 3°/6° angles',
  '2,000mAh battery; up to 80 hours with lights off',
  'Hot-swappable switches and white backlight',
];
const specs = {
  Layout: '84 keys (75%)',
  Case: 'ABS',
  Mount: 'Gasket mount',
  Switches: 'Lofree × Kailh Specter full-POM linear, 40 gf',
  Keycaps: 'PBT + PC double-shot shine-through',
  Connectivity: '2.4 GHz / Bluetooth 5.4 / USB-C wired',
  Controls: 'Volume roller; flip-out stand with 3° and 6° positions',
  HotSwap: 'Yes',
  Backlight: 'White',
  Battery: '2,000mAh; up to 80 hours with lights off',
  Dimensions: '316.8 × 138 × 23.5 mm',
  Weight: '550 g',
  CompatibleSystems: 'Windows, Android, macOS, iPadOS, iOS',
};

function nextProduct(product) {
  const color = product.name.endsWith('Flamingo') ? 'Flamingo' : 'Marble';
  const oldPrice = product.originalUsdPrice;
  const newPriceCents = usdCentsToPesoCents(9900);
  return {
    ...product,
    name: `ClackLabs Flow Lite 84 ${color}`,
    price: newPriceCents / 100,
    priceCents: newPriceCents,
    currency: 'PHP',
    currencyExchangeRate: USD_TO_PHP_RATE,
    sku: `CLACKLABS-FLOW-LITE-84-${color.toUpperCase()}`,
    replacedPlaceholderUsdPrice: product.replacedPlaceholderUsdPrice ?? oldPrice,
    replacedPlaceholderUsdPriceCents: product.replacedPlaceholderUsdPriceCents ?? product.originalUsdPriceCents,
    originalUsdPrice: 99,
    originalUsdPriceCents: 9900,
    description: `The ${color.toLowerCase()} colorway of the ClackLabs Flow Lite 84: an 84-key low-profile keyboard with an ABS gasket-mounted body, Specter linear switches, shine-through keycaps, tri-mode wireless, and a flip-out stand.`,
    details,
    specs,
    sourceUrl,
    detailsUpdatedAt: '2026-12-02T00:00:00.000Z',
    imageAlt: `ClackLabs Flow Lite 84 ${color} 84-key keyboard`,
    variantGroupId: 'keyboards:clacklabs-flow-lite-84',
    variantColor: color,
  };
}

async function main() {
  const dataPath = path.join(__dirname, '..', 'data', 'products.json');
  const productsFile = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const ids = ['ClackLabs-flow-84-flamingo', 'ClackLabs-flow-84-marble'];
  const client = new MongoClient(uri);
  await client.connect();

  try {
    const products = client.db(dbName).collection('products');
    const records = await products.find({ _id: { $in: ids } }).toArray();
    if (records.length !== ids.length) {
      throw new Error(`Expected both Flow Lite 84 color records; found ${records.length}.`);
    }

    for (const record of records) {
      await products.replaceOne({ _id: record._id }, nextProduct(record));
    }

    const migratedFile = productsFile.map((product) =>
      ids.includes(product._id || product.id) ? nextProduct(product) : product,
    );
    fs.writeFileSync(dataPath, `${JSON.stringify(migratedFile, null, 2)}\n`, 'utf8');
    console.log('Moved Flamingo and Marble into the Flow Lite 84 family and refreshed their sourced details.');
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
