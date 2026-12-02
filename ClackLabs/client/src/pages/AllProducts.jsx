import { useEffect, useMemo, useRef, useState } from 'react';
import { useProducts } from '../context/ProductsContext';
import FilterSelect from '../components/FilterSelect';
import { CATEGORIES } from '../data/products';
import { getProductFamilies } from '../utils/productVariants';
import { formatPesoCents } from '../utils/money';
import styles from './AllProducts.module.css';

const AllProducts = ({
  category = 'All Products',
  onCategoryChange,
}) => {
  const { products } = useProducts();
  const [sort, setSort] = useState('Featured');
  const [availability, setAvailability] = useState('All availability');
  const [priceBand, setPriceBand] = useState('All prices');
  const [hoveredCategory, setHoveredCategory] = useState(null);
  const [indicator, setIndicator] = useState({
    left: 0,
    top: 0,
    width: 0,
    ready: false,
  });
  const filtersRef = useRef(null);
  const filterRefs = useRef([]);

  useEffect(() => {
    const container = filtersRef.current;
    if (!container) return undefined;

    const update = () => {
      const target = filterRefs.current[CATEGORIES.indexOf(hoveredCategory || category)];
      if (!target) return;

      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      setIndicator({
        left: targetRect.left - containerRect.left,
        top: targetRect.bottom - containerRect.top,
        width: targetRect.width,
        ready: true,
      });
    };

    let active = true;
    const frame = window.requestAnimationFrame(update);
    const observer = new ResizeObserver(update);
    observer.observe(container);
    filterRefs.current.forEach((node) => {
      if (node) observer.observe(node);
    });

    document.fonts?.ready.then(() => {
      if (active) update();
    });

    window.addEventListener('resize', update);
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [category, hoveredCategory, products.length]);

  const visibleProducts = useMemo(() => {
    const families = getProductFamilies(products);
    const filtered =
      category === 'All Products'
        ? families
        : families.filter((product) => product.category === category);

    const available = filtered.filter((product) => {
      const inStock = product.variants.some((variant) => !Number.isInteger(variant.stock) || variant.stock > 0);
      if (availability === 'In stock' && !inStock) return false;
      if (availability === 'Out of stock' && inStock) return false;
      if (priceBand === 'Under ₱6,500' && product.price >= 6500) return false;
      if (priceBand === '₱6,500–₱13,000' && (product.price < 6500 || product.price > 13000)) return false;
      if (priceBand === 'Over ₱13,000' && product.price <= 13000) return false;
      return true;
    });

    if (sort === 'Price: low to high') {
      return available.sort((a, b) => a.price - b.price);
    }
    if (sort === 'Price: high to low') {
      return available.sort((a, b) => b.price - a.price);
    }
    if (sort === 'Name A–Z') {
      return available.sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sort === 'Newest') {
      return available.sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
      );
    }
    return available;
  }, [category, sort, availability, priceBand, products]);

  return (
    <main className={styles.page}>
      <section className={styles.intro} aria-labelledby="all-products-title">
        <p className={styles.eyebrow}>The ClackLabs catalogue</p>
        <h1 id="all-products-title">
          {category === 'All Products' ? 'All Products' : category}
        </h1>
        <p className={styles.description}>
          Thoughtfully designed keyboards, keycaps, and switches for a better daily setup.
        </p>
      </section>

      <section className={styles.catalogue} aria-label="Product catalogue">
        <div className={styles.toolbar}>
          <div
            className={styles.filters}
            role="group"
            aria-label="Filter products"
            ref={filtersRef}
            onMouseLeave={() => setHoveredCategory(null)}
          >
            <span
              key={hoveredCategory || category}
              className={styles.filterIndicator}
              aria-hidden="true"
              style={{
                left: indicator.left,
                top: indicator.top,
                width: indicator.width,
                opacity: indicator.ready ? 1 : 0,
              }}
            />
            {CATEGORIES.map((item, index) => (
              <button
                className={item === category ? styles.filterActive : styles.filter}
                key={item}
                type="button"
                ref={(node) => {
                  filterRefs.current[index] = node;
                }}
                onMouseEnter={() => setHoveredCategory(item)}
                onFocus={() => setHoveredCategory(item)}
                onBlur={() => setHoveredCategory(null)}
                onClick={() => onCategoryChange?.(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <FilterSelect
            label="Availability"
            value={availability}
            options={['All availability', 'In stock', 'Out of stock']}
            onChange={setAvailability}
          />
          <FilterSelect
            label="Price"
            value={priceBand}
            options={['All prices', 'Under ₱6,500', '₱6,500–₱13,000', 'Over ₱13,000']}
            onChange={setPriceBand}
          />
          <FilterSelect
            label="Sort by"
            value={sort}
            options={['Featured', 'Newest', 'Name A–Z', 'Price: low to high', 'Price: high to low']}
            onChange={setSort}
          />
        </div>

        <p className={styles.resultCount}>{visibleProducts.length} products</p>

        {visibleProducts.length === 0 ? (
          <p className={styles.emptyState}>No products in this category yet.</p>
        ) : (
          <div className={styles.grid}>
            {visibleProducts.map((product) => (
              <article className={styles.card} key={product.id}>
                <a
                  className={styles.imageWrap}
                  href={`#/product/${product.id}`}
                  aria-label={`View ${product.name}`}
                >
                    <img src={product.image} alt={product.imageAlt || product.name} loading="lazy" decoding="async" sizes="(max-width: 700px) 90vw, 30vw" />
                </a>
                <div className={styles.cardInfo}>
                  <div>
                    <p className={styles.category}>{product.category}</p>
                    <h2>
                      <a
                        className={styles.productLink}
                        href={`#/product/${product.id}`}
                      >
                        {product.name}
                      </a>
                    </h2>
                  </div>
                  <div className={styles.cardMeta}>
                    <p className={styles.price}>{formatPesoCents(product.priceCents)}</p>
                    <p className={styles.stockSummary}>
                      {product.variants.length > 1
                        ? `${product.variants.length} colors · ${product.variants.some((variant) => !Number.isInteger(variant.stock)) ? 'availability varies' : `${product.variants.reduce((sum, variant) => sum + (Number(variant.stock) || 0), 0)} in stock`}`
                        : Number.isInteger(product.stock) ? product.stock > 0 ? `${product.stock} in stock` : 'Out of stock' : 'Availability varies'}
                    </p>
                  </div>
                </div>
                <a
                  className={styles.shopButton}
                  href={`#/product/${product.id}`}
                >
                  View product
                </a>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};

export default AllProducts;
