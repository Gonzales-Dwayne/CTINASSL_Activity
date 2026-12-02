import { useEffect, useState } from 'react'
import CartDrawer from './components/CartDrawer'
import FeaturedProducts from './components/FeaturedProducts'
import HighlightsHero from './components/HighlightsHero'
import SearchDrawer from './components/SearchDrawer'
import ShopCollections from './components/ShopCollections'
import SiteHeader from './components/SiteHeader'
import { useCart } from './context/CartContext'
import { useProducts } from './context/ProductsContext'
import { useProfile } from './context/ProfileContext'
import AllProducts from './pages/AllProducts'
import AccountPage from './pages/AccountPage'
import AdminPage from './pages/AdminPage'
import CheckoutPage from './pages/CheckoutPage'
import LoginPage from './pages/LoginPage'
import OrderConfirmationPage from './pages/OrderConfirmationPage'
import ProductPage from './pages/ProductPage'
import SearchPage from './pages/SearchPage'
import VerifyEmailPage from './pages/VerifyEmailPage'
import InfoPage from './pages/InfoPage'
import SiteFooter from './components/SiteFooter'
import ErrorBoundary from './components/ErrorBoundary'
import DialogAccessibilityManager from './components/DialogAccessibilityManager'
import { API_BASE_URL } from './config'

const CATEGORY_SLUGS = {
  Keyboards: 'keyboards',
  Keycaps: 'keycaps',
  Switches: 'switches',
}

const SLUG_CATEGORIES = {
  keyboards: 'Keyboards',
  keycaps: 'Keycaps',
  switches: 'Switches',
}

function readRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '')
  const [pathPart, queryPart = ''] = raw.split('?')
  const [section, param] = pathPart.split('/')
  const params = new URLSearchParams(queryPart)

  if (section === 'search') {
    return {
      page: 'search',
      query: params.get('q') || '',
      category: params.get('category') || '',
      availability: params.get('availability') || '',
      sort: params.get('sort') || 'relevance',
      pageNumber: Number(params.get('page')) || 1,
      minPrice: params.get('minPrice') || '',
      maxPrice: params.get('maxPrice') || '',
    }
  }

  if (section === 'products') {
    return {
      page: 'products',
      category: SLUG_CATEGORIES[param] || 'All Products',
    }
  }

  if (section === 'product' && param) {
    return { page: 'product', id: decodeURIComponent(param) }
  }

  if (section === 'login') {
    return { page: 'login' }
  }

  if (section === 'verify-email') {
    return { page: 'verify-email', token: params.get('token') || '' }
  }

  if (section === 'account') {
    return { page: 'account' }
  }

  if (section === 'checkout') {
    return { page: 'checkout' }
  }

  if (section === 'order' && param) {
    return { page: 'order', id: decodeURIComponent(param) }
  }

  if (section === 'admin') {
    return { page: 'admin' }
  }

  if (section === 'policies' && param) return { page: 'policy', slug: param }
  if (!section) return { page: 'home' }
  return { page: 'not-found' }
}

function App() {
  const [route, setRoute] = useState(readRoute)
  const [searchOpen, setSearchOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutAuthOpen, setCheckoutAuthOpen] = useState(false)
  const { products, isLoading } = useProducts()
  const { count } = useCart()
  const { profile } = useProfile()

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(readRoute())
      setSearchOpen(false)
      setCartOpen(false)
      window.scrollTo(0, 0)
    }

    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/')
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  useEffect(() => {
    const titles = { home: 'ClackLabs — Mechanical keyboards and accessories', products: `${route.category || 'Products'} — ClackLabs`, product: 'Product — ClackLabs', search: 'Search — ClackLabs', account: 'Your account — ClackLabs', checkout: 'Checkout — ClackLabs', admin: 'Admin — ClackLabs', policy: `${route.slug} — ClackLabs`, 'not-found': 'Page not found — ClackLabs' }
    const product = route.page === 'product' ? products.find((item) => item.id === route.id) : null
    document.title = product ? `${product.name} — ClackLabs` : titles[route.page] || 'ClackLabs'
    const description = product?.description || 'Explore keyboards, keycaps, and switches at ClackLabs.'
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.append(meta) }
    meta.content = description.slice(0, 160)
    const ogTitle = document.querySelector('meta[property="og:title"]')
    const ogDescription = document.querySelector('meta[property="og:description"]')
    const ogImage = document.querySelector('meta[property="og:image"]')
    const ogType = document.querySelector('meta[property="og:type"]')
    if (ogTitle) ogTitle.content = document.title
    if (ogDescription) ogDescription.content = meta.content
    if (ogImage) ogImage.content = product?.image || `${API_BASE_URL}/images/Flow84.webp`
    if (ogType) ogType.content = product ? 'product' : 'website'
    const oldSchema = document.getElementById('product-json-ld')
    oldSchema?.remove()
    if (product) {
      const script = document.createElement('script')
      script.id = 'product-json-ld'
      script.type = 'application/ld+json'
      script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: product.name, description: product.description, image: product.image ? `${window.location.origin}${product.image}` : undefined, sku: product.sku || undefined, offers: { '@type': 'Offer', priceCurrency: 'PHP', price: Number(product.price).toFixed(2), availability: Number(product.stock) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } })
      document.head.append(script)
    }
  }, [route, products])

  useEffect(() => {
    const handleExpiredSession = () => {
      window.location.hash = '#/login'
    }
    window.addEventListener('clacklabs-session-expired', handleExpiredSession)
    return () => window.removeEventListener('clacklabs-session-expired', handleExpiredSession)
  }, [])

  const navigate = (hash) => {
    if (window.location.hash === hash) {
      window.scrollTo(0, 0)
      return
    }
    window.location.hash = hash
  }

  const goToCategory = (category) => {
    const slug = CATEGORY_SLUGS[category]
    navigate(slug ? `#/products/${slug}` : '#/products')
  }

  const beginCheckout = () => {
    if (profile) {
      setCartOpen(false)
      navigate('#/checkout')
    } else {
      setCheckoutAuthOpen(true)
    }
  }
  const adminRoute = route.page === 'admin'
  const checkoutRoute = route.page === 'checkout'
  const hideStoreHeader = adminRoute || checkoutRoute

  let content

  if (isLoading) {
    content = (
      <main
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: '96px 24px',
          color: '#6f665d',
          fontFamily: 'var(--font-site)',
        }}
      >
        Loading catalogue...
      </main>
    )
  } else if (route.page === 'products') {
    content = (
      <AllProducts
        category={route.category}
        onCategoryChange={goToCategory}
      />
    )
  } else if (route.page === 'product') {
    const product = products.find((item) => item.id === route.id)
    content = (
      <ProductPage
        key={product?.id || 'missing'}
        product={product}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
      />
    )
  } else if (route.page === 'login') {
    content = <LoginPage onNavigate={navigate} />
  } else if (route.page === 'verify-email') {
    content = <VerifyEmailPage token={route.token} onNavigate={navigate} />
  } else if (route.page === 'search') {
    content = (
      <SearchPage key={route.query} route={route} onNavigate={navigate} />
    )
  } else if (route.page === 'account') {
    content = <AccountPage onNavigate={navigate} />
  } else if (route.page === 'checkout') {
    content = <CheckoutPage onNavigate={navigate} />
  } else if (route.page === 'order') {
    content = (
      <OrderConfirmationPage orderId={route.id} onNavigate={navigate} />
    )
  } else if (route.page === 'admin') {
    content = <AdminPage onNavigate={navigate} />
  } else if (route.page === 'policy') {
    content = <InfoPage slug={route.slug} onNavigate={navigate} />
  } else if (route.page === 'not-found') {
    content = <InfoPage slug="missing" onNavigate={navigate} />
  } else {
    content = (
      <>
        <HighlightsHero />
        <FeaturedProducts />
        <ShopCollections onNavigate={goToCategory} />
      </>
    )
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <DialogAccessibilityManager />
      {!hideStoreHeader ? (
        <SiteHeader
          onNavigate={navigate}
          onOpenSearch={() => {
            setSearchOpen(true)
            setCartOpen(false)
          }}
          onOpenCart={() => {
            setCartOpen(true)
            setSearchOpen(false)
          }}
          cartCount={count}
        />
      ) : null}
      <div id="main-content" tabIndex="-1"><ErrorBoundary key={route.page} >{content}</ErrorBoundary></div>
      {!hideStoreHeader ? <SiteFooter onNavigate={navigate} /> : null}
      {!hideStoreHeader ? (
        <>
          <SearchDrawer
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            onNavigate={navigate}
          />
          <CartDrawer
            open={cartOpen}
            onClose={() => setCartOpen(false)}
            onNavigate={navigate}
            onCheckout={beginCheckout}
          />
        </>
      ) : null}
      {checkoutAuthOpen && !profile ? (
        <CheckoutPage
          onNavigate={navigate}
          onAuthClose={() => setCheckoutAuthOpen(false)}
          onAuthComplete={() => {
            setCheckoutAuthOpen(false)
            setCartOpen(false)
            navigate('#/checkout')
          }}
        />
      ) : null}
    </>
  )
}

export default App
