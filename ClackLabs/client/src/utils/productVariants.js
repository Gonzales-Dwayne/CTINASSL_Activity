const COLOR_SUFFIXES = [
  'space gray',
  'space grey',
  'flamingo',
  'marble',
  'nebula',
  'silver',
  'white',
  'black',
  'petal',
  'volt',
  'olive',
  'grey',
  'gray',
  'purple',
  'yellow',
  'green',
  'blue',
  'pink',
  'red',
  'cream',
  'beige',
  'navy',
];

export function getProductVariantInfo(product) {
  const name = String(product?.name || '').trim();
  const suffix = COLOR_SUFFIXES.find((color) =>
    new RegExp(`\\s${color.replace(/ /g, '\\s')}$`, 'i').test(name),
  );

  if (!suffix) return { groupKey: `${product?.category || ''}:${name.toLowerCase()}`, baseName: name, color: '' };

  const baseName = name.replace(new RegExp(`\\s${suffix.replace(/ /g, '\\s')}$`, 'i'), '').trim();
  return {
    groupKey: `${product?.category || ''}:${baseName.toLowerCase()}`,
    baseName,
    color: suffix.replace(/\b\w/g, (letter) => letter.toUpperCase()),
  };
}

export function getProductVariants(product, products) {
  const info = getProductVariantInfo(product);
  return products
    .filter((candidate) => getProductVariantInfo(candidate).groupKey === info.groupKey)
    .sort((left, right) => getProductVariantInfo(left).color.localeCompare(getProductVariantInfo(right).color));
}

export function getProductFamilies(products) {
  const families = new Map();
  products.forEach((product) => {
    const info = getProductVariantInfo(product);
    const family = families.get(info.groupKey) || { ...product, name: info.baseName, variants: [] };
    family.variants.push({ ...product, variantColor: info.color });
    families.set(info.groupKey, family);
  });

  return [...families.values()].map((family) => {
    const variants = family.variants.sort((left, right) => left.variantColor.localeCompare(right.variantColor));
    const lead = variants[0];
    return {
      ...family,
      ...lead,
      name: variants.length > 1 ? family.name : lead.name,
      variants,
      stock: variants.some((variant) => Number.isInteger(variant.stock))
        ? Math.max(...variants.map((variant) => Number.isInteger(variant.stock) ? variant.stock : 0))
        : null,
      price: Math.min(...variants.map((variant) => Number(variant.price) || 0)),
      priceCents: Math.min(...variants.map((variant) => Number(variant.priceCents) || 0)),
    };
  });
}
