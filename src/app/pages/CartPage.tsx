import { ArrowRight, ShoppingBag, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router'

import { money } from '../lib/format'
import { shippingFor, useCart } from '../lib/cart'
import { useSeo } from '../lib/seo'
import { useStore } from '../lib/store'
import { CouponBox } from '../components/CouponBox'
import { ProductImage } from '../components/Placeholder'
import { Button, Container, EmptyState } from '../components/ui'

export function CartPage() {
  const { settings } = useStore()
  const cart = useCart()
  const navigate = useNavigate()
  useSeo('Your Bag')

  const payable = Math.max(0, cart.subtotal - cart.discount)
  const shipping = shippingFor(payable, settings.freeShippingAt, settings.shippingFee)
  const total = payable + shipping

  return (
    <Container className="pt-8 sm:pt-12">
      <p className="eyebrow text-accent">Almost yours</p>
      <h1 className="font-display mt-3 text-[44px] leading-none sm:text-[58px]">
        Your Bag <span className="text-[26px] text-faint">{cart.count > 0 && cart.count}</span>
      </h1>

      {cart.items.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={<ShoppingBag className="size-7" strokeWidth={1.4} />}
            title="Your bag is empty"
            text="Explore our handwoven sarees and lehengas, and add a piece you will treasure."
            action={<Button onClick={() => navigate('/shop')}>Explore the collection</Button>}
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-16">
          <div>
            <ul className="divide-y divide-line border-y border-line">
              {cart.items.map((item) => (
                <li key={item.key} className="flex gap-4 py-5 sm:gap-6">
                  <Link to={`/product/${item.slug}`} className="image-frame block size-[104px] shrink-0 overflow-hidden rounded-[12px] sm:size-[128px]">
                    <ProductImage product={item.product} />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="eyebrow text-faint">{item.product.fabric}</p>
                        <Link to={`/product/${item.slug}`} className="font-display mt-1 block text-[24px] leading-[1.05] hover:text-accent sm:text-[27px]">
                          {item.product.name}
                        </Link>
                        <p className="mt-1.5 text-[12.5px] text-muted">{[item.color, item.size].filter(Boolean).join(' · ') || 'Free size'}</p>
                        <p className="mt-1 text-[12.5px] text-muted">{money(item.product.price)} each</p>
                      </div>
                      <p className="shrink-0 text-[15px] font-medium tabular-nums">{money(item.product.price * item.qty)}</p>
                    </div>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
                      <div className="grid h-9 grid-cols-[36px_34px_36px] items-center rounded-control border border-line-strong text-[13.5px]">
                        <button type="button" aria-label="Decrease quantity" onClick={() => cart.setQty(item, item.qty - 1)} className="h-full text-muted hover:text-fg">
                          −
                        </button>
                        <span className="text-center tabular-nums">{item.qty}</span>
                        <button type="button" aria-label="Increase quantity" onClick={() => cart.setQty(item, item.qty + 1)} disabled={item.qty >= Math.min(10, item.product.stock)} className="h-full text-muted hover:text-fg disabled:opacity-40">
                          +
                        </button>
                      </div>
                      <button type="button" onClick={() => cart.remove(item)} className="inline-flex items-center gap-1.5 text-[12.5px] text-muted transition-colors hover:text-[#a03325]">
                        <Trash2 className="size-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <Link to="/shop" className="mt-6 inline-flex items-center gap-2 text-[13.5px] text-muted underline-offset-4 hover:text-fg hover:underline">
              Continue shopping
            </Link>
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-card border border-line bg-surface p-6">
              <h2 className="font-display text-[28px] leading-none">Order summary</h2>
              <div className="mt-5">
                <p className="mb-2 text-[12px] font-medium tracking-wide text-muted">Have a coupon?</p>
                <CouponBox />
              </div>
              <dl className="mt-5 flex flex-col gap-2.5 border-t border-line pt-5 text-[14px]">
                <div className="flex justify-between">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="tabular-nums">{money(cart.subtotal)}</dd>
                </div>
                {cart.discount > 0 && (
                  <div className="flex justify-between text-accent">
                    <dt>Discount {cart.coupon ? `(${cart.coupon.code})` : ''}</dt>
                    <dd className="tabular-nums">−{money(cart.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted">Shipping</dt>
                  <dd className="tabular-nums">{shipping === 0 ? 'Complimentary' : money(shipping)}</dd>
                </div>
                {cart.coupon && payable < cart.coupon.minSubtotal && (
                  <p className="text-[12px] text-[#a03325]">
                    Add {money(cart.coupon.minSubtotal - payable)} more to use {cart.coupon.code}.
                  </p>
                )}
                <div className="mt-1 flex justify-between border-t border-line pt-4 text-[18px] font-medium">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{money(total)}</dd>
                </div>
              </dl>
              <p className="mt-1.5 text-[12px] text-faint">
                {shipping === 0 ? 'Free shipping applied.' : `Add ${money(Math.max(0, settings.freeShippingAt - payable))} more for free shipping.`}
              </p>
              <Button size="lg" className="mt-5 w-full" onClick={() => navigate('/checkout')}>
                Proceed to Checkout
                <ArrowRight />
              </Button>
              <p className="mt-3 text-center text-[11.5px] text-faint">Secure checkout · Cash on Delivery available · Easy 7-day returns</p>
            </div>
          </aside>
        </div>
      )}
    </Container>
  )
}
