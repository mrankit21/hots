import { AnimatePresence, motion } from 'motion/react'
import { ShoppingBag, X } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router'

import { money } from '../lib/format'
import { useCart } from '../lib/cart'
import { useStore } from '../lib/store'
import { ProductImage } from './Placeholder'
import { Button } from './ui'

export function CartDrawer() {
  const { settings } = useStore()
  const cart = useCart()
  const navigate = useNavigate()

  useEffect(() => {
    if (!cart.open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cart.setOpen(false)
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [cart])

  const payable = Math.max(0, cart.subtotal - cart.discount)
  const remaining = Math.max(0, settings.freeShippingAt - payable)
  const progress = settings.freeShippingAt > 0 ? Math.min(1, payable / settings.freeShippingAt) : 1

  return (
    <AnimatePresence>
      {cart.open && (
        <motion.div
          className="fixed inset-0 z-[60] bg-ink/40 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onMouseDown={(e) => e.target === e.currentTarget && cart.setOpen(false)}
        >
          <motion.aside
            role="dialog"
            aria-label="Shopping bag"
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-y-2 right-2 flex w-[calc(100%-16px)] max-w-[440px] flex-col rounded-dialog bg-bg shadow-drawer"
          >
            <header className="flex h-16 items-center justify-between border-b border-line px-6">
              <h2 className="font-display text-[27px] leading-none">
                Your Bag {cart.count > 0 && <span className="ml-1.5 font-sans text-[13px] text-muted">{cart.count}</span>}
              </h2>
              <button type="button" aria-label="Close bag" onClick={() => cart.setOpen(false)} className="grid size-10 place-items-center rounded-control transition-colors hover:bg-surface-2">
                <X className="size-5" />
              </button>
            </header>

            {cart.items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
                <ShoppingBag className="size-6 text-faint" strokeWidth={1.5} />
                <p className="font-display mt-4 text-[30px] leading-none">Your bag is empty</p>
                <p className="mt-2 text-[14px] text-muted">Six yards of something beautiful are waiting.</p>
                <Button
                  variant="secondary"
                  className="mt-6"
                  onClick={() => {
                    cart.setOpen(false)
                    navigate('/shop')
                  }}
                >
                  Explore the collection
                </Button>
              </div>
            ) : (
              <>
                <div className="px-6 pt-5">
                  <p className="text-[12.5px] text-muted">
                    {remaining > 0 ? (
                      <>
                        Add <span className="font-medium text-fg">{money(remaining)}</span> more for complimentary shipping
                      </>
                    ) : (
                      'You have unlocked complimentary shipping'
                    )}
                  </p>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2">
                    <motion.div className="h-full rounded-full bg-accent" initial={false} animate={{ width: `${progress * 100}%` }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
                  </div>
                </div>

                <ul className="flex-1 divide-y divide-line overflow-y-auto px-6 py-2">
                  <AnimatePresence initial={false}>
                    {cart.items.map((item) => (
                      <motion.li key={item.key} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                        <div className="flex gap-4 py-4">
                          <Link to={`/product/${item.slug}`} onClick={() => cart.setOpen(false)} className="image-frame size-[92px] shrink-0 rounded-[12px]">
                            <ProductImage product={item.product} />
                          </Link>
                          <div className="flex min-w-0 flex-1 flex-col">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <Link to={`/product/${item.slug}`} onClick={() => cart.setOpen(false)} className="font-display block truncate text-[20px] leading-tight hover:text-accent">
                                  {item.product.name}
                                </Link>
                                <p className="mt-0.5 text-[12px] text-muted">
                                  {[item.color, item.size].filter(Boolean).join(' · ') || item.product.fabric}
                                </p>
                              </div>
                              <p className="shrink-0 text-[14px] font-medium tabular-nums">{money(item.product.price * item.qty)}</p>
                            </div>
                            <div className="mt-auto flex items-center justify-between pt-2">
                              <div className="grid h-8 grid-cols-[32px_28px_32px] items-center rounded-control border border-line-strong text-[13px]">
                                <button type="button" aria-label="Decrease quantity" onClick={() => cart.setQty(item, item.qty - 1)} className="h-full text-muted hover:text-fg">
                                  −
                                </button>
                                <span className="text-center tabular-nums">{item.qty}</span>
                                <button type="button" aria-label="Increase quantity" onClick={() => cart.setQty(item, item.qty + 1)} className="h-full text-muted hover:text-fg" disabled={item.qty >= Math.min(10, item.product.stock)}>
                                  +
                                </button>
                              </div>
                              <button type="button" onClick={() => cart.remove(item)} className="text-[12px] text-muted underline-offset-4 hover:text-fg hover:underline">
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>

                <footer className="border-t border-line px-6 py-5">
                  <div className="flex items-center justify-between text-[14px]">
                    <span className="text-muted">Subtotal</span>
                    <span className="font-medium tabular-nums">{money(cart.subtotal)}</span>
                  </div>
                  {cart.discount > 0 && (
                    <div className="mt-1 flex items-center justify-between text-[13px]">
                      <span className="text-accent">Discount ({cart.coupon?.code})</span>
                      <span className="tabular-nums text-accent">−{money(cart.discount)}</span>
                    </div>
                  )}
                  <p className="mt-1 text-[12px] text-faint">Coupons, shipping and taxes are calculated at checkout.</p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        cart.setOpen(false)
                        navigate('/cart')
                      }}
                    >
                      View bag
                    </Button>
                    <Button
                      onClick={() => {
                        cart.setOpen(false)
                        navigate('/checkout')
                      }}
                    >
                      Checkout
                    </Button>
                  </div>
                </footer>
              </>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
