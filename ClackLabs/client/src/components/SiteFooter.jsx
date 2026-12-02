import styles from './SiteFooter.module.css'

const links = [
  ['Shipping', '#/policies/shipping'], ['Returns & refunds', '#/policies/returns'],
  ['Warranty', '#/policies/warranty'], ['Privacy', '#/policies/privacy'],
  ['Terms', '#/policies/terms'], ['Contact', '#/policies/contact'],
]

export default function SiteFooter({ onNavigate }) {
  return <footer className={styles.footer}>
    <a className={styles.brand} href="#/" onClick={(event) => { event.preventDefault(); onNavigate('#/'); }}>ClackLabs</a>
    <nav aria-label="Store information">{links.map(([label, href]) => <a href={href} key={href} onClick={(event) => { event.preventDefault(); onNavigate(href); }}>{label}</a>)}</nav>
    <small>Store policies are being finalized. Check each page for current prototype limitations.</small>
  </footer>
}
