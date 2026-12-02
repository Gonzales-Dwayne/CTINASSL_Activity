import styles from './InfoPage.module.css'

const pages = {
  shipping: { title: 'Shipping', text: 'Shipping options and costs are displayed during checkout. Delivery estimates shown in this demo are illustrative; no carrier integration or live fulfilment promise is configured.' },
  returns: { title: 'Returns & refunds', text: 'This storefront prototype does not yet process returns or refunds. No return window or refund eligibility is promised here; contact the store operator before making a purchase.' },
  warranty: { title: 'Warranty', text: 'Product warranty coverage has not been confirmed for this prototype. Please verify warranty terms with the store operator and the product manufacturer before purchase.' },
  privacy: { title: 'Privacy', text: 'The app stores account details, saved addresses, carts, wishlists, and order records in its database. Passwords are stored as bcrypt hashes. This prototype has no configured analytics or live payment processor. Ask the store operator for data access or deletion.' },
  terms: { title: 'Terms', text: 'This is a demonstration storefront. Product, inventory, shipping, tax, and payment information may be incomplete. The demo card option does not charge a card. No binding sales terms are established by this page.' },
  contact: { title: 'Contact & support', text: 'A public support email or contact form has not been configured. For this local demonstration, contact the project operator through the channel where you received the store link.' },
}

export default function InfoPage({ slug, onNavigate }) {
  const page = pages[slug]
  if (!page) return <main className={styles.page}><p className={styles.eyebrow}>Not found</p><h1>That page isn’t here.</h1><button onClick={() => onNavigate('#/')}>Back to ClackLabs</button></main>
  return <main className={styles.page}><p className={styles.eyebrow}>ClackLabs information</p><h1>{page.title}</h1><p>{page.text}</p><button onClick={() => onNavigate('#/')}>Back to store</button></main>
}
