import { useProducts } from '../context/ProductsContext';
import styles from './ShopCollections.module.css';

const ShopCollections = ({ onNavigate }) => {
  const { products } = useProducts();
  const findProduct = (id) => products.find((product) => product.id === id);
  const firstInCategory = (category) =>
    products.find((product) => product.category === category);
  const keyboardProducts = products.filter((product) => product.category === 'Keyboards');
  // These IDs belonged to the earlier local catalogue. The live MongoDB catalogue
  // uses lofree-* IDs, so choose by product identity with a safe category fallback.
  const mechanicalKeyboard =
    findProduct('ClackLabs-flow-84-white') ||
    products.find((product) => /flow 84 white/i.test(product.name)) ||
    keyboardProducts[0];
  const magneticKeyboard =
    findProduct('ClackLabs-hyzen-silver') ||
    products.find((product) => /hyzen|magnetic/i.test(product.name)) ||
    keyboardProducts[1] ||
    keyboardProducts[0];

  const collections = [
    {
      id: 'mechanical-keyboards',
      label: 'Mechanical Keyboards',
      category: 'Keyboards',
      image: mechanicalKeyboard?.image,
    },
    {
      id: 'magnetic-keyboards',
      label: 'Magnetic Keyboards',
      category: 'Keyboards',
      image: magneticKeyboard?.image,
    },
    {
      id: 'keycaps',
      label: 'Keycaps',
      category: 'Keycaps',
      image: firstInCategory('Keycaps')?.image,
    },
    {
      id: 'switches',
      label: 'Switches',
      category: 'Switches',
      image: firstInCategory('Switches')?.image,
    },
  ];

  return (
    <section className={styles.shopCollections} aria-labelledby="shop-collections-title">
      <div className={styles.inner}>
        <h2 className={styles.heading} id="shop-collections-title">
          Shop Collections
        </h2>

        <div className={styles.grid}>
          {collections.map((collection) => (
            <button
              className={styles.card}
              type="button"
              key={collection.id}
              onClick={() => onNavigate?.(collection.category)}
            >
              <span className={styles.cardArt}>
                <img src={collection.image} alt="" loading="lazy" />
              </span>
              <span className={styles.cardName}>{collection.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ShopCollections;
