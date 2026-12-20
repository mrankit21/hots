import { AnimatePresence, motion } from 'motion/react'
import { Menu, Search, ShoppingBag, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { cx } from '../lib/cx'
import { useCart } from '../lib/cart'
import { useStore } from '../lib/store'
import { Logo } from './Logo'
import { MobileNavigation } from './MobileNavigation'

/**
 * clear → transparent over the hero video (home, top of page)
 * dark  → scrolled, still over the hero: dark glass
 * light → scrolled past the hero / any other page: ivory
 */
type Tone = 'clear' | 'dark' | 'light'

export function Header() {
  const { settings } = useStore()
  const cart = useCart()
  const location = useLocation()
  const navigate = useNavigate()
  const isHome = location.pathname === '/'

  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [scrollTone, setScrollTone] = useState<Tone>('clear')
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setMenuOpen(false)
    setSearchOpen(false)
  }, [location])

  useEffect(() => {
    if (!isHome) return
    const update = () => {
      const y = window.scrollY
      const hero = document.getElementById('hero')
      const heroEnd = hero ? hero.offsetTop + hero.offsetHeight : window.innerHeight
      setScrollTone(y < 24 ? 'clear' : y < heroEnd - 90 ? 'dark' : 'light')
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [isHome])

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus()
  }, [searchOpen])

  let tone: Tone = isHome ? scrollTone : 'light'
  if (searchOpen && tone === 'clear') tone = 'dark'
  const onDark = tone !== 'light'

  function submitSearch(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    setSearchOpen(false)
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop')
  }

  const iconBtn = cx('grid size-10 place-items-center transition-colors duration-300', onDark ? 'hover:text-gold' : 'hover:text-accent')

  return (
    <>
      {!isHome && settings.announcement.trim() && (
        <div className="bg-ink px-4 py-2.5 text-center text-[11px] font-medium tracking-[0.1em] text-ivory/90 sm:text-[11.5px]">{settings.announcement}</div>
      )}

      <header
        className={cx(
          'inset-x-0 top-0 z-40 transition-colors duration-500',
          isHome ? 'fixed' : 'sticky',
          onDark ? 'text-ivory' : 'text-fg',
        )}
      >
        {/* Background layers cross-fade between tones. */}
        <div aria-hidden className={cx('pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/20 to-transparent transition-opacity duration-500', tone === 'clear' ? 'opacity-100' : 'opacity-0')} />
        <div aria-hidden className={cx('pointer-events-none absolute inset-0 border-b border-white/10 bg-[#150e09]/80 backdrop-blur-xl transition-opacity duration-500', tone === 'dark' ? 'opacity-100' : 'opacity-0')} />
        <div aria-hidden className={cx('pointer-events-none absolute inset-0 border-b border-line bg-bg/95 backdrop-blur-xl transition-opacity duration-500', tone === 'light' ? 'opacity-100' : 'opacity-0')} />

        <div className="relative mx-auto grid h-[76px] max-w-[1480px] grid-cols-[1fr_auto_1fr] items-center px-4 sm:h-[88px] sm:px-8">
          <div className="flex items-center gap-0.5">
            <button type="button" aria-label="Open menu" onClick={() => setMenuOpen(true)} className={cx(iconBtn, '-ml-2.5 sm:-ml-2')}>
              <Menu className="size-[22px]" strokeWidth={1.4} />
            </button>
            <button type="button" aria-label="Search" aria-expanded={searchOpen} onClick={() => setSearchOpen((v) => !v)} className={iconBtn}>
              {searchOpen ? <X className="size-5" strokeWidth={1.4} /> : <Search className="size-5" strokeWidth={1.4} />}
            </button>
          </div>

          <Logo onDark={onDark} />

          <div className="flex items-center justify-end gap-0.5">
            <button type="button" aria-label={`Bag, ${cart.count} items`} onClick={() => cart.setOpen(true)} className={cx(iconBtn, 'relative -mr-2.5 sm:-mr-2')}>
              <ShoppingBag className="size-5" strokeWidth={1.4} />
              {cart.count > 0 && (
                <span className="absolute right-1 top-1 grid min-w-[16px] place-items-center rounded-full bg-gold px-1 text-[9.5px] font-semibold tabular-nums text-ink">{cart.count}</span>
              )}
            </button>
          </div>

          <AnimatePresence>
            {searchOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-x-0 top-full border-b border-line bg-bg px-4 pb-5 pt-2 text-fg sm:px-8"
              >
                <form onSubmit={submitSearch} className="mx-auto flex max-w-[1320px] items-center gap-3 border-b border-line-strong pb-2">
                  <Search className="size-[18px] shrink-0 text-muted" strokeWidth={1.5} />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search sarees, lehengas, fabrics…"
                    className="h-11 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-faint"
                    aria-label="Search products"
                  />
                  <button type="submit" className="h-9 bg-ink px-5 text-[11px] font-medium uppercase tracking-[0.22em] text-ivory transition-colors hover:bg-[#2c241b]">
                    Search
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <MobileNavigation open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  )
}
