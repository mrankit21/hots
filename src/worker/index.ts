import { uploadToImageKit } from './imagekit.js'
import { deliveryDate, notifyOrder, sendEmail } from './integrations.js'
import { HOME_SECTIONS, SLOTS } from '../shared/types.js'
import { Hono, type Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { bodyLimit } from 'hono/body-limit'

import type { Db } from 'mongodb'

import { isAdminRequest, login, logoutCookie } from './adminAuth.js'
import type { Env } from './env.js'
import type { Coupon, Order, OrderItem, OrderStatus, Product, Settings } from '../shared/types.js'
import { ORDER_STATUSES } from '../shared/types.js'
import { safeMessage } from './mongo.js'
import { MAX_VIDEO_BYTES, videoType } from './media.js'
import * as catalogue from './store/catalogue.js'
import * as commerce from './store/commerce.js'
import { openStore } from './store/core.js'
import { requestUrl, validSlug } from './util.js'
import { firstPhoto } from '../shared/media.js'

type Ctx = Context<{ Bindings: Env }>
const app = new Hono<{ Bindings: Env }>()

/** Opens MongoDB (connection, indexes, first-run data) for this request. */
const getDb = (c: Ctx): Promise<Db> => openStore(c.env)

// Secrets come from environment variables. Values passed in explicitly (tests) win.
app.use('*', async (c, next) => {
  c.env = { ...(typeof process !== 'undefined' ? (process.env as Env) : {}), ...(c.env ?? {}) } as Env
  // Without a built-in file server (Vercel), page templates come from the site's own /index.html.
  c.env.ASSETS ??= { fetch: (req) => fetch(new URL('/index.html', requestUrl(req))) }
  return next()
})

/* ------------------------------ middleware ------------------------------ */

app.use('/api/admin/images', bodyLimit({ maxSize: 4 * 1024 * 1024, onError: (c) => c.json({ error: 'Image is too large. Use an image under 3 MB.' }, 413) }))
const smallLimit = bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ error: 'Request is too large.' }, 413) })
// Website content (hero slides, testimonials) and Razorpay events are larger than form posts.
const mediumLimit = bodyLimit({ maxSize: 96 * 1024, onError: (c) => c.json({ error: 'Request is too large.' }, 413) })
app.use('/api/admin/videos', bodyLimit({ maxSize: MAX_VIDEO_BYTES, onError: (c) => c.json({ error: 'Video is too large. Use one under 25 MB.' }, 413) }))
app.use('/api/*', async (c, next) => {
  if (c.req.path === '/api/admin/images' || c.req.path === '/api/admin/videos') return next()
  const medium = c.req.path === '/api/admin/settings' || c.req.path === '/api/razorpay/webhook'
  return medium ? mediumLimit(c, next) : smallLimit(c, next)
})

/* ------------------------------ auth helpers ------------------------------ */

function sameOrigin(c: Ctx): boolean {
  const origin = c.req.header('origin')
  return Boolean(origin) && (origin === requestUrl(c.req.raw).origin || origin === c.env.APP_ORIGIN)
}

function noStore(c: Ctx, body: unknown, status: ContentfulStatusCode = 200) {
  return c.json(body, status, { 'Cache-Control': 'private, no-store' })
}

/** Signed-in customer (optionally creating the profile row). */
async function requireAdmin(c: Ctx, opts: { mutate?: boolean } = {}) {
  if (opts.mutate && !sameOrigin(c)) return { error: c.json({ error: 'Request blocked: cross-site request.' }, 403) } as const
  if (!(await isAdminRequest(c.req.raw, c.env.ADMIN_PASSWORD))) return { error: c.json({ error: 'Sign in required.' }, 401) } as const
  return { role: 'owner' } as const
}

/* ------------------------------ small helpers ------------------------------ */

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function str(v: unknown, max = 5000): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

function int(v: unknown, fallback = 0): number {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : fallback
}

function strList(v: unknown, max = 20): string[] {
  if (!Array.isArray(v)) return []
  return v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim().slice(0, 80)).slice(0, max)
}

/** Upload links, same positions as sent (an empty string keeps a slot empty). Not cut to 80 characters like names are. */
function urlSlots(v: unknown, max: number): string[] {
  if (!Array.isArray(v)) return []
  return v.slice(0, max).map((x) => (typeof x === 'string' ? x.trim().slice(0, 400) : ''))
}

const MEDIA_LINK = /^(\/videos\/|\/images\/|\/api\/images\/|\/api\/videos\/|https:\/\/)/
const mediaOk = (v: string) => !v || MEDIA_LINK.test(v)

function emailOk(v: unknown): v is string {
  return typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) && v.length <= 200
}

function phoneOk(v: unknown): v is string {
  return typeof v === 'string' && /^[+]?[0-9\s-]{8,16}$/.test(v.trim())
}

function pincodeOk(v: unknown): v is string {
  return typeof v === 'string' && /^[1-9][0-9]{5}$/.test(v.trim())
}

function couponDiscount(coupon: Coupon, subtotal: number): number {
  if (coupon.type === 'percent') return Math.min(subtotal, Math.round((subtotal * coupon.value) / 100))
  return Math.min(subtotal, Math.max(0, coupon.value))
}

function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

async function hmacHex(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data))
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('')
}

function smtpSafe(v: string) {
  return v.trim()
}

/* ------------------------------ health & storefront data ------------------------------ */

app.get('/api/health', async (c) => {
  // ?db=1 also checks the database connection (it never returns connection details).
  if (c.req.query('db') !== '1') return c.json({ ok: true })
  try {
    await (await getDb(c)).command({ ping: 1 })
    return c.json({ ok: true, database: 'connected' })
  } catch {
    return c.json({ ok: false, database: 'unreachable' }, 503)
  }
})

/** Releases stock held by abandoned online payments. Called by the hosting cron job. */
app.get('/api/cron/expire', async (c) => {
  const secret = c.env.CRON_SECRET
  if (!secret || c.req.header('authorization') !== `Bearer ${secret}`) return c.json({ error: 'Not allowed.' }, 401)
  return c.json({ expired: await commerce.expirePendingOrders(await getDb(c)) })
})

app.get('/api/store', async (c) => {
  const db = await getDb(c)
  const [settings, categories, products] = await Promise.all([catalogue.loadSettings(db), catalogue.listCategories(db), catalogue.listProducts(db)])
  return c.json({ settings, categories, products })
})

app.get('/api/config', async (c) => {
  const settings = await catalogue.loadSettings(await getDb(c))
  const razorpay = Boolean(settings.razorpayEnabled && c.env.RAZORPAY_KEY_ID && c.env.RAZORPAY_KEY_SECRET)
  return c.json({ razorpay, cod: settings.codEnabled })
})

app.get('/api/images/:id', async (c) => {
  // Only used for photos saved to MongoDB when ImageKit is not set up.
  const row = await catalogue.getImage(await getDb(c), c.req.param('id'))
  if (!row) return c.json({ error: 'Image not found.' }, 404)
  try {
    const bytes = decodeBase64(row.data)
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
    return new Response(buffer, {
      headers: {
        'Content-Type': row.mime,
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return c.json({ error: 'Image could not be read.' }, 500)
  }
})

app.get('/api/products/:slug/reviews', async (c) => {
  return c.json({ reviews: await catalogue.listApprovedReviews(await getDb(c), c.req.param('slug')) })
})

app.post('/api/coupons/validate', async (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Request blocked: cross-site request.' }, 403)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const code = str(body?.code, 40)
  const subtotal = Math.max(0, int(body?.subtotal))
  if (!code) return c.json({ error: 'Enter a coupon code.' }, 400)
  const coupon = await catalogue.findCoupon(await getDb(c), code)
  if (!coupon || !coupon.active) return c.json({ error: 'This coupon code is not valid.' }, 400)
  if (coupon.expiresAt && coupon.expiresAt < Date.now()) return c.json({ error: 'This coupon has expired.' }, 400)
  if (subtotal < coupon.minSubtotal) return c.json({ error: `Add items worth ₹${coupon.minSubtotal.toLocaleString('en-IN')} or more to use this code.` }, 400)
  return c.json({ code: coupon.code, type: coupon.type, value: coupon.value, minSubtotal: coupon.minSubtotal, description: coupon.description ?? '', discount: couponDiscount(coupon, subtotal) })
})

app.post('/api/newsletter', async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!emailOk(body?.email)) return c.json({ error: 'Enter a valid email address.' }, 400)
  await catalogue.addSubscriber(await getDb(c), body.email.trim().toLowerCase())
  return c.json({ ok: true })
})

/* The HOTS Circle: welcome-popup sign-ups (name, mobile, optional email). */
app.post('/api/circle', async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const name = str(body?.name, 80)
  const phone = str(body?.phone, 24)
  const email = str(body?.email, 200).toLowerCase()
  if (name.length < 2) return c.json({ error: 'Please enter your name.' }, 400)
  if (!phoneOk(phone) || phone.replace(/\D/g, '').length < 8) return c.json({ error: 'Enter a valid mobile number.' }, 400)
  if (email && !emailOk(email)) return c.json({ error: 'Enter a valid email address.' }, 400)
  await catalogue.addCircleMember(await getDb(c), { name, phone, email })
  return c.json({ ok: true })
})

/* ------------------------------ orders ------------------------------ */

interface IncomingItem {
  slug: string
  qty: number
  color?: string
  size?: string
}

app.post('/api/orders', async (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Request blocked: cross-site request.' }, 403)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!isObject(body)) return c.json({ error: 'Check the order details and try again.' }, 400)

  // Legacy malformed-input checks (email first so simple probes fail fast).
  if (!emailOk(body.email)) return c.json({ error: 'Enter a valid email address.' }, 400)
  const rawItems = Array.isArray(body.items) ? body.items : null
  if (!rawItems || rawItems.length === 0 || rawItems.length > 50) return c.json({ error: 'Your bag is empty or has too many items.' }, 400)
  const items: IncomingItem[] = []
  for (const raw of rawItems) {
    if (!isObject(raw)) return c.json({ error: 'Check the items in your bag.' }, 400)
    const slug = str(raw.slug ?? raw.id, 90)
    const qty = int(raw.qty ?? raw.quantity, 0)
    if (!slug || qty < 1 || qty > 10) return c.json({ error: 'Check the items in your bag.' }, 400)
    items.push({ slug, qty, color: str(raw.color, 60) || undefined, size: str(raw.size, 20) || undefined })
  }

  const name = str(body.name, 120)
  const phone = str(body.phone, 20)
  const addr = isObject(body.address) ? body.address : {}
  const address = {
    name: str(addr.name ?? name, 120),
    phone: str(addr.phone ?? phone, 20),
    line1: str(addr.line1, 200),
    line2: str(addr.line2, 200),
    city: str(addr.city, 100),
    state: str(addr.state, 100),
    pincode: str(addr.pincode, 10),
  }
  if (name.length < 2) return c.json({ error: 'Enter your full name.' }, 400)
  if (!phoneOk(phone)) return c.json({ error: 'Enter a valid phone number.' }, 400)
  if (!address.line1 || !address.city || !address.state || !pincodeOk(address.pincode)) return c.json({ error: 'Enter a complete delivery address with a valid 6-digit PIN code.' }, 400)
  const paymentMethod = body.paymentMethod === 'razorpay' ? 'razorpay' : 'cod'

  const db = await getDb(c)
  const settings = await catalogue.loadSettings(db)
  if (paymentMethod === 'cod' && !settings.codEnabled) return c.json({ error: 'Cash on Delivery is not available right now.' }, 400)

  // Load products and check stock.
  await commerce.expirePendingOrders(db)
  const productRows: Product[] = []
  for (const item of items) {
    const product = await catalogue.getProduct(db, item.slug)
    if (!product) return c.json({ error: 'One of the items in your bag is no longer available.' }, 400)
    if (product.stock < item.qty) return c.json({ error: `${product.name} has only ${product.stock} left in stock.` }, 409)
    if (item.size && product.sizes.length && !product.sizes.includes(item.size)) return c.json({ error: `Size ${item.size} is not available for ${product.name}.` }, 400)
    productRows.push(product)
  }

  const orderItems: OrderItem[] = items.map((item, i) => {
    const product = productRows[i]
    const chosenColor = item.color && product.colors.some((col) => col.name === item.color) ? item.color : product.colors[0]?.name
    return {
      slug: product.slug,
      name: product.name,
      image: firstPhoto(product.images),
      price: product.price,
      color: chosenColor,
      size: item.size,
      qty: item.qty,
    }
  })
  const subtotal = orderItems.reduce((n, it) => n + it.price * it.qty, 0)

  let discount = 0
  let couponCode: string | null = null
  const rawCoupon = str(body.couponCode, 40).toUpperCase()
  if (rawCoupon) {
    const coupon = await catalogue.findCoupon(db, rawCoupon)
    if (!coupon || !coupon.active) return c.json({ error: 'This coupon code is not valid.' }, 400)
    if (coupon.expiresAt && coupon.expiresAt < Date.now()) return c.json({ error: 'This coupon has expired.' }, 400)
    if (subtotal < coupon.minSubtotal) return c.json({ error: 'Your order does not meet the minimum for this coupon.' }, 400)
    discount = couponDiscount(coupon, subtotal)
    couponCode = coupon.code
  }
  const shipping = subtotal - discount >= settings.freeShippingAt ? 0 : settings.shippingFee
  const total = subtotal - discount + shipping

  // Payment: Razorpay if configured, otherwise COD.
  let razorpayOrder: { id: string } | null = null
  if (paymentMethod === 'razorpay') {
    if (!settings.razorpayEnabled || !c.env.RAZORPAY_KEY_ID || !c.env.RAZORPAY_KEY_SECRET) return c.json({ error: 'Online payment is not set up yet. Please choose Cash on Delivery.' }, 400)
    const orderId = `HOTS-${Date.now().toString(36).toUpperCase().slice(-6)}`
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Basic ' + btoa(`${c.env.RAZORPAY_KEY_ID}:${c.env.RAZORPAY_KEY_SECRET}`),
      },
      body: JSON.stringify({ amount: total * 100, currency: 'INR', receipt: orderId, notes: { name, email: body.email } }),
    }).catch(() => null)
    if (!res || !res.ok) return c.json({ error: 'Could not start online payment. Please try Cash on Delivery or try again.' }, 502)
    razorpayOrder = (await res.json()) as { id: string }
  }

  const now = Date.now()
  const id = `HOTS-${now.toString(36).toUpperCase().slice(-6)}${Math.random().toString(36).slice(2, 4).toUpperCase()}`
  const status: OrderStatus = 'placed'
  const paymentStatus: Order['paymentStatus'] = paymentMethod === 'cod' ? 'cod' : 'pending'
  const history = [{ status, at: now }]

  // Reserves stock, saves the order and counts the coupon; undoes everything if an item just sold out.
  const placed = await commerce.placeOrder(db, {
    id,
    email: body.email.trim().toLowerCase(),
    phone,
    name,
    address,
    items: orderItems,
    subtotal,
    discount,
    shipping,
    total,
    couponCode,
    paymentMethod,
    paymentStatus,
    status,
    history,
    razorpayOrderId: razorpayOrder?.id ?? null,
    createdAt: now,
  })
  if (!placed) return c.json({ error: 'One of the items in your bag just went out of stock. Please review your bag.' }, 409)

  if (paymentMethod === 'cod') await notifyOrder(c.env, id)

  return c.json({
    id,
    total,
    paymentMethod,
    razorpay:
      razorpayOrder && c.env.RAZORPAY_KEY_ID
        ? { keyId: c.env.RAZORPAY_KEY_ID, orderId: razorpayOrder.id, amount: total * 100, currency: 'INR', name: 'HOTS — House of the Sarees', description: `Order ${id}` }
        : null,
  })
})

app.post('/api/orders/:id/verify', async (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Request blocked: cross-site request.' }, 403)
  const db = await getDb(c)
  const id = c.req.param('id')
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!isObject(body)) return c.json({ error: 'Missing payment details.' }, 400)
  const order = await commerce.getOrder(db, id)
  if (!order) return c.json({ error: 'Order not found.' }, 404)
  const razorpayOrderId = str(body.razorpay_order_id, 80)
  const paymentId = str(body.razorpay_payment_id, 80)
  const signature = str(body.razorpay_signature, 200)
  if (!c.env.RAZORPAY_KEY_SECRET || !razorpayOrderId || !paymentId || !signature) return c.json({ error: 'Payment could not be verified.' }, 400)
  // The signature must be for the Razorpay order created for THIS store order.
  const storedId = order.razorpayOrderId ?? ''
  if (!storedId || razorpayOrderId !== storedId) return c.json({ error: 'Payment does not belong to this order.' }, 400)
  const expected = await hmacHex(c.env.RAZORPAY_KEY_SECRET, `${storedId}|${paymentId}`)
  if (expected !== signature) return c.json({ error: 'Payment signature did not match.' }, 400)
  await commerce.markPaid(db, order.id)
  await notifyOrder(c.env, order.id)
  return c.json({ ok: true })
})

/** Razorpay → server. Confirms payments even if the customer closes the tab. */
app.post('/api/razorpay/webhook', async (c) => {
  const secret = c.env.RAZORPAY_WEBHOOK_SECRET
  if (!secret) return c.json({ error: 'Webhook is not configured.' }, 503)
  const raw = await c.req.text()
  if ((await hmacHex(secret, raw)) !== c.req.header('x-razorpay-signature')) return c.json({ error: 'Invalid signature.' }, 400)
  let event: { event?: string; payload?: { payment?: { entity?: { order_id?: string; status?: string; amount?: number; currency?: string } } } }
  try {
    event = JSON.parse(raw)
  } catch {
    return c.json({ error: 'Invalid payload.' }, 400)
  }
  const payment = event?.payload?.payment?.entity
  if ((event?.event === 'payment.captured' || event?.event === 'order.paid') && payment?.order_id && payment.status === 'captured') {
    const db = await getDb(c)
    const row = await commerce.findOrderByRazorpayId(db, payment.order_id)
    if (row && payment.currency === 'INR' && payment.amount === Number(row.total) * 100) {
      await commerce.markPaid(db, row.id)
      await notifyOrder(c.env, row.id)
    }
  }
  return c.json({ ok: true })
})

app.get('/api/orders/track', async (c) => {
  const id = str(c.req.query('id'), 40).toUpperCase()
  const contact = smtpSafe(str(c.req.query('contact'), 200)).toLowerCase()
  if (!id || !contact) return c.json({ error: 'Enter your order ID and the email or phone used at checkout.' }, 400)
  const found = await commerce.getOrder(await getDb(c), id)
  if (!found) return c.json({ error: 'We could not find an order with that ID.' }, 404)
  const order = commerce.publicOrder(found)
  const contactMatch = order.email.toLowerCase() === contact || order.phone.replace(/\s/g, '').toLowerCase() === contact.replace(/\s/g, '')
  if (!contactMatch) return c.json({ error: 'The email or phone does not match this order.' }, 404)
  return c.json({
    order: {
      id: order.id,
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      history: order.history,
      items: order.items,
      subtotal: order.subtotal,
      discount: order.discount,
      shipping: order.shipping,
      total: order.total,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      name: order.name,
      city: order.address.city,
      state: order.address.state,
    },
  })
})

/* ------------------------------ customer account ------------------------------ */

app.post('/api/reviews', async (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Request blocked: cross-site request.' }, 403)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!isObject(body)) return c.json({ error: 'Check your review and try again.' }, 400)
  const slug = str(body.slug, 90)
  const name = str(body.name, 80)
  const rating = int(body.rating, 0)
  const title = str(body.title, 120)
  const text = str(body.body, 1500)
  if (!slug || !name || rating < 1 || rating > 5 || text.length < 10) return c.json({ error: 'Add your name, a rating and a short review (at least 10 characters).' }, 400)
  const db = await getDb(c)
  if (!(await catalogue.getProduct(db, slug))) return c.json({ error: 'Product not found.' }, 404)
  // Guests can post, so cap the moderation queue per product to limit spam.
  if ((await catalogue.countPendingReviews(db, slug)) >= 20) return c.json({ error: 'Too many reviews are waiting for approval. Please try later.' }, 429)
  await catalogue.createReview(db, crypto.randomUUID(), { productSlug: slug, name, rating, title, body: text })
  return noStore(c, { ok: true, message: 'Thank you! Your review will appear after it is approved.' })
})

/* ------------------------------ admin ------------------------------ */

app.get('/api/admin/me', async (c) => noStore(c, { isAdmin: await isAdminRequest(c.req.raw, c.env.ADMIN_PASSWORD) }))

app.post('/api/admin/login', async (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Request blocked: cross-site request.' }, 403)
  const body = await c.req.json().catch(() => null)
  const res = await login(c.req.raw, str((body as { password?: unknown } | null)?.password, 200), c.env.ADMIN_PASSWORD, await getDb(c))
  if ('error' in res) return c.json({ error: res.error }, res.status)
  c.header('Set-Cookie', res.cookie)
  return noStore(c, { ok: true })
})

app.post('/api/admin/logout', (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Request blocked: cross-site request.' }, 403)
  c.header('Set-Cookie', logoutCookie(c.req.raw))
  return noStore(c, { ok: true })
})

app.get('/api/admin/launch-check', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  const e = c.env
  const db = await getDb(c)
  const s = await catalogue.loadSettings(db)
  const products = await catalogue.listProducts(db)
  const noPhoto = products.filter((p) => p.images.length === 0).length
  const key = e.RAZORPAY_KEY_ID ?? ''
  const checks = [
    { label: 'Every product has a photo', ok: products.length > 0 && noPhoto === 0, hint: `${noPhoto} products without photos` },
    { label: 'WhatsApp number saved', ok: Boolean(s.whatsappNumber), hint: 'Website content' },
    { label: 'Razorpay live key and webhook secret', ok: key.startsWith('rzp_live_') && Boolean(e.RAZORPAY_KEY_SECRET && e.RAZORPAY_WEBHOOK_SECRET), hint: key.startsWith('rzp_test_') ? 'Still on test key' : 'Server secrets' },
    { label: 'Order emails', ok: Boolean(e.RESEND_API_KEY && e.EMAIL_FROM && e.OWNER_EMAIL), hint: 'Resend secrets and OWNER_EMAIL' },
    { label: 'Shiprocket', ok: Boolean(e.SHIPROCKET_EMAIL && e.SHIPROCKET_PASSWORD && e.PICKUP_PINCODE), hint: 'Server secrets' },
    { label: 'Google Analytics ID', ok: Boolean(s.gaId), hint: 'Website content' },
  ]
  return noStore(c, { checks })
})

app.get('/api/admin/stats', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  return noStore(c, { stats: await commerce.dashboardStats(await getDb(c)) })
})

/* ----- admin: products ----- */

function parseProductBody(body: unknown): { value: Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'rating' | 'reviewCount'> } | { error: string } {
  if (!isObject(body)) return { error: 'Check the product details and try again.' }
  const name = str(body.name, 140)
  const slug = str(body.slug, 90).toLowerCase()
  const price = int(body.price, -1)
  const compareAtRaw = body.compareAt === null || body.compareAt === '' || body.compareAt === undefined ? null : int(body.compareAt, -1)
  const stock = int(body.stock, -1)
  const category = str(body.category, 60)
  if (name.length < 2) return { error: 'Enter a product name.' }
  if (!validSlug(slug)) return { error: 'Slug must use lowercase letters, numbers and single hyphens.' }
  if (price < 1) return { error: 'Enter a price in rupees.' }
  if (compareAtRaw !== null && compareAtRaw <= price) return { error: 'Compare-at price must be higher than the sale price.' }
  if (stock < 0) return { error: 'Stock cannot be negative.' }
  if (!category) return { error: 'Choose a category.' }
  const rawImages = urlSlots(body.images, 8)
  const rawMobile = urlSlots(body.imagesMobile, 8)
  if ([...rawImages, ...rawMobile].some((src) => !mediaOk(src))) {
    return { error: 'Photos and videos must be uploaded from the admin.' }
  }
  // Keep each phone upload next to its laptop upload; a slot with only a phone file uses it for both.
  const slots = rawImages.map((laptop, i) => ({ laptop: laptop || rawMobile[i] || '', phone: laptop ? rawMobile[i] || '' : '' })).filter((x) => x.laptop)
  const images = slots.map((x) => x.laptop)
  const imagesMobile = slots.some((x) => x.phone) ? slots.map((x) => x.phone) : []
  const colorsRaw = Array.isArray(body.colors) ? body.colors : []
  const colors = colorsRaw
    .filter(isObject)
    .map((col) => ({ name: str(col.name, 40), hex: /^#[0-9a-fA-F]{6}$/.test(str(col.hex, 7)) ? str(col.hex, 7) : '#c2a36b' }))
    .filter((col) => col.name)
    .slice(0, 10)
  const badge = str(body.badge, 30) || null
  return {
    value: {
      slug,
      name,
      description: str(body.description, 4000),
      fabric: str(body.fabric, 160),
      weave: str(body.weave, 40),
      readyToShip: Boolean(body.readyToShip),
      care: str(body.care, 600),
      price,
      compareAt: compareAtRaw,
      category,
      collections: strList(body.collections, 10),
      occasions: strList(body.occasions, 8),
      colors,
      sizes: strList(body.sizes, 10).map((s) => s.toUpperCase()),
      images,
      imagesMobile,
      stock,
      badge,
      featured: Boolean(body.featured),
      isNew: Boolean(body.isNew),
      bestseller: Boolean(body.bestseller),
    },
  }
}

app.get('/api/admin/products', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  return noStore(c, { products: await catalogue.listProducts(await getDb(c)) })
})

app.post('/api/admin/products', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<unknown>().catch(() => null)
  const parsed = parseProductBody(body)
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const p = parsed.value
  const db = await getDb(c)
  if (!(await catalogue.createProduct(db, `prd-${crypto.randomUUID().slice(0, 8)}`, p))) return c.json({ error: 'A product with this slug already exists.' }, 409)
  return noStore(c, { product: await catalogue.getProduct(db, p.slug) }, 201)
})

app.put('/api/admin/products/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const db = await getDb(c)
  const id = c.req.param('id')
  if (!(await catalogue.productExists(db, id))) return c.json({ error: 'Product not found.' }, 404)
  const body = await c.req.json<unknown>().catch(() => null)
  const parsed = parseProductBody(body)
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const p = parsed.value
  if (await catalogue.productSlugTaken(db, p.slug, id)) return c.json({ error: 'Another product already uses this slug.' }, 409)
  const result = await catalogue.updateProduct(db, id, p)
  if (result === 'slug-taken') return c.json({ error: 'Another product already uses this slug.' }, 409)
  if (result === 'missing') return c.json({ error: 'Product not found.' }, 404)
  return noStore(c, { product: await catalogue.getProduct(db, p.slug) })
})

app.delete('/api/admin/products/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  if (!(await catalogue.deleteProduct(await getDb(c), c.req.param('id')))) return c.json({ error: 'Product not found.' }, 404)
  return noStore(c, { ok: true })
})

/* ----- admin: image upload ----- */

app.post('/api/admin/images', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const data = typeof body?.data === 'string' ? body.data : ''
  const match = /^data:(image\/(?:jpeg|png|webp|avif|gif));base64,([A-Za-z0-9+/=]+)$/.exec(data)
  if (!match) return c.json({ error: 'Upload a JPEG, PNG, WebP, AVIF or GIF image.' }, 400)
  const [, mime, b64] = match
  let bytes: Uint8Array
  try {
    bytes = decodeBase64(b64)
  } catch {
    return c.json({ error: 'The image file could not be read.' }, 400)
  }
  if (bytes.byteLength > 1_400_000) return c.json({ error: 'Image is too large after compression. Use an image under 1.4 MB.' }, 400)
  if (c.env.IMAGEKIT_PRIVATE_KEY) {
    const up = await uploadToImageKit(c.env.IMAGEKIT_PRIVATE_KEY, bytes, mime, 'images')
    return 'error' in up ? c.json({ error: up.error }, 502) : noStore(c, { url: up.url }, 201)
  }
  // No ImageKit key (local development): keep the photo in MongoDB.
  const id = crypto.randomUUID()
  await catalogue.saveImage(await getDb(c), id, mime, b64)
  return noStore(c, { url: `/api/images/${id}` }, 201)
})

app.post('/api/admin/videos', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  if (!c.env.IMAGEKIT_PRIVATE_KEY) return c.json({ error: 'Video upload needs ImageKit (IMAGEKIT_PRIVATE_KEY). Set it, or paste a video link instead.' }, 501)
  const bytes = new Uint8Array(await c.req.arrayBuffer())
  const type = videoType(bytes)
  if (!type) return c.json({ error: 'Upload an MP4 or WebM video.' }, 400)
  const up = await uploadToImageKit(c.env.IMAGEKIT_PRIVATE_KEY, bytes, type, 'videos')
  return 'error' in up ? c.json({ error: up.error }, 502) : noStore(c, { url: up.url }, 201)
})

/* ----- admin: categories ----- */

function parseCategoryBody(body: unknown) {
  if (!isObject(body)) return { error: 'Check the category details and try again.' } as const
  const name = str(body.name, 80)
  const slug = str(body.slug, 80).toLowerCase()
  if (name.length < 2) return { error: 'Enter a category name.' } as const
  if (!validSlug(slug)) return { error: 'Slug must use lowercase letters, numbers and single hyphens.' } as const
  const kind = body.kind === 'collection' ? 'collection' : 'category'
  const image = str(body.image, 400)
  const imageMobile = str(body.imageMobile, 400)
  if (!mediaOk(image) || !mediaOk(imageMobile)) return { error: 'The cover must be an uploaded photo or video.' } as const
  return { value: { name, slug, description: str(body.description, 1500), image, imageMobile, kind: kind as 'category' | 'collection', sort: int(body.sort, 0) } } as const
}

app.get('/api/admin/categories', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  return noStore(c, { categories: await catalogue.listCategories(await getDb(c)) })
})

app.post('/api/admin/categories', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const parsed = parseCategoryBody(await c.req.json<unknown>().catch(() => null))
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const v = parsed.value
  const id = `cat-${crypto.randomUUID().slice(0, 8)}`
  if (!(await catalogue.createCategory(await getDb(c), id, v))) return c.json({ error: 'A category with this slug already exists.' }, 409)
  return noStore(c, { id }, 201)
})

app.put('/api/admin/categories/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const parsed = parseCategoryBody(await c.req.json<unknown>().catch(() => null))
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const v = parsed.value
  const result = await catalogue.updateCategory(await getDb(c), c.req.param('id'), v)
  if (result === 'missing') return c.json({ error: 'Category not found.' }, 404)
  if (result === 'slug-taken') return c.json({ error: 'Another category already uses this slug.' }, 409)
  return noStore(c, { ok: true })
})

app.delete('/api/admin/categories/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  if (!(await catalogue.deleteCategory(await getDb(c), c.req.param('id')))) return c.json({ error: 'Category not found.' }, 404)
  return noStore(c, { ok: true })
})

/* ----- admin: orders & customers ----- */

app.get('/api/admin/orders', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  const db = await getDb(c)
  await commerce.expirePendingOrders(db)
  return noStore(c, { orders: await commerce.listOrders(db, 300) })
})

app.put('/api/admin/orders/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const status = str(body?.status, 20) as OrderStatus
  if (!ORDER_STATUSES.includes(status)) return c.json({ error: 'Choose a valid order status.' }, 400)
  const result = await commerce.changeOrderStatus(await getDb(c), c.req.param('id'), status)
  if ('error' in result) return result.error === 'missing' ? c.json({ error: 'Order not found.' }, 404) : c.json({ error: 'Not enough stock to reopen this order.' }, 409)
  return noStore(c, { order: result.order })
})

app.get('/api/admin/customers', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  return noStore(c, { customers: await commerce.listCustomers(await getDb(c)) })
})

/* ----- admin: coupons ----- */

function parseCouponBody(body: unknown) {
  if (!isObject(body)) return { error: 'Check the coupon details and try again.' } as const
  const code = str(body.code, 24).toUpperCase()
  const type = body.type === 'fixed' ? 'fixed' : 'percent'
  const value = int(body.value, 0)
  if (!/^[A-Z0-9]{3,24}$/.test(code)) return { error: 'Code must be 3–24 letters or numbers.' } as const
  if (value < 1) return { error: 'Enter a discount value.' } as const
  if (type === 'percent' && value > 90) return { error: 'Percentage discount cannot be more than 90%.' } as const
  const expiresAt = body.expiresAt ? new Date(String(body.expiresAt)).getTime() : null
  if (body.expiresAt && (expiresAt === null || Number.isNaN(expiresAt))) return { error: 'Enter a valid expiry date.' } as const
  return {
    value: { code, type: type as Coupon['type'], value, minSubtotal: Math.max(0, int(body.minSubtotal, 0)), active: Boolean(body.active), expiresAt: expiresAt && !Number.isNaN(expiresAt) ? expiresAt : null, description: str(body.description, 160) },
  } as const
}

app.get('/api/admin/coupons', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  return noStore(c, { coupons: await catalogue.listCoupons(await getDb(c)) })
})

app.post('/api/admin/coupons', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const parsed = parseCouponBody(await c.req.json<unknown>().catch(() => null))
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const v = parsed.value
  if (!(await catalogue.createCoupon(await getDb(c), v))) return c.json({ error: 'A coupon with this code already exists.' }, 409)
  return noStore(c, { ok: true }, 201)
})

app.put('/api/admin/coupons/:code', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const parsed = parseCouponBody(await c.req.json<unknown>().catch(() => null))
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const v = parsed.value
  const result = await catalogue.updateCoupon(await getDb(c), c.req.param('code').toUpperCase(), v)
  if (result === 'missing') return c.json({ error: 'Coupon not found.' }, 404)
  if (result === 'code-taken') return c.json({ error: 'Another coupon already uses this code.' }, 409)
  return noStore(c, { ok: true })
})

app.delete('/api/admin/coupons/:code', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  if (!(await catalogue.deleteCoupon(await getDb(c), c.req.param('code').toUpperCase()))) return c.json({ error: 'Coupon not found.' }, 404)
  return noStore(c, { ok: true })
})

/* ----- admin: reviews ----- */

app.get('/api/admin/reviews', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  return noStore(c, { reviews: await catalogue.listReviewsForAdmin(await getDb(c), 300) })
})

app.put('/api/admin/reviews/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const status = body?.status === 'approved' ? 'approved' : body?.status === 'pending' ? 'pending' : null
  if (!status) return c.json({ error: 'Choose approved or pending.' }, 400)
  if (!(await catalogue.setReviewStatus(await getDb(c), c.req.param('id'), status))) return c.json({ error: 'Review not found.' }, 404)
  return noStore(c, { ok: true })
})

app.delete('/api/admin/reviews/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  if (!(await catalogue.deleteReview(await getDb(c), c.req.param('id')))) return c.json({ error: 'Review not found.' }, 404)
  return noStore(c, { ok: true })
})

/* ----- admin: settings / website content ----- */

const SETTING_TEXT_KEYS: (keyof Settings)[] = [
  'brandName',
  'brandFullName',
  'tagline',
  'announcement',
  'heroEyebrow',
  'heroTitle',
  'heroTitleAccent',
  'heroText',
  'heroImage',
  'storyEyebrow',
  'storyTitle',
  'storyText',
  'storyImage',
  'bannerEyebrow',
  'bannerTitle',
  'bannerText',
  'bannerImage',
  'bannerImageMobile',
  'storyImageMobile',
  'featureEyebrow',
  'featureScript',
  'featureTitle',
  'featureText',
  'logoImage',
  'logoImageMobile',
  'logoHeaderMobile',
  'logoFooterMobile',
  'logoStoryMobile',
  'logoAboutMobile',
  'closingVideoMobile',
  'logoHeader',
  'logoFooter',
  'logoStory',
  'logoAbout',
  'closingVideo',
  'closingOpacity',
  'contactEmail',
  'contactPhone',
  'contactAddress',
  'whatsappNumber',
  'whatsappGroupLink',
  'popupImage',
  'popupImageMobile',
  'popupEyebrow',
  'popupTitle',
  'popupText',
  'popupButton',
  'instagram',
  'facebook',
]

app.get('/api/admin/settings', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  return noStore(c, { settings: await catalogue.loadSettings(await getDb(c)) })
})

app.put('/api/admin/settings', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!isObject(body)) return c.json({ error: 'Check the content and try again.' }, 400)
  const db = await getDb(c)
  const current = await catalogue.loadSettings(db)
  const next: Settings = { ...current }
  for (const key of SETTING_TEXT_KEYS) {
    if (key in body) {
      const value = str(body[key], key === 'storyText' || key === 'heroText' || key === 'bannerText' || key === 'featureText' ? 3000 : 400)
      if (/(Image|Video|Mobile)$/.test(key) || key.startsWith('logo')) {
        if (value && value !== 'none' && !mediaOk(value)) return c.json({ error: 'Use a file uploaded from the admin.' }, 400)
      }
      if (key === 'whatsappGroupLink' && value && !/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+/.test(value)) {
        return c.json({ error: 'The WhatsApp group link looks like https://chat.whatsapp.com/XXXXXXXX.' }, 400)
      }
      if (key === 'announcement' || key === 'brandName' || key === 'brandFullName') {
        if (!value) return c.json({ error: 'Brand name and announcement cannot be empty.' }, 400)
      }
      ;(next[key] as string) = value
    }
  }
  if ('popupEnabled' in body) next.popupEnabled = body.popupEnabled === true
  if ('shippingFee' in body) {
    const n = int(body.shippingFee, -1)
    if (n < 0 || n > 100000) return c.json({ error: 'Enter a valid shipping fee.' }, 400)
    next.shippingFee = n
  }
  if ('freeShippingAt' in body) {
    const n = int(body.freeShippingAt, -1)
    if (n < 0 || n > 10000000) return c.json({ error: 'Enter a valid free-shipping threshold.' }, 400)
    next.freeShippingAt = n
  }
  if ('codEnabled' in body) next.codEnabled = Boolean(body.codEnabled)
  if ('razorpayEnabled' in body) next.razorpayEnabled = Boolean(body.razorpayEnabled)
  if (next.whatsappNumber) {
    const digits = next.whatsappNumber.replace(/[\s+()-]/g, '')
    if (!/^\d{10,15}$/.test(digits)) return c.json({ error: 'Enter the WhatsApp number with country code, e.g. 91XXXXXXXXXX.' }, 400)
    next.whatsappNumber = digits.length === 10 ? `91${digits}` : digits
  }
  if ('hiddenSections' in body) {
    const hidden = strList(body.hiddenSections, 20)
    next.hiddenSections = HOME_SECTIONS.map((s) => s.id).filter((id) => hidden.includes(id))
  }
  const file = mediaOk
  if (Array.isArray(body.lookbook)) {
    const list = body.lookbook.filter(isObject).slice(0, 8).map((l) => ({ title: str(l.title, 80), text: str(l.text, 600), image: str(l.image, 400), imageMobile: str(l.imageMobile, 400), link: str(l.link, 300) }))
    if (list.some((l) => !l.title || !(l.image || l.imageMobile) || !file(l.image) || !file(l.imageMobile) || (l.link && !/^(\/(?![\/\\])|https:\/\/)/.test(l.link)))) return c.json({ error: 'Each chapter needs a title and a photo or video. Links start with / or https://.' }, 400)
    next.lookbook = list.map((l) => (l.image ? l : { ...l, image: l.imageMobile, imageMobile: '' }))
  }
  if (Array.isArray(body.stories)) {
    const list = body.stories.filter(isObject).slice(0, 8).map((t) => ({ name: str(t.name, 80), quote: str(t.quote, 300), videoSrc: str(t.videoSrc, 400), mobileVideoSrc: str(t.mobileVideoSrc, 400), poster: str(t.poster, 400), consent: t.consent === true }))
    if (list.some((t) => !t.name || !(t.videoSrc || t.mobileVideoSrc) || !t.consent || !file(t.videoSrc) || !file(t.mobileVideoSrc) || !file(t.poster))) return c.json({ error: 'Each story needs a name, a video or photo and the customer’s permission.' }, 400)
    next.stories = list.map((t) => (t.videoSrc ? t : { ...t, videoSrc: t.mobileVideoSrc, mobileVideoSrc: '' }))
  }
  if ('storyPhotos' in body || 'storyPhotosMobile' in body) {
    const laptop = urlSlots(body.storyPhotos, 4)
    const phone = urlSlots(body.storyPhotosMobile, 4)
    if ([...laptop, ...phone].some((v) => !file(v))) return c.json({ error: 'Store photos must be uploaded from the admin.' }, 400)
    const kept = laptop.map((l, i) => ({ l: l || phone[i] || '', p: l ? phone[i] || '' : '' })).filter((x) => x.l)
    next.storyPhotos = kept.map((x) => x.l)
    next.storyPhotosMobile = kept.some((x) => x.p) ? kept.map((x) => x.p) : []
  }
  if ('gaId' in body) {
    const v = str(body.gaId, 20)
    if (v && !/^G-[A-Z0-9]+$/.test(v)) return c.json({ error: 'A GA4 ID looks like G-XXXXXXX.' }, 400)
    next.gaId = v
  }
  if ('metaPixelId' in body) {
    const v = str(body.metaPixelId, 20)
    if (v && !/^\d{5,20}$/.test(v)) return c.json({ error: 'A Meta Pixel ID is numbers only.' }, 400)
    next.metaPixelId = v
  }
  if ('heroSlides' in body) {
    if (!Array.isArray(body.heroSlides) || body.heroSlides.length > 8) return c.json({ error: 'Add up to 8 hero slides.' }, 400)
    const media = mediaOk
    const slides = body.heroSlides.filter(isObject).map((h) => ({
      label: str(h.label, 80),
      title: str(h.title, 80),
      tagline: str(h.tagline, 160),
      ctaText: str(h.ctaText, 40),
      ctaLink: str(h.ctaLink, 300),
      videoSrc: str(h.videoSrc, 400),
      mobileVideoSrc: str(h.mobileVideoSrc, 400),
      poster: str(h.poster, 400),
      mobilePoster: str(h.mobilePoster, 400),
    }))
    for (const h of slides) {
      if (!h.title || !(h.poster || h.videoSrc) || !h.ctaText) return c.json({ error: 'Every slide needs a title, button text and a photo or video.' }, 400)
      if (!/^(\/(?![\/\\])|https:\/\/)/.test(h.ctaLink)) return c.json({ error: 'Slide links must start with / or https://.' }, 400)
      if (![h.videoSrc, h.mobileVideoSrc, h.poster, h.mobilePoster].every(media)) return c.json({ error: 'Slide photos and videos must be uploaded from the admin.' }, 400)
    }
    next.heroSlides = slides
  }
  if ('gallery' in body || 'galleryMobile' in body) {
    // Tiles keep their position (tile 3 stays tile 3), so empty slots stay empty.
    const laptop = urlSlots(body.gallery, 12)
    const phone = urlSlots(body.galleryMobile, 12)
    if ([...laptop, ...phone].some((v) => !file(v))) return c.json({ error: 'Gallery tiles must be uploaded from the admin.' }, 400)
    const n = Math.max(laptop.length, phone.length)
    const trim = (arr: string[]) => {
      const out = Array.from({ length: n }, (_, i) => arr[i] ?? '')
      while (out.length && !out[out.length - 1]) out.pop()
      return out
    }
    next.gallery = trim(laptop)
    next.galleryMobile = trim(phone)
  }
  if ('galleryPosts' in body) {
    if (!Array.isArray(body.galleryPosts)) return c.json({ error: 'Gallery posts must be a list.' }, 400)
    next.galleryPosts = body.galleryPosts.slice(0, 12).map((p) => {
      const o = isObject(p) ? p : {}
      return { title: str(o.title, 80), caption: str(o.caption, 600), date: str(o.date, 40) }
    })
  }
  if ('testimonials' in body) {
    if (!Array.isArray(body.testimonials)) return c.json({ error: 'Testimonials must be a list.' }, 400)
    next.testimonials = body.testimonials
      .filter(isObject)
      .map((t) => ({ name: str(t.name, 80), place: str(t.place, 80), text: str(t.text, 600), rating: Math.min(5, Math.max(1, int(t.rating, 5))) }))
      .filter((t) => t.name && t.text)
      .slice(0, 12)
  }
  if ('sectionImages' in body) {
    if (!isObject(body.sectionImages)) return c.json({ error: 'Section images must be an object.' }, 400)
    const out: Record<string, { image: string; imageMobile: string }> = {}
    for (const [key, v] of Object.entries(body.sectionImages).slice(0, 80)) {
      if (!/^(saree|ceremony|weave|section):[a-z0-9-]+$/.test(key) || !isObject(v)) continue
      const image = str(v.image, 400)
      const imageMobile = str(v.imageMobile, 400)
      if (!file(image) || !file(imageMobile)) return c.json({ error: 'Section images must be uploaded from the admin.' }, 400)
      if (image || imageMobile) out[key] = image ? { image, imageMobile } : { image: imageMobile, imageMobile: '' }
    }
    next.sectionImages = out
  }
  await catalogue.saveSettings(db, next)
  return noStore(c, { settings: next })
})

/* ------------------------------ appointments ------------------------------ */

app.post('/api/appointments', async (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Request blocked: cross-site request.' }, 403)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const name = str(body?.name, 80)
  const phone = str(body?.phone, 20).replace(/\D/g, '')
  const date = str(body?.date, 10)
  const time = str(body?.time, 5)
  const day = (n: number) => new Date(Date.now() + 19_800_000 + n * 86_400_000).toISOString().slice(0, 10)
  if (!name || !/^\d{10,15}$/.test(phone)) return c.json({ error: 'Enter your name and WhatsApp number.' }, 400)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < day(1) || date > day(30) || !SLOTS.includes(time)) return c.json({ error: 'Pick a date in the next 30 days and a time.' }, 400)
  const db = await getDb(c)
  if ((await catalogue.countOpenAppointments(db, phone, day(0))) >= 2) return c.json({ error: 'You already have two upcoming calls booked.' }, 429)
  if (!(await catalogue.createAppointment(db, { id: crypto.randomUUID(), name, phone, date, time, note: str(body?.note, 500) }))) return c.json({ error: 'That time is taken. Please pick another.' }, 409)
  await sendEmail(c.env, c.env.OWNER_EMAIL, `Video call request: ${date} ${time}`, `${name}, ${phone}`)
  return c.json({ ok: true })
})

app.get('/api/admin/appointments', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  return noStore(c, { appointments: await catalogue.listAppointments(await getDb(c), 200) })
})

app.post('/api/admin/appointments/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const status = str(body?.status, 12)
  if (status !== 'confirmed' && status !== 'cancelled') return c.json({ error: 'Unknown status.' }, 400)
  await catalogue.setAppointmentStatus(await getDb(c), c.req.param('id'), status)
  return noStore(c, { ok: true })
})

/* ------------------------------ delivery, returns, newsletter ------------------------------ */

app.get('/api/delivery', async (c) => {
  const pin = str(c.req.query('pincode'), 6)
  if (!/^[1-9]\d{5}$/.test(pin)) return c.json({ error: 'Enter a valid PIN code.' }, 400)
  return c.json({ etd: await deliveryDate(c.env, pin) })
})

app.post('/api/returns', async (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Request blocked: cross-site request.' }, 403)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const id = str(body?.id, 40).toUpperCase()
  const contact = str(body?.contact, 200).toLowerCase().replace(/\s/g, '')
  const reason = str(body?.reason, 500)
  const type = body?.type === 'exchange' ? 'exchange' : 'return'
  const db = await getDb(c)
  const order = await commerce.getOrder(db, id)
  if (!order || !contact || (order.email.toLowerCase() !== contact && order.phone.replace(/\s/g, '') !== contact)) return c.json({ error: 'Order details did not match.' }, 404)
  const delivered = [...order.history].reverse().find((h) => h.status === 'delivered')
  if (order.status !== 'delivered' || !delivered || Date.now() - delivered.at > 7 * 86_400_000) return c.json({ error: 'Returns are open for 7 days after delivery.' }, 400)
  if (!reason) return c.json({ error: 'Tell us the reason.' }, 400)
  if (!(await catalogue.createReturn(db, crypto.randomUUID(), id, type, reason))) return c.json({ error: 'A request for this order already exists.' }, 409)
  await sendEmail(c.env, c.env.OWNER_EMAIL, `${type} request for ${id}`, reason)
  return c.json({ ok: true })
})

app.get('/api/admin/returns', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  return noStore(c, { returns: await catalogue.listReturns(await getDb(c), 200) })
})

app.post('/api/admin/returns/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const status = str(body?.status, 12)
  if (!['approved', 'rejected', 'completed'].includes(status)) return c.json({ error: 'Unknown status.' }, 400)
  await catalogue.setReturnStatus(await getDb(c), c.req.param('id'), status as 'approved' | 'rejected' | 'completed')
  return noStore(c, { ok: true })
})

app.get('/api/admin/circle', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  const members = await catalogue.listCircleMembers(await getDb(c))
  const cell = (v: string) => `"${v.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`
  const rows = members.map((m) => [cell(m.name), cell(m.phone), cell(m.email), cell(new Date(m.createdAt).toISOString())].join(','))
  return c.body(['name,phone,email,joined', ...rows].join('\n'), 200, { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename="hots-circle.csv"', 'cache-control': 'no-store' })
})

app.get('/api/admin/newsletter', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  const emails = await catalogue.listSubscribers(await getDb(c))
  const rows = emails.map((email) => `"${email.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`)
  return c.body(['email', ...rows].join('\n'), 200, { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename="newsletter.csv"', 'cache-control': 'no-store' })
})

/* ------------------------------ search engines ------------------------------ */

app.get('/robots.txt', (c) => c.text(`User-agent: *\nDisallow: /admin\nSitemap: ${requestUrl(c.req.raw).origin}/sitemap.xml\n`))

app.get('/sitemap.xml', async (c) => {
  const origin = requestUrl(c.req.raw).origin
  const db = await getDb(c)
  const [products, categories] = await Promise.all([catalogue.listProducts(db), catalogue.listCategories(db)])
  const paths = ['/', '/shop', '/lookbook', '/video-call', '/faq', ...categories.map((x) => `/collections/${x.slug}`), ...products.map((p) => `/product/${p.slug}`)]
  return c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${origin}${p}</loc></url>`).join('')}</urlset>`, 200, { 'content-type': 'application/xml' })
})

const escapeAttr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Puts the product's name and description into the page's title and share tags. */
export function withProductMeta(html: string, title: string, description: string): string {
  const setContent = (tag: string) => tag.replace(/content="[^"]*"/, () => `content="${escapeAttr(description)}"`)
  const setTitleContent = (tag: string) => tag.replace(/content="[^"]*"/, () => `content="${escapeAttr(title)}"`)
  return html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeAttr(title)}</title>`)
    .replace(/<meta[^>]*name="description"[^>]*>/, setContent)
    .replace(/<meta[^>]*property="og:title"[^>]*>/, setTitleContent)
    .replace(/<meta[^>]*property="og:description"[^>]*>/, setContent)
}

app.get('/product/:slug', async (c) => {
  const page = await c.env.ASSETS?.fetch(new Request(new URL('/index.html', requestUrl(c.req.raw)))).catch(() => undefined)
  if (!page) return c.text('Not found.', 404)
  const p = await catalogue.getProduct(await getDb(c), c.req.param('slug')).catch(() => null)
  if (!p || !page.ok) return page
  const html = withProductMeta(await page.text(), `${p.name} | HOTS`, p.description.slice(0, 160))
  return new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } })
})

/* ------------------------------ fallbacks ------------------------------ */

app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))

app.onError((err, c) => {
  console.error('API error', safeMessage(err, c.env?.MONGODB_URI))
  if (c.req.path.startsWith('/api/')) return c.json({ error: 'Something went wrong. Please try again.' }, 500)
  return c.text('Something went wrong.', 500)
})

app.all('*', async (c) => c.env.ASSETS?.fetch(c.req.raw) ?? c.text('Not found.', 404))

export { app }
