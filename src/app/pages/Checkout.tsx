import { Check, Lock, ShieldCheck } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'

import { api } from '../lib/api'
import { shippingFor, useCart } from '../lib/cart'
import { cx } from '../lib/cx'
import { errorMessage, money } from '../lib/format'
import { useSeo } from '../lib/seo'
import { useStore } from '../lib/store'
import { CouponBox } from '../components/CouponBox'
import { ProductImage } from '../components/Placeholder'
import { Button, ButtonLink, Container, Field, inputClass } from '../components/ui'

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void }
  }
}

interface RazorpayCheckout {
  keyId: string
  orderId: string
  amount: number
  currency: string
  name: string
  description: string
}

function loadScript(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve(true)
    const script = document.createElement('script')
    script.src = src
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

async function openRazorpayCheckout(rzp: RazorpayCheckout, prefill: { name: string; email: string; contact: string }): Promise<{ razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string } | null> {
  const loaded = await loadScript('https://checkout.razorpay.com/v1/checkout.js')
  if (!loaded || !window.Razorpay) throw new Error('Could not load the Razorpay checkout. Please try Cash on Delivery or try again.')
  const Razorpay = window.Razorpay
  return new Promise((resolve) => {
    const instance = new Razorpay({
      key: rzp.keyId,
      amount: rzp.amount,
      currency: rzp.currency,
      name: rzp.name,
      description: rzp.description,
      order_id: rzp.orderId,
      prefill,
      theme: { color: '#1b1712' },
      handler: (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => resolve(response),
      modal: { ondismiss: () => resolve(null) },
    })
    instance.open()
  })
}

export function Checkout() {
  const { settings } = useStore()
  const cart = useCart()
  const navigate = useNavigate()
  useSeo('Checkout')

  const [config, setConfig] = useState<{ razorpay: boolean; cod: boolean } | null>(null)
  const [form, setForm] = useState({ email: '', name: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' })
  const [payment, setPayment] = useState<'cod' | 'razorpay'>('cod')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [placed, setPlaced] = useState(false)

  useEffect(() => {
    api<{ razorpay: boolean; cod: boolean }>('/api/config')
      .then((c) => {
        setConfig(c)
        setPayment(c.cod ? 'cod' : c.razorpay ? 'razorpay' : 'cod')
      })
      .catch(() => setConfig({ razorpay: false, cod: settings.codEnabled }))
  }, [settings.codEnabled])

  if (cart.items.length === 0 && !placed) return <Navigate to="/shop" replace />

  const payable = Math.max(0, cart.subtotal - cart.discount)
  const shipping = shippingFor(payable, settings.freeShippingAt, settings.shippingFee)
  const total = payable + shipping
  const canPayOnline = Boolean(config?.razorpay)
  const canCod = Boolean(config?.cod ?? settings.codEnabled)

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function validate(): string {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Enter a valid email address for order updates.'
    if (form.name.trim().length < 2) return 'Enter your full name.'
    if (!/^[+]?[0-9\s-]{8,16}$/.test(form.phone.trim())) return 'Enter a valid 10-digit phone number.'
    if (!form.line1.trim() || !form.city.trim() || !form.state.trim()) return 'Enter your complete delivery address.'
    if (!/^[1-9][0-9]{5}$/.test(form.pincode.trim())) return 'Enter a valid 6-digit PIN code.'
    return ''
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const problem = validate()
    if (problem) return setError(problem)
    setBusy(true)
    setError('')
    try {
      const res = await api<{ id: string; total: number; paymentMethod: 'cod' | 'razorpay'; razorpay: RazorpayCheckout | null }>('/api/orders', {
        method: 'POST',
        json: {
          email: form.email.trim(),
          name: form.name.trim(),
          phone: form.phone.trim(),
          address: { name: form.name.trim(), phone: form.phone.trim(), line1: form.line1.trim(), line2: form.line2.trim(), city: form.city.trim(), state: form.state.trim(), pincode: form.pincode.trim() },
          items: cart.items.map((i) => ({ slug: i.slug, color: i.color, size: i.size, qty: i.qty })),
          couponCode: cart.coupon?.code,
          paymentMethod: payment,
        },
      })
      const base = { id: res.id, email: form.email.trim(), total: res.total, paymentMethod: res.paymentMethod }
      if (res.paymentMethod === 'razorpay' && res.razorpay) {
        const verification = await openRazorpayCheckout(res.razorpay, { name: form.name, email: form.email, contact: form.phone })
        if (!verification) {
          setPlaced(true)
          cart.clear()
          navigate(`/order/${res.id}`, { state: { ...base, pendingPayment: true } })
          return
        }
        await api(`/api/orders/${encodeURIComponent(res.id)}/verify`, { method: 'POST', json: verification })
        setPlaced(true)
        cart.clear()
        navigate(`/order/${res.id}`, { state: { ...base, paid: true } })
        return
      }
      setPlaced(true)
      cart.clear()
      navigate(`/order/${res.id}`, { state: base })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Container className="pt-8 sm:pt-12">
      <p className="eyebrow text-accent">Secure Checkout</p>
      <h1 className="font-display mt-3 text-[36px] leading-none sm:text-[48px]">Checkout</h1>

      <form onSubmit={submit} className="mt-8 grid gap-10 lg:grid-cols-[1fr_420px] lg:gap-16" noValidate>
        <div className="flex flex-col gap-10">
          <section>
            <h2 className="font-display text-[28px] leading-none">Contact</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Email address" className="sm:col-span-2">
                <input type="email" autoComplete="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" className={inputClass} />
              </Field>
              <Field label="Full name">
                <input autoComplete="name" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Ananya Sharma" className={inputClass} />
              </Field>
              <Field label="Phone number">
                <input type="tel" autoComplete="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+91 98765 43210" className={inputClass} />
              </Field>
            </div>
          </section>

          <section>
            <h2 className="font-display text-[28px] leading-none">Shipping address</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Flat / house no., building, street" className="sm:col-span-2">
                <input autoComplete="address-line1" value={form.line1} onChange={(e) => set('line1', e.target.value)} placeholder="B-14, Shanti Niketan" className={inputClass} />
              </Field>
              <Field label="Area, landmark (optional)" className="sm:col-span-2">
                <input autoComplete="address-line2" value={form.line2} onChange={(e) => set('line2', e.target.value)} placeholder="Near Central Park" className={inputClass} />
              </Field>
              <Field label="City">
                <input autoComplete="address-level2" value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="Jaipur" className={inputClass} />
              </Field>
              <Field label="State">
                <input autoComplete="address-level1" value={form.state} onChange={(e) => set('state', e.target.value)} placeholder="Rajasthan" className={inputClass} />
              </Field>
              <Field label="PIN code">
                <input inputMode="numeric" autoComplete="postal-code" maxLength={6} value={form.pincode} onChange={(e) => set('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="302001" className={inputClass} />
              </Field>
            </div>
            <p className="mt-3 rounded-control bg-surface px-4 py-3 text-[12.5px] text-muted">
              Delivery estimate: {form.pincode.length === 6 ? '3–7 working days from dispatch' : 'enter your PIN code to check'} · Dispatched within 2 working days.
            </p>
          </section>

          <section>
            <h2 className="font-display text-[28px] leading-none">Payment</h2>
            <div className="mt-5 flex flex-col gap-2.5">
              <label className={cx('flex cursor-pointer items-start gap-3 rounded-card border p-4 transition-colors', payment === 'cod' ? 'border-ink bg-surface' : 'border-line', !canCod && 'cursor-not-allowed opacity-55')}>
                <input type="radio" name="payment" checked={payment === 'cod'} disabled={!canCod} onChange={() => setPayment('cod')} className="mt-1 accent-[#1b1712]" />
                <span>
                  <span className="block text-[14px] font-medium">Cash on Delivery</span>
                  <span className="mt-0.5 block text-[12.5px] text-muted">{canCod ? 'Pay in cash or UPI when your order arrives.' : 'Currently unavailable.'}</span>
                </span>
              </label>
              <label className={cx('flex cursor-pointer items-start gap-3 rounded-card border p-4 transition-colors', payment === 'razorpay' ? 'border-ink bg-surface' : 'border-line', !canPayOnline && 'cursor-not-allowed opacity-55')}>
                <input type="radio" name="payment" checked={payment === 'razorpay'} disabled={!canPayOnline} onChange={() => setPayment('razorpay')} className="mt-1 accent-[#1b1712]" />
                <span>
                  <span className="block text-[14px] font-medium">Pay online — UPI, cards, netbanking</span>
                  <span className="mt-0.5 block text-[12.5px] text-muted">{canPayOnline ? 'Secured by Razorpay. You will be redirected to complete payment.' : 'Razorpay is ready to switch on — add your Razorpay keys in the server settings to enable it.'}</span>
                </span>
              </label>
            </div>
            {error && (
              <p role="alert" className="mt-4 rounded-control bg-[#f8e7e2] px-4 py-3 text-[13px] text-[#8f2f20]">
                {error}
              </p>
            )}
            <p className="mt-4 flex items-center gap-2 text-[12px] text-faint">
              <Lock className="size-3.5" /> Payments are processed securely. HOTS never stores your card details.
            </p>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-card border border-line bg-surface p-6">
            <h2 className="font-display text-[28px] leading-none">Order summary</h2>
            <ul className="mt-4 divide-y divide-line">
              {cart.items.map((item) => (
                <li key={item.key} className="flex items-center gap-3.5 py-3">
                  <span className="image-frame relative size-16 shrink-0 overflow-hidden rounded-[9px]">
                    <ProductImage product={item.product} />
                    <span className="absolute -right-0 -top-0 grid min-w-[22px] place-items-center rounded-bl-[9px] bg-ink px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-ivory">{item.qty}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="font-display block truncate text-[19px] leading-tight">{item.product.name}</span>
                    <span className="block text-[12px] text-muted">{[item.color, item.size].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="text-[14px] tabular-nums">{money(item.product.price * item.qty)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 border-t border-line pt-4">
              <CouponBox />
            </div>
            <dl className="mt-5 flex flex-col gap-2.5 border-t border-line pt-4 text-[14px]">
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
              <div className="mt-1 flex justify-between border-t border-line pt-4 text-[18px] font-medium">
                <dt>Total</dt>
                <dd className="tabular-nums">{money(total)}</dd>
              </div>
            </dl>
            <Button type="submit" size="lg" loading={busy} className="mt-5 w-full">
              {payment === 'razorpay' ? `Pay ${money(total)} securely` : `Place order · ${money(total)}`}
            </Button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11.5px] text-faint">
              <ShieldCheck className="size-3.5" /> 100% purchase protection · Easy 7-day returns
            </p>
          </div>
        </aside>
      </form>
    </Container>
  )
}

export function OrderConfirmed() {
  const params = useParams()
  const { state } = useLocation() as { state?: { id?: string; email?: string; total?: number; paid?: boolean; pendingPayment?: boolean; paymentMethod?: string } }
  const { settings } = useStore()
  useSeo('Order Confirmed')
  const orderId = state?.id ?? params.id ?? ''

  if (!orderId) return <Navigate to="/" replace />
  const trackHref = state?.email ? `/track?id=${encodeURIComponent(orderId)}&contact=${encodeURIComponent(state.email)}` : '/track'

  return (
    <Container className="pt-14 sm:pt-20">
      <div className="mx-auto max-w-lg text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-ink text-ivory">
          <Check className="size-7" strokeWidth={1.6} />
        </span>
        <p className="eyebrow mt-7 text-accent">{state?.pendingPayment ? 'Payment pending' : 'Order confirmed'}</p>
        <h1 className="font-display mt-3 text-balance text-[38px] leading-[0.98] sm:text-[48px]">{state?.pendingPayment ? 'Your order is reserved' : 'Thank you for choosing HOTS'}</h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          {state?.pendingPayment
            ? 'We have saved your order, but the online payment was not completed. Our team will reach out, or you can contact us to pay and confirm.'
            : `Your order ${orderId} is confirmed. A confirmation has been sent to ${state?.email ?? 'your email'}.`}
        </p>
        <div className="mt-8 rounded-card border border-line bg-surface p-6 text-left">
          <dl className="flex flex-col gap-2.5 text-[14px]">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Order ID</dt>
              <dd className="font-medium tracking-wide">{orderId}</dd>
            </div>
            {state?.total !== undefined && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Order total</dt>
                <dd className="font-medium tabular-nums">{money(state.total)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Payment</dt>
              <dd className="font-medium">{state?.paid ? 'Paid online' : state?.paymentMethod === 'razorpay' ? 'Online payment pending' : 'Cash on Delivery'}</dd>
            </div>
          </dl>
        </div>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink to={trackHref}>
            Track your order
          </ButtonLink>
          <ButtonLink to="/shop" variant="secondary">
            Continue shopping
          </ButtonLink>
        </div>
        <p className="mt-10 text-[12.5px] text-faint">
          Questions? Write to <a href={`mailto:${settings.contactEmail}`} className="text-muted underline underline-offset-4">{settings.contactEmail}</a>
        </p>
      </div>
    </Container>
  )
}
