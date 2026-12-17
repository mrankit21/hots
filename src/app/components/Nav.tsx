import { AnimatePresence, motion } from 'motion/react'
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { cx } from '../lib/cx'
import { useCart } from '../lib/cart'
import { useStore } from '../lib/store'
import { useWishlist } from '../lib/wishlist'

const links = [
  { to: '/shop', label: 'Shop All' },
  { to: '/shop?category=sarees', label: 'Sarees' },
  { to: '/shop?category=lehengas', label: 'Lehengas' },
  { to: '/shop?category=silk-collection', label: 'Silk Collection' },
  { to: '/shop?category=wedding-collection', label: 'Wedding' },
  { to: '/about', label: 'About' },
]

export function Logo({ className }: { className?: string }) {
  const { settings } = useStore()
  return (
    <Link to="/" className={cx('flex flex-col items-center leading-none', className)} aria-label={`${settings.brandFullName} — home`}>
      <span className="font-display text-[30px] leading-none tracking-[0.18em] sm:text-[34px]">{settings.brandName}</span>
      <span className="mt-1 text-[8px] uppercase tracking-[0.34em] opacity-70 sm:text-[9px]">{settings.brandFullName}</span>
    </Link>
  )
}

export function Nav() {
  const { settings } = useStore()
  const cart = useCart()
  const wishlist = useWishlist()
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setOpen(false)
    setSearchOpen(false)
  }, [location])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus()
  }, [searchOpen])

  const current = location.pathname + location.search
  const isActive = (to: string) => (to === '/shop' ? location.pathname === '/shop' && !location.search.includes('category=') : current === to || (to !== '/shop' && current.startsWith(to) && location.pathname === '/shop'))

  function submitSearch(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    setSearchOpen(false)
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop')
  }

  return (
    <>
      {settings.announcement && (
        <div className="bg-ink px-4 py-2.5 text-center text-[11px] font-medium tracking-[0.1em] text-ivory/90 sm:text-[11.5px]">{settings.announcement}</div>
      )}
      <header className={cx('sticky top-0 z-40 transition-[background-color,box-shadow,border-color] duration-300', scrolled || searchOpen ? 'border-b border-line bg-bg/92 backdrop-blur-xl' : 'bg-bg')}>
        <div className="relative mx-auto grid h-[70px] max-w-[1320px] grid-cols-[1fr_auto_1fr] items-center px-5 sm:px-8">
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className={cx('inline-flex h-9 items-center rounded-control px-3 text-[12.5px] tracking-[0.04em] transition-colors', isActive(l.to) ? 'text-fg' : 'text-muted hover:text-fg')}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-control lg:hidden">
            <Menu className="size-5" strokeWidth={1.6} />
          </button>

          <Logo />

          <div className="flex items-center justify-end gap-0.5 sm:gap-1">
            <button
              type="button"
              aria-label="Search"
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((v) => !v)}
              className="grid size-10 place-items-center rounded-control text-fg transition-colors hover:bg-surface-2"
            >
              {searchOpen ? <X className="size-[19px]" strokeWidth={1.6} /> : <Search className="size-[19px]" strokeWidth={1.6} />}
            </button>
            <Link to="/wishlist" aria-label={`Wishlist, ${wishlist.count} items`} className="relative hidden size-10 place-items-center rounded-control transition-colors hover:bg-surface-2 sm:grid">
              <Heart className="size-[19px]" strokeWidth={1.6} />
              {wishlist.count > 0 && <span className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[9.5px] font-semibold tabular-nums text-ivory">{wishlist.count}</span>}
            </Link>
            <Link to="/account" aria-label="Account" className="grid size-10 place-items-center rounded-control transition-colors hover:bg-surface-2">
              <User className="size-[19px]" strokeWidth={1.6} />
            </Link>
            <button
              type="button"
              aria-label={`Bag, ${cart.count} items`}
              onClick={() => cart.setOpen(true)}
              className="relative grid size-10 place-items-center rounded-control transition-colors hover:bg-surface-2"
            >
              <ShoppingBag className="size-[19px]" strokeWidth={1.6} />
              {cart.count > 0 && <span className="absolute right-1 top-1 grid min-w-[17px] place-items-center rounded-full bg-ink px-1 text-[9.5px] font-semibold tabular-nums text-ivory">{cart.count}</span>}
            </button>
          </div>

          <AnimatePresence>
            {searchOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-x-0 top-full border-b border-line bg-bg px-5 pb-5 pt-2 shadow-soft sm:px-8"
              >
                <form onSubmit={submitSearch} className="mx-auto flex max-w-[1320px] items-center gap-3 border-b border-line-strong pb-2">
                  <Search className="size-[18px] shrink-0 text-muted" strokeWidth={1.6} />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search sarees, lehengas, fabrics…"
                    className="h-11 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-faint"
                    aria-label="Search products"
                  />
                  <button type="submit" className="h-9 rounded-control bg-ink px-5 text-[13px] font-medium text-ivory hover:bg-[#2c241b]">
                    Search
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
            <motion.nav
              aria-label="Mobile"
              initial={{ x: -30, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-y-2 left-2 flex w-[308px] max-w-[calc(100%-16px)] flex-col overflow-y-auto rounded-dialog bg-bg p-6 shadow-drawer"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <Logo />
                <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-control hover:bg-surface-2">
                  <X className="size-5" />
                </button>
              </div>
              <ul className="mt-8 flex flex-col gap-0.5">
                {links.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className="flex h-12 items-center rounded-control px-3 font-display text-[27px] hover:bg-surface-2">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-col gap-1 border-t border-line pt-5 text-[14px]">
                <Link to="/account" className="flex h-11 items-center gap-2.5 rounded-control px-3 text-muted hover:bg-surface-2 hover:text-fg">
                  <User className="size-4" /> My account
                </Link>
                <Link to="/wishlist" className="flex h-11 items-center gap-2.5 rounded-control px-3 text-muted hover:bg-surface-2 hover:text-fg">
                  <Heart className="size-4" /> Wishlist {wishlist.count > 0 && <span className="text-faint">({wishlist.count})</span>}
                </Link>
                <Link to="/track" className="flex h-11 items-center gap-2.5 rounded-control px-3 text-muted hover:bg-surface-2 hover:text-fg">
                  Track order
                </Link>
                <Link to="/contact" className="flex h-11 items-center gap-2.5 rounded-control px-3 text-muted hover:bg-surface-2 hover:text-fg">
                  Contact us
                </Link>
              </div>
              <div className="mt-auto pt-8">
                <p className="eyebrow text-accent">{settings.tagline}</p>
                <p className="mt-2 text-[12px] leading-relaxed text-muted">{settings.contactEmail}</p>
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
