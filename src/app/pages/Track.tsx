import { Check, PackageSearch } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'

import type { Order, OrderStatus } from '../../shared/types'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { errorMessage, formatDate, formatDateTime, money } from '../lib/format'
import { useSeo } from '../lib/seo'
import { ProductPlaceholder } from '../components/Placeholder'
import { Button, Container, Field, StatusPill, inputClass } from '../components/ui'

interface TrackedOrder {
  id: string
  status: OrderStatus
  paymentMethod: Order['paymentMethod']
  paymentStatus: Order['paymentStatus']
  history: Order['history']
  items: Order['items']
  subtotal: number
  discount: number
  shipping: number
  total: number
  createdAt: number
  updatedAt: number
  name: string
  city: string
  state: string
}

const STEPS: { key: OrderStatus; label: string; note: string }[] = [
  { key: 'placed', label: 'Order placed', note: 'We have received your order.' },
  { key: 'confirmed', label: 'Confirmed', note: 'Your pieces are being checked.' },
  { key: 'packed', label: 'Packed', note: 'Wrapped with care in our studio.' },
  { key: 'shipped', label: 'Shipped', note: 'On its way to you.' },
  { key: 'delivered', label: 'Delivered', note: 'Enjoy your drape.' },
]

export function Track() {
  const [params, setParams] = useSearchParams()
  const [id, setId] = useState(params.get('id') ?? '')
  const [contact, setContact] = useState(params.get('contact') ?? '')
  const [order, setOrder] = useState<TrackedOrder | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  useSeo('Track Your Order')

  const track = useCallback(async (orderId: string, contactValue: string) => {
    if (!orderId.trim() || !contactValue.trim()) {
      setError('Enter both your order ID and the email or phone used at checkout.')
      return
    }
    setLoading(true)
    setError('')
    setOrder(null)
    try {
      const res = await api<{ order: TrackedOrder }>(`/api/orders/track?id=${encodeURIComponent(orderId.trim())}&contact=${encodeURIComponent(contactValue.trim())}`)
      setOrder(res.order)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const pId = params.get('id')
    const pContact = params.get('contact')
    if (pId && pContact) void track(pId, pContact)
    // Run once for prefilled links.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function submit(e: FormEvent) {
    e.preventDefault()
    const next = new URLSearchParams()
    if (id.trim()) next.set('id', id.trim())
    if (contact.trim()) next.set('contact', contact.trim())
    setParams(next, { replace: true })
    void track(id, contact)
  }

  const cancelled = order?.status === 'cancelled'
  const currentIndex = order ? STEPS.findIndex((s) => s.key === order.status) : -1

  return (
    <Container className="pt-8 sm:pt-12">
      <div className="mx-auto max-w-2xl">
        <p className="eyebrow text-accent">Order Tracking</p>
        <h1 className="font-display mt-3 text-[36px] leading-none sm:text-[48px]">Track your order</h1>
        <p className="mt-4 text-[14px] leading-relaxed text-muted">Enter your order ID (for example HOTS-XXXXXX) and the email address or phone number you used at checkout.</p>

        <form onSubmit={submit} className="mt-7 grid gap-4 rounded-card border border-line bg-surface p-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Order ID">
            <input value={id} onChange={(e) => setId(e.target.value.toUpperCase())} placeholder="HOTS-XXXXXX" className={cx(inputClass, 'uppercase placeholder:normal-case')} />
          </Field>
          <Field label="Email or phone">
            <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="you@example.com" className={inputClass} />
          </Field>
          <Button type="submit" loading={loading} className="h-12 sm:mb-[1px]">
            Track
          </Button>
          {error && <p className="text-[13px] text-[#a03325] sm:col-span-3">{error}</p>}
        </form>

        {order && (
          <div className="mt-8 rounded-card border border-line bg-surface p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
              <div>
                <p className="eyebrow text-muted">Order</p>
                <p className="font-display mt-1.5 text-[28px] leading-none tracking-wide">{order.id}</p>
                <p className="mt-1.5 text-[12.5px] text-muted">Placed on {formatDate(order.createdAt)}</p>
              </div>
              <StatusPill status={order.status} />
            </div>

            {order.status === 'delivered' && <ReturnForm orderId={order.id} />}

            {cancelled ? (
              <p className="mt-5 rounded-control bg-[#f8e7e2] px-4 py-3 text-[13.5px] text-[#8f2f20]">This order was cancelled. If you have any questions, please contact us.</p>
            ) : (
              <ol className="mt-6 flex flex-col gap-0">
                {STEPS.map((step, i) => {
                  const done = i <= currentIndex
                  const event = [...order.history].reverse().find((h) => h.status === step.key)
                  return (
                    <li key={step.key} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <span className={cx('grid size-8 shrink-0 place-items-center rounded-full border text-[12px] font-medium', done ? 'border-ink bg-ink text-ivory' : 'border-line-strong text-faint')}>
                          {done ? <Check className="size-4" /> : i + 1}
                        </span>
                        {i < STEPS.length - 1 && <span className={cx('my-1 w-px flex-1', i < currentIndex ? 'bg-ink' : 'bg-line')} style={{ minHeight: 26 }} />}
                      </div>
                      <div className="pb-6">
                        <p className={cx('text-[14px] font-medium', !done && 'text-faint')}>{step.label}</p>
                        <p className={cx('mt-0.5 text-[12.5px]', done ? 'text-muted' : 'text-faint')}>{step.note}</p>
                        {event && <p className="mt-1 text-[11.5px] text-faint">{formatDateTime(event.at)}</p>}
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}

            <div className="mt-2 border-t border-line pt-5">
              <p className="eyebrow text-muted">Items</p>
              <ul className="mt-3 flex flex-col gap-3">
                {order.items.map((item, i) => (
                  <li key={`${item.slug}-${i}`} className="flex items-center gap-3.5">
                    <span className="image-frame block size-14 shrink-0 overflow-hidden rounded-[9px]">
                      {item.image ? <img src={item.image} alt="" className="size-full object-cover" /> : <ProductPlaceholder name={item.name} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{item.name}</span>
                      <span className="block text-[12px] text-muted">
                        {[item.color, item.size].filter(Boolean).join(' · ')} · Qty {item.qty}
                      </span>
                    </span>
                    <span className="text-[13.5px] tabular-nums">{money(item.price * item.qty)}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-5 flex flex-col gap-2 border-t border-line pt-4 text-[13.5px]">
                <div className="flex justify-between">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="tabular-nums">{money(order.subtotal)}</dd>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-accent">
                    <dt>Discount</dt>
                    <dd className="tabular-nums">−{money(order.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted">Shipping</dt>
                  <dd className="tabular-nums">{order.shipping === 0 ? 'Complimentary' : money(order.shipping)}</dd>
                </div>
                <div className="flex justify-between border-t border-line pt-3 text-[16px] font-medium">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{money(order.total)}</dd>
                </div>
                <div className="flex justify-between text-[12.5px] text-muted">
                  <dt>Payment</dt>
                  <dd>{order.paymentMethod === 'cod' ? 'Cash on Delivery' : order.paymentStatus === 'paid' ? 'Paid online' : 'Online payment pending'}</dd>
                </div>
                <div className="flex justify-between text-[12.5px] text-muted">
                  <dt>Delivering to</dt>
                  <dd>
                    {order.name}, {order.city}, {order.state}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        )}

        {!order && !error && (
          <div className="mt-10 flex items-center gap-3 text-[13.5px] text-muted">
            <PackageSearch className="size-5 text-accent" strokeWidth={1.5} /> Your order updates will appear here once you track an order.
          </div>
        )}
      </div>
    </Container>
  )
}

function ReturnForm({ orderId }: { orderId: string }) {
  const [f, setF] = useState({ contact: '', type: 'return', reason: '' })
  const [msg, setMsg] = useState('')
  const input = 'h-12 w-full border border-line bg-transparent px-4 text-[16px]'
  return (
    <form
      className="mt-5 grid gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        api('/api/returns', { method: 'POST', json: { id: orderId, ...f } })
          .then(() => setMsg('Request sent. We will contact you.'))
          .catch((err) => setMsg(errorMessage(err)))
      }}
    >
      <p className="text-[14px] font-medium">Return or exchange (within 7 days)</p>
      <select className={input} aria-label="Request type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
        <option value="return">Return</option>
        <option value="exchange">Exchange</option>
      </select>
      <input className={input} required placeholder="Email or phone used at checkout" aria-label="Email or phone" value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} />
      <input className={input} required placeholder="Reason" aria-label="Reason" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
      <Button type="submit">Send request</Button>
      {msg && <p role="status" className="text-[13px]">{msg}</p>}
    </form>
  )
}
