require('dotenv').config();

const crypto = require('crypto');
const { isDeepStrictEqual } = require('util');
const { MongoClient, ObjectId } = require('mongodb');

const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/';
const dbName = process.env.MONGODB_DB || 'clacklabs';

function canonicalId(value) {
  const id = String(value || '').trim();
  return /^lofree-/i.test(id) ? `ClackLabs-${id.replace(/^lofree-/i, '')}` : id;
}

function hashedProductId(id) {
  return crypto.createHash('md5').update(String(id)).digest('hex').slice(0, 24);
}

async function main() {
  const client = new MongoClient(uri);
  await client.connect();

  try {
    const db = client.db(dbName);
    const products = db.collection('products');
    const oldProducts = await products.find({}).toArray();
    const idMap = new Map();
    const productChanges = [];

    for (const product of oldProducts) {
      const oldId = String(product._id);
      const nextId = canonicalId(oldId);
      idMap.set(oldId, nextId);
      idMap.set(canonicalId(product.id), canonicalId(product.id));
      idMap.set(canonicalId(product.slug), canonicalId(product.slug));
      if (/^ClackLabs-/i.test(nextId)) {
        idMap.set(`lofree-${nextId.replace(/^ClackLabs-/i, '')}`, nextId);
      }

      const next = { ...product, _id: nextId };
      if (typeof next.id === 'string') next.id = canonicalId(next.id);
      if (typeof next.slug === 'string') next.slug = canonicalId(next.slug);
      if (!isDeepStrictEqual(product, next)) productChanges.push({ oldId, next });
    }

    const targetIds = new Set();
    const targetSlugs = new Set();
    for (const product of oldProducts) {
      const target = canonicalId(product._id);
      if (targetIds.has(target)) throw new Error(`Product ID collision at ${target}.`);
      targetIds.add(target);
      const slug = canonicalId(product.slug);
      if (targetSlugs.has(slug)) throw new Error(`Product slug collision at ${slug}.`);
      targetSlugs.add(slug);
    }
    for (const { oldId, next } of productChanges) {
      if (next._id !== oldId && await products.findOne({ _id: next._id })) {
        throw new Error(`Target product ID already exists: ${next._id}.`);
      }
    }

    // Insert replacements first so an interruption cannot leave products missing.
    for (const { next } of productChanges) await products.insertOne(next);

    const hashMap = new Map();
    for (const [oldId, nextId] of idMap) {
      hashMap.set(hashedProductId(oldId), nextId);
    }

    function rewrite(value, fieldName = '') {
      if (fieldName === 'productId' && value instanceof ObjectId) {
        return hashMap.get(value.toHexString()) || `legacy-product:${value.toHexString()}`;
      }
      if (typeof value === 'string') return idMap.get(value) || canonicalId(value);
      if (Array.isArray(value)) return value.map((item) => rewrite(item));
      if (value && Object.getPrototypeOf(value) === Object.prototype) {
        return Object.fromEntries(
          Object.entries(value).map(([key, item]) => [key, rewrite(item, key)]),
        );
      }
      return value;
    }

    let changedReferences = 0;
    for (const collectionName of [
      'carts', 'user_cart', 'wishlists', 'users', 'orders', 'order_details', 'notifications',
    ]) {
      const collection = db.collection(collectionName);
      for await (const document of collection.find({})) {
        const updated = rewrite(document);
        if (!isDeepStrictEqual(document, updated)) {
          await collection.replaceOne({ _id: document._id }, updated);
          changedReferences += 1;
        }
      }
    }

    if (productChanges.length) {
      await products.deleteMany({ _id: { $in: productChanges.map(({ oldId }) => oldId) } });
    }

    const remainingLegacyIds = await products.countDocuments({ _id: /^lofree-/i });
    if (remainingLegacyIds) throw new Error(`${remainingLegacyIds} legacy product IDs remain.`);

    console.log(`Canonical product IDs: ${await products.countDocuments({ _id: /^ClackLabs-/ })}`);
    console.log(`Products migrated: ${productChanges.length}`);
    console.log(`Documents with updated product references: ${changedReferences}`);
    console.log('Unknown old order references are retained as legacy-product:<id>.');
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error('Product ID migration failed:', error.message);
  process.exit(1);
});
