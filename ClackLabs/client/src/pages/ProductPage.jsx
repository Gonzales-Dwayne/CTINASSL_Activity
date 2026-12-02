import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { API_BASE_URL } from '../config';
import { useCart } from '../context/CartContext';
import { useProducts } from '../context/ProductsContext';
import { useProfile } from '../context/ProfileContext';
import { formatPesoCents } from '../utils/money';
import { getProductVariantInfo, getProductVariants } from '../utils/productVariants';
import styles from './ProductPage.module.css';

const CATEGORY_COPY = {
  Keyboards:
    'A considered mechanical keyboard built for daily typing, with a refined chassis and a smooth, responsive feel.',
  Keycaps:
    'A carefully finished keycap set designed to bring a distinct look and tactile character to your keyboard.',
  Switches:
    'A precision-made switch set tuned for consistent actuation, clean acoustics, and a satisfying typing feel.',
};

const CATEGORY_SPECS = {
  Keyboards: [
    ['Layout', 'Compact / low-profile'],
    ['Connectivity', 'Tri-mode wireless + USB-C'],
    ['Compatibility', 'macOS, Windows, iOS, Android'],
  ],
  Keycaps: [
    ['Profile', 'Low-profile'],
    ['Material', 'Durable PBT'],
    ['Compatibility', 'ClackLabs Flow series'],
  ],
  Switches: [
    ['Type', 'Linear'],
    ['Actuation', 'Factory tuned'],
    ['Compatibility', 'Hot-swap compatible'],
  ],
};

function ProductPage({ product, onNavigate, onOpenCart }) {
  const { products } = useProducts();
  const { addItem } = useCart();
  const { profile, token } = useProfile();
  const [added, setAdded] = useState(false);
  const [cartMessage, setCartMessage] = useState('');
  const [saved, setSaved] = useState(false);
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [wishlistError, setWishlistError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState(product?.id || '');

  const variants = product ? getProductVariants(product, products) : [];
  const activeProduct = variants.find((variant) => variant.id === selectedVariantId) || product;

  useEffect(() => {
    if (!activeProduct || !token) return undefined;

    let active = true;
    fetch(`${API_BASE_URL}/api/account/wishlist`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (active && payload) {
          setSaved(payload.productIds?.includes(activeProduct.id) || false);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [activeProduct, token]);

  useEffect(() => {
    if (activeProduct) document.title = `${activeProduct.name} — ClackLabs`;
  }, [activeProduct]);

  if (!product) {
    return (
      <main className={styles.page}>
        <div className={styles.missing}>
          <p className={styles.eyebrow}>Product not found</p>
          <h1>That keyboard wandered off.</h1>
          <button
            className={styles.primaryButton}
            type="button"
            onClick={() => onNavigate('#/products')}
          >
            Back to all products
          </button>
        </div>
      </main>
    );
  }

  const stock = Number.isInteger(activeProduct.stock) ? activeProduct.stock : null;
  const productInfo = getProductVariantInfo(activeProduct);
  const gallery = Array.isArray(activeProduct.gallery) && activeProduct.gallery.length
    ? activeProduct.gallery
    : [activeProduct.image];

  const toggleWishlist = async () => {
    if (!profile) {
      onNavigate('#/login');
      return;
    }

    setWishlistBusy(true);
    setWishlistError('');
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/account/wishlist/${encodeURIComponent(activeProduct.id)}`,
        {
          method: saved ? 'DELETE' : 'POST',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || 'Unable to update your wishlist.');
      }
      setSaved((current) => !current);
    } catch (error) {
      setWishlistError(error.message);
    } finally {
      setWishlistBusy(false);
    }
  };

  const related = products.filter(
    (item) =>
      item.category === activeProduct.category &&
      item.id !== activeProduct.id &&
      getProductVariantInfo(item).groupKey !== productInfo.groupKey,
  ).slice(0, 3);

  const labels = (CATEGORY_SPECS[activeProduct.category] || []).map(([label]) => label);
  const values =
    Array.isArray(activeProduct.details) && activeProduct.details.length > 0
      ? activeProduct.details
      : (CATEGORY_SPECS[activeProduct.category] || []).map(([, value]) => value);
  const fallbackSpecs = labels.map((label, index) => [
    label,
    values[index] || '-',
  ]);
  const specs =
    activeProduct.specs && Object.keys(activeProduct.specs).length > 0
      ? Object.entries(activeProduct.specs).map(([label, value]) => [
          label.replace(/([a-z0-9])([A-Z])/g, '$1 $2'),
          value,
        ])
      : fallbackSpecs;
  const description = activeProduct.description || CATEGORY_COPY[activeProduct.category];
  const supportsViewTransition = typeof document.startViewTransition === 'function';
  const updateGalleryWithTransition = (update) => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!supportsViewTransition || prefersReducedMotion) {
      update();
      return;
    }
    const transition = document.startViewTransition(() => flushSync(update));
    transition.finished.catch(() => {});
  };

  return (
    <main className={styles.page}>
      <div className={styles.breadcrumb}>
        <button type="button" onClick={() => onNavigate('#/')}>
          Home
        </button>
        <span>/</span>
        <button type="button" onClick={() => onNavigate('#/products')}>
          Shop
        </button>
        <span>/</span>
        <span>{activeProduct.name}</span>
      </div>

      <section className={styles.product}>
        <div className={styles.gallery}>
          <img
            key={`${activeProduct.id}-${galleryIndex}`}
            className={`${styles.variantImage} ${supportsViewTransition ? styles.nativeViewTransition : ''}`}
            src={gallery[galleryIndex] || activeProduct.image}
            alt={activeProduct.imageAlt || `${activeProduct.name} mechanical keyboard`}
            sizes="(max-width: 760px) 100vw, 52vw"
            fetchPriority="high"
          />
          {gallery.length > 1 ? (
            <div className={styles.galleryThumbs} aria-label="Product images">
              {gallery.map((image, index) => (
                <button
                  type="button"
                  key={`${image}-${index}`}
                  aria-label={`Show product image ${index + 1}`}
                  aria-pressed={galleryIndex === index}
                  onClick={() => updateGalleryWithTransition(() => setGalleryIndex(index))}
                >
                  <img src={image} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className={styles.details}>
          <p className={styles.eyebrow}>{activeProduct.category}</p>
          <h1>{variants.length > 1 ? productInfo.baseName : activeProduct.name}</h1>
          {variants.length > 1 ? (
            <fieldset className={styles.variantPicker}>
              <legend>Color: {productInfo.color || 'Select a color'}</legend>
              <div>
                {variants.map((variant) => {
                  const color = getProductVariantInfo(variant).color;
                  return (
                    <button
                      type="button"
                      key={variant.id}
                      className={styles.variantButton}
                      aria-pressed={variant.id === activeProduct.id}
                      disabled={variant.stock === 0}
                      onClick={() => {
                        updateGalleryWithTransition(() => {
                          setGalleryIndex(0);
                          setQuantity(1);
                          setCartMessage('');
                          setWishlistError('');
                          setSelectedVariantId(variant.id);
                          setSaved(false);
                          setAdded(false);
                        });
                      }}
                    >
                      {color}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}
          <p className={styles.price}>{formatPesoCents(activeProduct.priceCents ?? activeProduct.price * 100)}</p>
          {stock !== null ? (
            <p className={stock > 0 ? styles.stock : styles.outOfStock}>
              {stock > 0 ? `${stock} in stock` : 'Out of stock'}
            </p>
          ) : null}
          <p className={styles.description}>{description}</p>

          <label className={styles.quantityField}>
            <span>Quantity</span>
            <input
              type="number"
              min="1"
              max={Math.max(1, stock ?? 99)}
              value={quantity}
              onChange={(event) => {
                const next = Number(event.target.value);
                setQuantity(Number.isInteger(next) ? Math.max(1, Math.min(stock ?? 99, next)) : 1);
              }}
            />
          </label>

          <div className={styles.actions}>
            <button
              className={styles.primaryButton}
              type="button"
              disabled={stock === 0}
              onClick={() => {
                const result = addItem(activeProduct.id, quantity);
                if (!result.ok) {
                  setCartMessage(result.message);
                  return;
                }
                setCartMessage('');
                setAdded(true);
              }}
            >
              {stock === 0 ? 'Out of stock' : added ? 'Added to cart' : 'Add to cart'}
            </button>
            <button
              className={styles.saveButton}
              type="button"
              onClick={toggleWishlist}
              disabled={wishlistBusy}
            >
              {saved ? 'Saved' : 'Save'}
            </button>
          </div>
          {cartMessage ? (
            <p className={styles.errorMessage} role="alert">
              {cartMessage}
            </p>
          ) : null}
          {wishlistError ? (
            <p className={styles.errorMessage} role="alert">
              {wishlistError}
            </p>
          ) : null}
          {added ? (
            <>
              <p className={styles.feedback} role="status">
                Added to your cart — open the cart from the header to review it.
              </p>
              <button
                className={styles.feedbackLink}
                type="button"
                onClick={onOpenCart}
              >
                View cart
              </button>
            </>
          ) : null}

          <div className={styles.specs}>
            {specs.map(([label, value]) => (
              <div className={styles.specRow} key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>

          <div className={styles.notes}>
            <p>Prices shown in Philippine pesos.</p>
            <p>30-day returns and a one-year limited warranty.</p>
          </div>
        </div>
      </section>

      {related.length > 0 ? (
        <section className={styles.related} aria-labelledby="related-title">
          <div className={styles.relatedHeader}>
            <h2 id="related-title">You may also like</h2>
            <button
              className={styles.textButton}
              type="button"
              onClick={() => onNavigate('#/products')}
            >
              View all
            </button>
          </div>
          <div className={styles.relatedGrid}>
            {related.map((item) => (
              <button
                className={styles.relatedCard}
                key={item.id}
                type="button"
                onClick={() => onNavigate(`#/product/${item.id}`)}
              >
                <span className={styles.relatedImage}>
                  <img src={item.image} alt={item.name} loading="lazy" />
                </span>
                <span className={styles.relatedMeta}>
                  <strong>{item.name}</strong>
                  <span>{formatPesoCents(item.priceCents ?? item.price * 100)}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}

export default ProductPage;
