import { AnimatePresence, motion } from 'motion/react'
import { Heart, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router'

import { brand } from '../../config/brand'
import { cx } from '../lib/cx'
import { useStore } from '../lib/store'
import { useWishlist } from '../lib/wishlist'
import { Logo } from './Logo'
import { InstagramIcon } from './ui'

const ease = [0.22, 1, 0.36, 1] as const

export function MobileNavigation({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings } = useStore()
  const wishlist = useWishlist()
  const location = useLocation()
  const closeRef = useRef<HTMLButtonElement>(null)

  // Lock page scroll, close on Escape, move focus into the menu.
  useEffect(() => {
    if (!open) return
    const previous = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    closeRef.current?.focus()
    return () => {
      document.documentElement.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  const current = location.pathname + location.search
  const isActive = (to: string) => current === to

  const secondary = [
    { to: '/wishlist', label: `Wishlist${wishlist.count > 0 ? ` (${wishlist.count})` : ''}`, icon: Heart },
    { to: '/track', label: 'Track order' },
  ]

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="fixed inset-0 z-50 overflow-y-auto bg-[#150e09] text-ivory"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease }}
        >
          <div className="pointer-events-none absolute -right-40 -top-40 size-[640px] rounded-full bg-gold/10 blur-3xl" aria-hidden />
          <div className="relative mx-auto flex min-h-full max-w-[1480px] flex-col px-5 pb-10 sm:px-8">
            <div className="grid h-[68px] shrink-0 grid-cols-[1fr_auto_1fr] items-center sm:h-[76px]">
              <button
                ref={closeRef}
                type="button"
                aria-label="Close menu"
                onClick={onClose}
                className="-ml-2.5 grid size-10 place-items-center transition-colors duration-300 hover:text-gold"
              >
                <X className="size-[22px]" strokeWidth={1.4} />
              </button>
              <Logo onDark onClick={onClose} />
              <span />
            </div>

            <div className="mt-8 grid flex-1 gap-12 lg:mt-14 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
              <nav aria-label="Main">
                <ul className="flex flex-col">
                  {brand.navLinks.map((l, i) => (
                    <motion.li
                      key={l.label}
                      initial={{ opacity: 0, y: 22 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.8, delay: 0.12 + i * 0.06, ease }}
                      className="border-b border-white/10 first:border-t"
                    >
                      <Link
                        to={l.to}
                        onClick={onClose}
                        className={cx(
                          'group flex items-baseline gap-5 py-3.5 font-display uppercase tracking-[0.06em] transition-colors duration-500 sm:py-[18px]',
                          'text-[30px] sm:text-[44px] lg:text-[52px]',
                          isActive(l.to) ? 'text-gold' : 'text-ivory hover:text-gold',
                        )}
                      >
                        <span className="w-7 shrink-0 font-sans text-[10.5px] tracking-[0.2em] text-ivory/40 tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                        <span className="transition-transform duration-500 ease-out group-hover:translate-x-2 group-hover:italic">{l.label}</span>
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              </nav>

              <motion.aside
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8, delay: 0.55, ease }}
                className="flex flex-col justify-between gap-10 lg:pt-4"
              >
                <div>
                  <p className="text-[10.5px] uppercase tracking-[0.34em] text-gold">Your HOTS</p>
                  <ul className="mt-5 flex flex-col gap-1">
                    {secondary.map(({ to, label, icon: Icon }) => (
                      <li key={to}>
                        <Link to={to} onClick={onClose} className="flex h-11 items-center gap-3 text-[14px] tracking-[0.04em] text-ivory/75 transition-colors duration-300 hover:text-gold">
                          {Icon && <Icon className="size-4" strokeWidth={1.4} />}
                          {label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-display text-[26px] italic leading-tight text-ivory/90">{settings.tagline}</p>
                  <p className="mt-4 text-[12.5px] tracking-[0.04em] text-ivory/55">{settings.contactEmail}</p>
                  {settings.instagram && (
                    <a
                      href={settings.instagram.startsWith('http') ? settings.instagram : `https://instagram.com/${settings.instagram.replace(/^@/, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-2 text-[12.5px] tracking-[0.08em] text-ivory/75 transition-colors duration-300 hover:text-gold"
                    >
                      <InstagramIcon className="size-4" /> Instagram
                    </a>
                  )}
                </div>
              </motion.aside>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
