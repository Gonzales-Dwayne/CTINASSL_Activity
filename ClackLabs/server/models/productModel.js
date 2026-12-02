const { products, categories } = require('./collections');
const { productSchema } = require('./schemas');
const { normalizeImage } = require('../utils/helpers');

const COLOR_SUFFIXES = ['space gray', 'space grey', 'flamingo', 'marble', 'nebula', 'silver', 'white', 'black', 'petal', 'volt', 'olive', 'grey', 'gray', 'purple', 'yellow', 'green', 'blue', 'pink', 'red', 'cream', 'beige', 'navy'];

function variantFields(name, category) {
  const color = COLOR_SUFFIXES.find((candidate) => new RegExp(`\\s${candidate.replace(/ /g, '\\s')}$`, 'i').test(name));
  const baseName = color ? name.replace(new RegExp(`\\s${color.replace(/ /g, '\\s')}$`, 'i'), '').trim() : name;
  return {
    variantGroupId: `${String(category || '').toLowerCase()}:${baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    variantColor: color ? color.replace(/\b\w/g, (letter) => letter.toUpperCase()) : null,
  };
}

async function findCartProduct(id) {
  const productId = String(id || '').trim();
  if (!productId) return null;

  const ids = new Set([productId]);
  const clackLabsPrefix = /^clacklabs-/i;
  const lofreePrefix = /^lofree-/i;
  if (clackLabsPrefix.test(productId)) {
    ids.add(`lofree-${productId.replace(clackLabsPrefix, '')}`);
  } else if (lofreePrefix.test(productId)) {
    ids.add(`ClackLabs-${productId.replace(lofreePrefix, '')}`);
  }

  return products().findOne({
    archived: { $ne: true },
    $or: [...ids].flatMap((candidate) => [
      { _id: candidate },
      { id: candidate },
      { slug: candidate },
    ]),
  });
}

async function parseProductInput(body, existing = null) {
  const name = String(body.name ?? existing?.name ?? '').trim();
  const category = String(body.category ?? existing?.category ?? '').trim();
  const price = Number(body.price ?? existing?.price ?? 0);
  const priceCents = Math.round(price * 100);
  const stock = Number(body.stock ?? existing?.stock ?? 0);
  const description = String(
    body.description ??
      existing?.description ??
      `A ${category || 'ClackLabs'} product from the ClackLabs collection.`,
  ).trim();
  const image = normalizeImage(body.image ?? existing?.image ?? '');
  const imageAlt = String(body.imageAlt ?? existing?.imageAlt ?? name).trim();
  const gallery = Array.isArray(body.gallery)
    ? [...new Set([image, ...body.gallery.map((item) => normalizeImage(item)).filter(Boolean)])]
    : Array.isArray(existing?.gallery) && existing.gallery.length
      ? existing.gallery
      : image ? [image] : [];
  const featured = Boolean(body.featured ?? existing?.featured ?? false);
  const sku = String(body.sku ?? existing?.sku ?? '').trim();
  const barcode = String(body.barcode ?? existing?.barcode ?? '').trim();
  const restockNote = String(body.restockNote ?? existing?.restockNote ?? '').trim();
  const lowStockThreshold = Number(
    body.lowStockThreshold ?? existing?.lowStockThreshold ?? 5,
  );
  const details = Array.isArray(body.details)
    ? body.details.map((item) => String(item).trim()).filter(Boolean)
    : Array.isArray(existing?.details)
      ? existing.details
      : [];
  const specs =
    body.specs && typeof body.specs === 'object' && !Array.isArray(body.specs)
      ? Object.fromEntries(
          Object.entries(body.specs)
            .map(([key, value]) => [String(key).trim(), String(value).trim()])
            .filter(([key, value]) => key && value),
        )
      : existing?.specs && typeof existing.specs === 'object'
        ? existing.specs
        : {};

  if (name.length < 2 || name.length > 120) {
    throw new Error('Product name must be between 2 and 120 characters.');
  }
  if (!(await categories().findOne({ name: category }))) {
    throw new Error('Choose a valid product category.');
  }
  if (!Number.isFinite(price) || !Number.isInteger(priceCents) || priceCents < 1 || priceCents > 100000000) {
    throw new Error('Price must be a peso amount with up to two decimal places.');
  }
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
    throw new Error('Stock must be a whole number between 0 and 100000.');
  }
  if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0 || lowStockThreshold > 1000) {
    throw new Error('Low-stock threshold must be between 0 and 1000.');
  }
  if (description.length < 10 || description.length > 2000) {
    throw new Error('Description must be between 10 and 2000 characters.');
  }
  if (sku.length > 80 || barcode.length > 80 || restockNote.length > 500 || imageAlt.length > 240 || gallery.length > 12) {
    throw new Error('SKU/barcode must be 80 characters or fewer and restock note 500 or fewer.');
  }

  return {
    name,
    category,
    price,
    priceCents,
    currency: 'PHP',
    stock,
    description,
    image,
    imageAlt,
    gallery,
    ...variantFields(name, category),
    imageFile: image.split('/').pop(),
    featured,
    sku,
    barcode,
    lowStockThreshold,
    restockNote,
    details,
    specs,
  };
}

module.exports = {
  productSchema,
  findCartProduct,
  parseProductInput,
};
