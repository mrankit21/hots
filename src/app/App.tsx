import { Analytics } from './components/Analytics'
import { AnimatePresence, motion } from 'motion/react'
import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'

import { brand } from '../config/brand'
import { CartDrawer } from './components/CartDrawer'
import { CurrencySelector } from './components/CurrencySelector'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { Spinner } from './components/ui'
import { WelcomePopup } from './components/WelcomePopup'
import { WhatsAppButton } from './components/WhatsAppButton'
import { CartProvider } from './lib/cart'
import { CurrencyProvider } from './lib/currency'
import { StoreProvider } from './lib/store'
import { WishlistProvider } from './lib/wishlist'
import { Home } from './pages/Home'

const Admin = lazy(() => import('./admin/Admin').then((m) => ({ default: m.Admin })))
const Lookbook = lazy(() => import('./pages/Phase6').then((m) => ({ default: m.Lookbook })))
const VideoCall = lazy(() => import('./pages/Phase6').then((m) => ({ default: m.VideoCall })))
const CartPage = lazy(() => import('./pages/CartPage').then((m) => ({ default: m.CartPage })))
const Checkout = lazy(() => import('./pages/Checkout').then((m) => ({ default: m.Checkout })))
const OrderConfirmed = lazy(() => import('./pages/Checkout').then((m) => ({ default: m.OrderConfirmed })))
const About = lazy(() => import('./pages/ContentPages').then((m) => ({ default: m.About })))
const Contact = lazy(() => import('./pages/ContentPages').then((m) => ({ default: m.Contact })))
const FAQ = lazy(() => import('./pages/ContentPages').then((m) => ({ default: m.FAQ })))
const PolicyPage = lazy(() => import('./pages/ContentPages').then((m) => ({ default: m.PolicyPage })))
const SizeGuide = lazy(() => import('./pages/ContentPages').then((m) => ({ default: m.SizeGuide })))
const Product = lazy(() => import('./pages/Product').then((m) => ({ default: m.Product })))
const Shop = lazy(() => import('./pages/Shop').then((m) => ({ default: m.Shop })))
const Track = lazy(() => import('./pages/Track').then((m) => ({ default: m.Track })))
const Wishlist = lazy(() => import('./pages/Wishlist').then((m) => ({ default: m.Wishlist })))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])
  return null
}

function Shell() {
  const location = useLocation()
  const isAdmin = location.pathname.startsWith('/admin')
  return (
    <>
      {!isAdmin && <Header />}
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className={isAdmin ? '' : 'min-h-[70vh]'}
        >
          <Analytics />
          <Suspense fallback={<div className="flex justify-center py-32"><Spinner /></div>}>
          <Routes location={location}>
            <Route index element={<Home />} />
            <Route path="shop" element={<Shop />} />
            <Route path="collections/:slug" element={<Shop />} />
            <Route path="product/:slug" element={<Product />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="order/:id" element={<OrderConfirmed />} />
            <Route path="wishlist" element={<Wishlist />} />
            <Route path="track" element={<Track />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="lookbook" element={<Lookbook />} />
            <Route path="video-call" element={<VideoCall />} />
            <Route path="faq" element={<FAQ />} />
            <Route path="shipping-policy" element={<PolicyPage id="shipping-policy" />} />
            <Route path="returns" element={<PolicyPage id="returns" />} />
            <Route path="privacy" element={<PolicyPage id="privacy" />} />
            <Route path="terms" element={<PolicyPage id="terms" />} />
            <Route path="size-guide" element={<SizeGuide />} />
            <Route path="admin" element={<Admin />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </motion.main>
      </AnimatePresence>
      {!isAdmin && <Footer />}
      {!isAdmin && <CartDrawer />}
      {!isAdmin && (
        <>
          <WhatsAppButton />
          <WelcomePopup />
          {brand.showCurrencySelector && <CurrencySelector />}
        </>
      )}
    </>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
          <CartProvider>
            <WishlistProvider>
              <CurrencyProvider>
                <ScrollToTop />
                <Shell />
              </CurrencyProvider>
            </WishlistProvider>
          </CartProvider>
      </StoreProvider>
    </BrowserRouter>
  )
}
