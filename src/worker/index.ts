import { uploadToImageKit } from './imagekit'
import { deliveryDate, notifyOrder, sendEmail } from './integrations'
import { HOME_SECTIONS, SLOTS } from '../shared/types'
import { Hono, type Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { bodyLimit } from 'hono/body-limit'

import { ensureDb, getProduct, listCategories, listProducts, loadSettings, saveSettings, toCoupon, toOrder, toReview, validSlug, type Env } from './db'
import { isAdminRequest, login, logoutCookie } from './adminAuth'
import type { AdminStats, Coupon, Order, OrderItem, OrderStatus, Product, Settings } from '../shared/types'
import { ORDER_STATUSES } from '../shared/types'
import { expirePendingOrders, markPaid } from './payments'
import { MAX_VIDEO_BYTES, serveObject, videoType } from './media'

type Ctx = Context<{ Bindings: Env }>
type Row = Record<string, unknown>

const app = new Hono<{ Bindings: Env }>()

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
  return Boolean(origin) && (origin === new URL(c.req.url).origin || origin === c.env.APP_ORIGIN)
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

async function findCoupon(db: D1Database, code: string): Promise<Coupon | null> {
  const row = await db.prepare('SELECT * FROM coupons WHERE code = ?').bind(code.trim().toUpperCase()).first<Row>()
  return row ? toCoupon(row) : null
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

app.get('/api/health', (c) => c.json({ ok: true }))

app.get('/api/store', async (c) => {
  await ensureDb(c.env.DB)
  const [settings, categories, products] = await Promise.all([loadSettings(c.env.DB), listCategories(c.env.DB), listProducts(c.env.DB)])
  return c.json({ settings, categories, products })
})

app.get('/api/config', async (c) => {
  await ensureDb(c.env.DB)
  const settings = await loadSettings(c.env.DB)
  const razorpay = Boolean(settings.razorpayEnabled && c.env.RAZORPAY_KEY_ID && c.env.RAZORPAY_KEY_SECRET)
  return c.json({ razorpay, cod: settings.codEnabled })
})

app.get('/api/videos/:id', async (c) => {
  const res = c.env.MEDIA && (await serveObject(c.env.MEDIA, `video/${c.req.param('id')}`, c.req.header('range')))
  return res || c.json({ error: 'Video not found.' }, 404)
})

app.get('/api/images/:id', async (c) => {
  if (c.env.MEDIA) {
    const stored = await serveObject(c.env.MEDIA, `img/${c.req.param('id')}`)
    if (stored) return stored
  }
  const row = await c.env.DB.prepare('SELECT mime, data FROM images WHERE id = ?').bind(c.req.param('id')).first<{ mime: string; data: string }>()
  if (!row) return c.json({ error: 'Image not found.' }, 404)
  try {
    const bytes = decodeBase64(row.data)
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
    return new Response(buffer, {
      headers: {
        'Content-Type': row.mime,
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch {
    return c.json({ error: 'Image could not be read.' }, 500)
  }
})

app.get('/api/products/:slug/reviews', async (c) => {
  await ensureDb(c.env.DB)
  const { results } = await c.env.DB.prepare("SELECT * FROM reviews WHERE product_slug = ? AND status = 'approved' ORDER BY created_at DESC LIMIT 50").bind(c.req.param('slug')).all<Row>()
  return c.json({ reviews: results.map(toReview) })
})

app.post('/api/coupons/validate', async (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Request blocked: cross-site request.' }, 403)
  await ensureDb(c.env.DB)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const code = str(body?.code, 40)
  const subtotal = Math.max(0, int(body?.subtotal))
  if (!code) return c.json({ error: 'Enter a coupon code.' }, 400)
  const coupon = await findCoupon(c.env.DB, code)
  if (!coupon || !coupon.active) return c.json({ error: 'This coupon code is not valid.' }, 400)
  if (coupon.expiresAt && coupon.expiresAt < Date.now()) return c.json({ error: 'This coupon has expired.' }, 400)
  if (subtotal < coupon.minSubtotal) return c.json({ error: `Add items worth ₹${coupon.minSubtotal.toLocaleString('en-IN')} or more to use this code.` }, 400)
  return c.json({ code: coupon.code, type: coupon.type, value: coupon.value, minSubtotal: coupon.minSubtotal, description: coupon.description ?? '', discount: couponDiscount(coupon, subtotal) })
})

app.post('/api/newsletter', async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!emailOk(body?.email)) return c.json({ error: 'Enter a valid email address.' }, 400)
  try {
    await c.env.DB.prepare('INSERT OR IGNORE INTO newsletter (email, created_at) VALUES (?, ?)').bind(body.email.trim().toLowerCase(), Date.now()).run()
  } catch {
    /* table missing in unit tests without a database binding */
  }
  return c.json({ ok: true, demo: true })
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

  await ensureDb(c.env.DB)
  const settings = await loadSettings(c.env.DB)
  if (paymentMethod === 'cod' && !settings.codEnabled) return c.json({ error: 'Cash on Delivery is not available right now.' }, 400)

  // Load products and check stock.
  const db = c.env.DB
  await expirePendingOrders(db)
  const productRows: Product[] = []
  for (const item of items) {
    const product = await getProduct(db, item.slug)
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
      image: product.images[0] ?? '',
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
    const coupon = await findCoupon(db, rawCoupon)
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

  const stmts = [
    ...items.map((it) => db.prepare('UPDATE products SET stock = stock - ? WHERE slug = ? AND stock >= ?').bind(it.qty, it.slug, it.qty)),
    db
      .prepare(
        'INSERT INTO orders (id, user_sub, email, phone, name, address, items, subtotal, discount, shipping, total, coupon_code, payment_method, payment_status, status, history, razorpay_order_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(id, null, body.email.trim().toLowerCase(), phone, name, JSON.stringify(address), JSON.stringify(orderItems), subtotal, discount, shipping, total, couponCode, paymentMethod, paymentStatus, status, JSON.stringify(history), razorpayOrder?.id ?? null, now, now),
    ...(couponCode ? [db.prepare('UPDATE coupons SET used = used + 1 WHERE code = ?').bind(couponCode)] : []),
  ]
  const results = await db.batch(stmts)
  // Verify stock decrements (D1 batch rolls back only on errors, not zero-row updates).
  const failed = results.slice(0, items.length).some((r) => (r.meta?.changes ?? 0) !== 1)
  if (failed) {
    // Compensate: remove the order, restore stock that was taken and roll back coupon count.
    await db.prepare('DELETE FROM orders WHERE id = ?').bind(id).run()
    for (let i = 0; i < items.length; i++) {
      if ((results[i].meta?.changes ?? 0) === 1) await db.prepare('UPDATE products SET stock = stock + ? WHERE slug = ?').bind(items[i].qty, items[i].slug).run()
    }
    if (couponCode) await db.prepare('UPDATE coupons SET used = MAX(0, used - 1) WHERE code = ?').bind(couponCode).run()
    return c.json({ error: 'One of the items in your bag just went out of stock. Please review your bag.' }, 409)
  }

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
  await ensureDb(c.env.DB)
  const id = c.req.param('id')
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!isObject(body)) return c.json({ error: 'Missing payment details.' }, 400)
  const orderRow = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Row>()
  if (!orderRow) return c.json({ error: 'Order not found.' }, 404)
  const order = toOrder(orderRow)
  const razorpayOrderId = str(body.razorpay_order_id, 80)
  const paymentId = str(body.razorpay_payment_id, 80)
  const signature = str(body.razorpay_signature, 200)
  if (!c.env.RAZORPAY_KEY_SECRET || !razorpayOrderId || !paymentId || !signature) return c.json({ error: 'Payment could not be verified.' }, 400)
  // The signature must be for the Razorpay order created for THIS store order.
  const storedId = String(orderRow.razorpay_order_id ?? '')
  if (!storedId || razorpayOrderId !== storedId) return c.json({ error: 'Payment does not belong to this order.' }, 400)
  const expected = await hmacHex(c.env.RAZORPAY_KEY_SECRET, `${storedId}|${paymentId}`)
  if (expected !== signature) return c.json({ error: 'Payment signature did not match.' }, 400)
  await markPaid(c.env.DB, order.id)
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
    await ensureDb(c.env.DB)
    const row = await c.env.DB.prepare('SELECT id, total FROM orders WHERE razorpay_order_id = ?').bind(payment.order_id).first<{ id: string; total: number }>()
    if (row && payment.currency === 'INR' && payment.amount === Number(row.total) * 100) {
      await markPaid(c.env.DB, String(row.id))
      await notifyOrder(c.env, String(row.id))
    }
  }
  return c.json({ ok: true })
})

app.get('/api/orders/track', async (c) => {
  await ensureDb(c.env.DB)
  const id = str(c.req.query('id'), 40).toUpperCase()
  const contact = smtpSafe(str(c.req.query('contact'), 200)).toLowerCase()
  if (!id || !contact) return c.json({ error: 'Enter your order ID and the email or phone used at checkout.' }, 400)
  const row = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Row>()
  if (!row) return c.json({ error: 'We could not find an order with that ID.' }, 404)
  const order = toOrder(row)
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
  await ensureDb(c.env.DB)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!isObject(body)) return c.json({ error: 'Check your review and try again.' }, 400)
  const slug = str(body.slug, 90)
  const name = str(body.name, 80)
  const rating = int(body.rating, 0)
  const title = str(body.title, 120)
  const text = str(body.body, 1500)
  if (!slug || !name || rating < 1 || rating > 5 || text.length < 10) return c.json({ error: 'Add your name, a rating and a short review (at least 10 characters).' }, 400)
  if (!(await getProduct(c.env.DB, slug))) return c.json({ error: 'Product not found.' }, 404)
  // Guests can post, so cap the moderation queue per product to limit spam.
  const q = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM reviews WHERE product_slug = ? AND status = 'pending'").bind(slug).first<{ n: number }>()
  if ((q?.n ?? 0) >= 20) return c.json({ error: 'Too many reviews are waiting for approval. Please try later.' }, 429)
  await c.env.DB.prepare('INSERT INTO reviews (id, product_slug, user_sub, name, rating, title, body, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(crypto.randomUUID(), slug, null, name, rating, title, text, 'pending', Date.now()).run()
  return noStore(c, { ok: true, message: 'Thank you! Your review will appear after it is approved.' })
})

/* ------------------------------ admin ------------------------------ */

app.get('/api/admin/me', async (c) => noStore(c, { isAdmin: await isAdminRequest(c.req.raw, c.env.ADMIN_PASSWORD) }))

app.post('/api/admin/login', async (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Request blocked: cross-site request.' }, 403)
  await ensureDb(c.env.DB)
  const body = await c.req.json().catch(() => null)
  const res = await login(c.req.raw, str((body as { password?: unknown } | null)?.password, 200), c.env.ADMIN_PASSWORD)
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
  const s = await loadSettings(e.DB)
  const products = await listProducts(e.DB)
  const noPhoto = products.filter((p) => p.images.length === 0).length
  const key = e.RAZORPAY_KEY_ID ?? ''
  const checks = [
    { label: 'Every product has a photo', ok: products.length > 0 && noPhoto === 0, hint: `${noPhoto} products without photos` },
    { label: 'WhatsApp number saved', ok: Boolean(s.whatsappNumber), hint: 'Website content' },
    { label: 'Razorpay live key and webhook secret', ok: key.startsWith('rzp_live_') && Boolean(e.RAZORPAY_KEY_SECRET && e.RAZORPAY_WEBHOOK_SECRET), hint: key.startsWith('rzp_test_') ? 'Still on test key' : 'Worker secrets' },
    { label: 'Order emails', ok: Boolean(e.RESEND_API_KEY && e.EMAIL_FROM && e.OWNER_EMAIL), hint: 'Resend secrets and OWNER_EMAIL' },
    { label: 'Shiprocket', ok: Boolean(e.SHIPROCKET_EMAIL && e.SHIPROCKET_PASSWORD && e.PICKUP_PINCODE), hint: 'Worker secrets' },
    { label: 'Google Analytics ID', ok: Boolean(s.gaId), hint: 'Website content' },
  ]
  return noStore(c, { checks })
})

app.get('/api/admin/stats', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  const db = c.env.DB
  const [ordersRes, productCount, customerRow, profilesCount, lowStockRes] = await Promise.all([
    db.prepare('SELECT * FROM orders ORDER BY created_at DESC').bind().all<Row>(),
    db.prepare('SELECT COUNT(*) AS n FROM products').first<{ n: number }>(),
    db.prepare('SELECT COUNT(DISTINCT email) AS n FROM orders').first<{ n: number }>(),
    db.prepare('SELECT COUNT(*) AS n FROM profiles').first<{ n: number }>(),
    db.prepare('SELECT slug, name, stock FROM products WHERE stock <= 5 ORDER BY stock ASC LIMIT 6').all<{ slug: string; name: string; stock: number }>(),
  ])
  const orders = ordersRes.results.map(toOrder)
  const live = orders.filter((o) => o.status !== 'cancelled')
  const topMap = new Map<string, { slug: string; name: string; qty: number; revenue: number }>()
  for (const o of live) {
    for (const it of o.items) {
      const cur = topMap.get(it.slug) ?? { slug: it.slug, name: it.name, qty: 0, revenue: 0 }
      cur.qty += it.qty
      cur.revenue += it.price * it.qty
      topMap.set(it.slug, cur)
    }
  }
  const days: { day: string; revenue: number; orders: number }[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() - i)
    const key = d.toISOString().slice(0, 10)
    const dayOrders = live.filter((o) => new Date(o.createdAt).toISOString().slice(0, 10) === key)
    days.push({ day: key, revenue: dayOrders.reduce((n, o) => n + o.total, 0), orders: dayOrders.length })
  }
  const stats: AdminStats = {
    revenue: live.reduce((n, o) => n + o.total, 0),
    orders: orders.length,
    customers: Math.max(customerRow?.n ?? 0, profilesCount?.n ?? 0),
    products: productCount?.n ?? 0,
    pendingOrders: orders.filter((o) => ['placed', 'confirmed', 'packed'].includes(o.status)).length,
    lowStock: lowStockRes.results,
    recentOrders: orders.slice(0, 6),
    salesByDay: days,
    topProducts: [...topMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
  }
  return noStore(c, { stats })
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
  let images = strList(body.images, 8)
  if (images.some((src) => !(src.startsWith('/api/images/') || src.startsWith('/images/') || src.startsWith('https://')))) {
    return { error: 'Image links must be uploaded images or https links.' }
  }
  images = images.filter((src) => src.length <= 400)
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
  return noStore(c, { products: await listProducts(c.env.DB) })
})

app.post('/api/admin/products', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<unknown>().catch(() => null)
  const parsed = parseProductBody(body)
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const p = parsed.value
  const db = c.env.DB
  const exists = await db.prepare('SELECT id FROM products WHERE slug = ?').bind(p.slug).first()
  if (exists) return c.json({ error: 'A product with this slug already exists.' }, 409)
  const now = Date.now()
  await db
    .prepare(
      'INSERT INTO products (id, slug, name, description, fabric, care, price, compare_at, category, collections, occasions, colors, sizes, images, stock, badge, featured, is_new, bestseller, created_at, updated_at, weave, ready_to_ship) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .bind(`prd-${crypto.randomUUID().slice(0, 8)}`, p.slug, p.name, p.description, p.fabric, p.care, p.price, p.compareAt ?? null, p.category, JSON.stringify(p.collections), JSON.stringify(p.occasions), JSON.stringify(p.colors), JSON.stringify(p.sizes), JSON.stringify(p.images), p.stock, p.badge ?? null, p.featured ? 1 : 0, p.isNew ? 1 : 0, p.bestseller ? 1 : 0, now, now, p.weave, p.readyToShip ? 1 : 0)
    .run()
  return noStore(c, { product: await getProduct(db, p.slug) }, 201)
})

app.put('/api/admin/products/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const db = c.env.DB
  const existing = await db.prepare('SELECT * FROM products WHERE id = ?').bind(c.req.param('id')).first<Row>()
  if (!existing) return c.json({ error: 'Product not found.' }, 404)
  const body = await c.req.json<unknown>().catch(() => null)
  const parsed = parseProductBody(body)
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const p = parsed.value
  const clash = await db.prepare('SELECT id FROM products WHERE slug = ? AND id != ?').bind(p.slug, c.req.param('id')).first()
  if (clash) return c.json({ error: 'Another product already uses this slug.' }, 409)
  await db
    .prepare(
      'UPDATE products SET slug = ?, name = ?, description = ?, fabric = ?, care = ?, price = ?, compare_at = ?, category = ?, collections = ?, occasions = ?, colors = ?, sizes = ?, images = ?, stock = ?, badge = ?, featured = ?, is_new = ?, bestseller = ?, weave = ?, ready_to_ship = ?, updated_at = ? WHERE id = ?',
    )
    .bind(p.slug, p.name, p.description, p.fabric, p.care, p.price, p.compareAt ?? null, p.category, JSON.stringify(p.collections), JSON.stringify(p.occasions), JSON.stringify(p.colors), JSON.stringify(p.sizes), JSON.stringify(p.images), p.stock, p.badge ?? null, p.featured ? 1 : 0, p.isNew ? 1 : 0, p.bestseller ? 1 : 0, p.weave, p.readyToShip ? 1 : 0, Date.now(), c.req.param('id'))
    .run()
  return noStore(c, { product: await getProduct(db, p.slug) })
})

app.delete('/api/admin/products/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const res = await c.env.DB.prepare('DELETE FROM products WHERE id = ?').bind(c.req.param('id')).run()
  if ((res.meta?.changes ?? 0) === 0) return c.json({ error: 'Product not found.' }, 404)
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
  const id = crypto.randomUUID()
  if (c.env.MEDIA) await c.env.MEDIA.put(`img/${id}`, bytes, { httpMetadata: { contentType: mime } })
  else await c.env.DB.prepare('INSERT INTO images (id, mime, data, created_at) VALUES (?, ?, ?, ?)').bind(id, mime, b64, Date.now()).run()
  return noStore(c, { url: `/api/images/${id}` }, 201)
})

app.post('/api/admin/videos', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  if (!c.env.MEDIA && !c.env.IMAGEKIT_PRIVATE_KEY) return c.json({ error: 'Video upload needs ImageKit (IMAGEKIT_PRIVATE_KEY) or R2 storage. See the README, or paste a video link instead.' }, 501)
  const bytes = new Uint8Array(await c.req.arrayBuffer())
  const type = videoType(bytes)
  if (!type) return c.json({ error: 'Upload an MP4 or WebM video.' }, 400)
  if (c.env.IMAGEKIT_PRIVATE_KEY) {
    const up = await uploadToImageKit(c.env.IMAGEKIT_PRIVATE_KEY, bytes, type, 'videos')
    return 'error' in up ? c.json({ error: up.error }, 502) : noStore(c, { url: up.url }, 201)
  }
  const id = crypto.randomUUID()
  await c.env.MEDIA!.put(`video/${id}`, bytes, { httpMetadata: { contentType: type } })
  return noStore(c, { url: `/api/videos/${id}` }, 201)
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
  if (image && !(image.startsWith('/api/images/') || image.startsWith('/images/') || image.startsWith('https://'))) return { error: 'Image link must be an uploaded image or an https link.' } as const
  return { value: { name, slug, description: str(body.description, 1500), image, kind: kind as 'category' | 'collection', sort: int(body.sort, 0) } } as const
}

app.get('/api/admin/categories', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  return noStore(c, { categories: await listCategories(c.env.DB) })
})

app.post('/api/admin/categories', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const parsed = parseCategoryBody(await c.req.json<unknown>().catch(() => null))
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const v = parsed.value
  const clash = await c.env.DB.prepare('SELECT id FROM categories WHERE slug = ?').bind(v.slug).first()
  if (clash) return c.json({ error: 'A category with this slug already exists.' }, 409)
  const id = `cat-${crypto.randomUUID().slice(0, 8)}`
  await c.env.DB.prepare('INSERT INTO categories (id, slug, name, description, image, kind, sort) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, v.slug, v.name, v.description, v.image, v.kind, v.sort).run()
  return noStore(c, { id }, 201)
})

app.put('/api/admin/categories/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const parsed = parseCategoryBody(await c.req.json<unknown>().catch(() => null))
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const v = parsed.value
  const existing = await c.env.DB.prepare('SELECT * FROM categories WHERE id = ?').bind(c.req.param('id')).first<Row>()
  if (!existing) return c.json({ error: 'Category not found.' }, 404)
  const clash = await c.env.DB.prepare('SELECT id FROM categories WHERE slug = ? AND id != ?').bind(v.slug, c.req.param('id')).first()
  if (clash) return c.json({ error: 'Another category already uses this slug.' }, 409)
  await c.env.DB.prepare('UPDATE categories SET slug = ?, name = ?, description = ?, image = ?, kind = ?, sort = ? WHERE id = ?').bind(v.slug, v.name, v.description, v.image, v.kind, v.sort, c.req.param('id')).run()
  return noStore(c, { ok: true })
})

app.delete('/api/admin/categories/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const res = await c.env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(c.req.param('id')).run()
  if ((res.meta?.changes ?? 0) === 0) return c.json({ error: 'Category not found.' }, 404)
  return noStore(c, { ok: true })
})

/* ----- admin: orders & customers ----- */

app.get('/api/admin/orders', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  await expirePendingOrders(c.env.DB)
  const { results } = await c.env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 300').all<Row>()
  return noStore(c, { orders: results.map(toOrder) })
})

app.put('/api/admin/orders/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const status = str(body?.status, 20) as OrderStatus
  if (!ORDER_STATUSES.includes(status)) return c.json({ error: 'Choose a valid order status.' }, 400)
  const db = c.env.DB
  const row = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(c.req.param('id')).first<Row>()
  if (!row) return c.json({ error: 'Order not found.' }, 404)
  const order = toOrder(row)
  if (order.status === status) return noStore(c, { order })
  const now = Date.now()
  if (status === 'cancelled' && order.status !== 'cancelled') {
    await db.batch(order.items.map((it) => db.prepare('UPDATE products SET stock = stock + ? WHERE slug = ?').bind(it.qty, it.slug)))
  }
  if (order.status === 'cancelled' && status !== 'cancelled') {
    for (const it of order.items) {
      const res = await db.prepare('UPDATE products SET stock = stock - ? WHERE slug = ? AND stock >= ?').bind(it.qty, it.slug, it.qty).run()
      if ((res.meta?.changes ?? 0) !== 1) return c.json({ error: 'Not enough stock to reopen this order.' }, 409)
    }
  }
  const history = [...order.history, { status, at: now }]
  const paymentStatus = status === 'delivered' && order.paymentMethod === 'cod' ? 'paid' : order.paymentStatus
  await db.prepare('UPDATE orders SET status = ?, payment_status = ?, history = ?, updated_at = ? WHERE id = ?').bind(status, paymentStatus, JSON.stringify(history), now, order.id).run()
  const updated = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(order.id).first<Row>()
  return noStore(c, { order: updated ? toOrder(updated) : order })
})

app.get('/api/admin/customers', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  const [ordersRes, profilesRes] = await Promise.all([
    c.env.DB.prepare('SELECT * FROM orders').bind().all<Row>(),
    c.env.DB.prepare('SELECT * FROM profiles').bind().all<Row>(),
  ])
  const map = new Map<string, { email: string; name: string; phone: string; orders: number; spent: number; lastOrderAt: number; signedUp: boolean }>()
  for (const row of ordersRes.results.map(toOrder)) {
    if (row.status === 'cancelled') continue
    const key = row.email.toLowerCase()
    const cur = map.get(key) ?? { email: row.email, name: row.name, phone: row.phone, orders: 0, spent: 0, lastOrderAt: 0, signedUp: false }
    cur.orders += 1
    cur.spent += row.total
    cur.lastOrderAt = Math.max(cur.lastOrderAt, row.createdAt)
    cur.name = row.name
    cur.phone = row.phone
    map.set(key, cur)
  }
  for (const p of profilesRes.results) {
    const email = String(p.email ?? '').toLowerCase()
    if (!email) continue
    const cur = map.get(email) ?? { email, name: String(p.name ?? ''), phone: String(p.phone ?? ''), orders: 0, spent: 0, lastOrderAt: 0, signedUp: true }
    cur.signedUp = true
    cur.name = cur.name || String(p.name ?? '')
    cur.phone = cur.phone || String(p.phone ?? '')
    map.set(email, cur)
  }
  const customers = [...map.values()].sort((a, b) => b.lastOrderAt - a.lastOrderAt)
  return noStore(c, { customers })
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
  const { results } = await c.env.DB.prepare('SELECT * FROM coupons ORDER BY code ASC').all<Row>()
  return noStore(c, { coupons: results.map(toCoupon) })
})

app.post('/api/admin/coupons', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const parsed = parseCouponBody(await c.req.json<unknown>().catch(() => null))
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const v = parsed.value
  const clash = await c.env.DB.prepare('SELECT code FROM coupons WHERE code = ?').bind(v.code).first()
  if (clash) return c.json({ error: 'A coupon with this code already exists.' }, 409)
  await c.env.DB.prepare('INSERT INTO coupons (code, type, value, min_subtotal, active, expires_at, used, description) VALUES (?, ?, ?, ?, ?, ?, 0, ?)').bind(v.code, v.type, v.value, v.minSubtotal, v.active ? 1 : 0, v.expiresAt ?? null, v.description).run()
  return noStore(c, { ok: true }, 201)
})

app.put('/api/admin/coupons/:code', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const parsed = parseCouponBody(await c.req.json<unknown>().catch(() => null))
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const v = parsed.value
  const existing = await c.env.DB.prepare('SELECT code FROM coupons WHERE code = ?').bind(c.req.param('code').toUpperCase()).first()
  if (!existing) return c.json({ error: 'Coupon not found.' }, 404)
  const clash = await c.env.DB.prepare('SELECT code FROM coupons WHERE code = ? AND code != ?').bind(v.code, c.req.param('code').toUpperCase()).first()
  if (clash) return c.json({ error: 'Another coupon already uses this code.' }, 409)
  await c.env.DB.prepare('UPDATE coupons SET code = ?, type = ?, value = ?, min_subtotal = ?, active = ?, expires_at = ?, description = ? WHERE code = ?').bind(v.code, v.type, v.value, v.minSubtotal, v.active ? 1 : 0, v.expiresAt ?? null, v.description, c.req.param('code').toUpperCase()).run()
  return noStore(c, { ok: true })
})

app.delete('/api/admin/coupons/:code', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const res = await c.env.DB.prepare('DELETE FROM coupons WHERE code = ?').bind(c.req.param('code').toUpperCase()).run()
  if ((res.meta?.changes ?? 0) === 0) return c.json({ error: 'Coupon not found.' }, 404)
  return noStore(c, { ok: true })
})

/* ----- admin: reviews ----- */

app.get('/api/admin/reviews', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  const { results } = await c.env.DB.prepare('SELECT r.*, p.name AS product_name FROM reviews r LEFT JOIN products p ON p.slug = r.product_slug ORDER BY r.created_at DESC LIMIT 300').all<Row>()
  return noStore(c, { reviews: results.map(toReview) })
})

app.put('/api/admin/reviews/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const status = body?.status === 'approved' ? 'approved' : body?.status === 'pending' ? 'pending' : null
  if (!status) return c.json({ error: 'Choose approved or pending.' }, 400)
  const res = await c.env.DB.prepare('UPDATE reviews SET status = ? WHERE id = ?').bind(status, c.req.param('id')).run()
  if ((res.meta?.changes ?? 0) === 0) return c.json({ error: 'Review not found.' }, 404)
  return noStore(c, { ok: true })
})

app.delete('/api/admin/reviews/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const res = await c.env.DB.prepare('DELETE FROM reviews WHERE id = ?').bind(c.req.param('id')).run()
  if ((res.meta?.changes ?? 0) === 0) return c.json({ error: 'Review not found.' }, 404)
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
  'logoImage',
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
  'instagram',
  'facebook',
]

app.get('/api/admin/settings', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  return noStore(c, { settings: await loadSettings(c.env.DB) })
})

app.put('/api/admin/settings', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!isObject(body)) return c.json({ error: 'Check the content and try again.' }, 400)
  const current = await loadSettings(c.env.DB)
  const next: Settings = { ...current }
  for (const key of SETTING_TEXT_KEYS) {
    if (key in body) {
      const value = str(body[key], key === 'storyText' || key === 'heroText' || key === 'bannerText' ? 3000 : 400)
      if (key === 'heroImage' || key === 'storyImage' || key === 'bannerImage' || key === 'logoImage') {
        if (value && !(value.startsWith('/api/images/') || value.startsWith('/images/') || value.startsWith('https://'))) return c.json({ error: 'Banner images must be uploaded images or https links.' }, 400)
      }
      if (['logoHeader', 'logoFooter', 'logoStory', 'logoAbout', 'closingVideo'].includes(key)) {
        if (value && value !== 'none' && !/^(\/(api|images|videos)\/|https:\/\/)/.test(value)) return c.json({ error: 'Use an uploaded file or an https link.' }, 400)
      }
      if (key === 'announcement' || key === 'brandName' || key === 'brandFullName') {
        if (!value) return c.json({ error: 'Brand name and announcement cannot be empty.' }, 400)
      }
      ;(next[key] as string) = value
    }
  }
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
  const file = (v: string) => !v || /^(\/videos\/|\/images\/|\/api\/images\/|\/api\/videos\/|https:\/\/)/.test(v)
  if (Array.isArray(body.lookbook)) {
    const list = body.lookbook.filter(isObject).slice(0, 8).map((l) => ({ title: str(l.title, 80), text: str(l.text, 600), image: str(l.image, 400), link: str(l.link, 300) }))
    if (list.some((l) => !l.title || !l.image || !file(l.image) || (l.link && !/^(\/(?![\/\\])|https:\/\/)/.test(l.link)))) return c.json({ error: 'Each chapter needs a title and photo. Links start with / or https://.' }, 400)
    next.lookbook = list
  }
  if (Array.isArray(body.stories)) {
    const list = body.stories.filter(isObject).slice(0, 8).map((t) => ({ name: str(t.name, 80), quote: str(t.quote, 300), videoSrc: str(t.videoSrc, 400), poster: str(t.poster, 400), consent: t.consent === true }))
    if (list.some((t) => !t.name || !t.videoSrc || !t.consent || !file(t.videoSrc) || !file(t.poster))) return c.json({ error: 'Each story needs a name, video and the customer’s permission.' }, 400)
    next.stories = list
  }
  if ('storyPhotos' in body) next.storyPhotos = strList(body.storyPhotos, 4).filter(file)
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
    const media = (v: string) => !v || (/^(\/videos\/|\/images\/|\/api\/images\/|\/api\/videos\/|https:\/\/)/.test(v))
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
      if (!h.title || !h.poster || !h.ctaText) return c.json({ error: 'Every slide needs a title, button text and photo.' }, 400)
      if (!/^(\/(?![\/\\])|https:\/\/)/.test(h.ctaLink)) return c.json({ error: 'Slide links must start with / or https://.' }, 400)
      if (![h.videoSrc, h.mobileVideoSrc, h.poster, h.mobilePoster].every(media)) return c.json({ error: 'Slide photos and videos must be uploads or https links.' }, 400)
    }
    next.heroSlides = slides
  }
  if ('gallery' in body) {
    const list = strList(body.gallery, 12)
    if (list.some((src) => !(src.startsWith('/api/images/') || src.startsWith('/images/') || src.startsWith('https://')))) return c.json({ error: 'Gallery images must be uploaded images or https links.' }, 400)
    next.gallery = list
  }
  if ('testimonials' in body) {
    if (!Array.isArray(body.testimonials)) return c.json({ error: 'Testimonials must be a list.' }, 400)
    next.testimonials = body.testimonials
      .filter(isObject)
      .map((t) => ({ name: str(t.name, 80), place: str(t.place, 80), text: str(t.text, 600), rating: Math.min(5, Math.max(1, int(t.rating, 5))) }))
      .filter((t) => t.name && t.text)
      .slice(0, 12)
  }
  await saveSettings(c.env.DB, next)
  return noStore(c, { settings: next })
})

/* ------------------------------ appointments ------------------------------ */

app.post('/api/appointments', async (c) => {
  await ensureDb(c.env.DB)
  if (!sameOrigin(c)) return c.json({ error: 'Request blocked: cross-site request.' }, 403)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const name = str(body?.name, 80)
  const phone = str(body?.phone, 20).replace(/\D/g, '')
  const date = str(body?.date, 10)
  const time = str(body?.time, 5)
  const day = (n: number) => new Date(Date.now() + 19_800_000 + n * 86_400_000).toISOString().slice(0, 10)
  if (!name || !/^\d{10,15}$/.test(phone)) return c.json({ error: 'Enter your name and WhatsApp number.' }, 400)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < day(1) || date > day(30) || !SLOTS.includes(time)) return c.json({ error: 'Pick a date in the next 30 days and a time.' }, 400)
  const open = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM appointments WHERE phone = ? AND date >= ? AND status != 'cancelled'").bind(phone, day(0)).first<{ n: number }>()
  if ((open?.n ?? 0) >= 2) return c.json({ error: 'You already have two upcoming calls booked.' }, 429)
  const res = await c.env.DB.prepare('INSERT OR IGNORE INTO appointments (id, name, phone, date, time, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), name, phone, date, time, str(body?.note, 500), Date.now()).run()
  if (!res.meta.changes) return c.json({ error: 'That time is taken. Please pick another.' }, 409)
  await sendEmail(c.env, c.env.OWNER_EMAIL, `Video call request: ${date} ${time}`, `${name}, ${phone}`)
  return c.json({ ok: true })
})

app.get('/api/admin/appointments', async (c) => {
  await ensureDb(c.env.DB)
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  const { results } = await c.env.DB.prepare('SELECT id, name, phone, date, time, note, status FROM appointments ORDER BY date DESC, time LIMIT 200').all()
  return noStore(c, { appointments: results })
})

app.post('/api/admin/appointments/:id', async (c) => {
  await ensureDb(c.env.DB)
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const status = str(body?.status, 12)
  if (status !== 'confirmed' && status !== 'cancelled') return c.json({ error: 'Unknown status.' }, 400)
  await c.env.DB.prepare("UPDATE appointments SET status = ? WHERE id = ? AND status != 'cancelled'").bind(status, c.req.param('id')).run()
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
  await ensureDb(c.env.DB)
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const id = str(body?.id, 40).toUpperCase()
  const contact = str(body?.contact, 200).toLowerCase().replace(/\s/g, '')
  const reason = str(body?.reason, 500)
  const type = body?.type === 'exchange' ? 'exchange' : 'return'
  const row = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Row>()
  const order = row ? toOrder(row) : null
  if (!order || !contact || (order.email.toLowerCase() !== contact && order.phone.replace(/\s/g, '') !== contact)) return c.json({ error: 'Order details did not match.' }, 404)
  const delivered = [...order.history].reverse().find((h) => h.status === 'delivered')
  if (order.status !== 'delivered' || !delivered || Date.now() - delivered.at > 7 * 86_400_000) return c.json({ error: 'Returns are open for 7 days after delivery.' }, 400)
  if (!reason) return c.json({ error: 'Tell us the reason.' }, 400)
  const res = await c.env.DB.prepare('INSERT OR IGNORE INTO returns (id, order_id, type, reason, created_at) VALUES (?, ?, ?, ?, ?)').bind(crypto.randomUUID(), id, type, reason, Date.now()).run()
  if (!res.meta.changes) return c.json({ error: 'A request for this order already exists.' }, 409)
  await sendEmail(c.env, c.env.OWNER_EMAIL, `${type} request for ${id}`, reason)
  return c.json({ ok: true })
})

app.get('/api/admin/returns', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  await ensureDb(c.env.DB)
  const { results } = await c.env.DB.prepare('SELECT id, order_id AS orderId, type, reason, status FROM returns ORDER BY created_at DESC LIMIT 200').all()
  return noStore(c, { returns: results })
})

app.post('/api/admin/returns/:id', async (c) => {
  const gate = await requireAdmin(c, { mutate: true })
  if ('error' in gate) return gate.error
  const body = await c.req.json<Record<string, unknown>>().catch(() => null)
  const status = str(body?.status, 12)
  if (!['approved', 'rejected', 'completed'].includes(status)) return c.json({ error: 'Unknown status.' }, 400)
  await c.env.DB.prepare('UPDATE returns SET status = ? WHERE id = ?').bind(status, c.req.param('id')).run()
  return noStore(c, { ok: true })
})

app.get('/api/admin/newsletter', async (c) => {
  const gate = await requireAdmin(c)
  if ('error' in gate) return gate.error
  const { results } = await c.env.DB.prepare('SELECT email FROM newsletter ORDER BY created_at DESC').all<{ email: string }>()
  const rows = results.map((r) => `"${r.email.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`)
  return c.body(['email', ...rows].join('\n'), 200, { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename="newsletter.csv"', 'cache-control': 'no-store' })
})

/* ------------------------------ search engines ------------------------------ */

app.get('/robots.txt', (c) => c.text(`User-agent: *\nDisallow: /admin\nSitemap: ${new URL(c.req.url).origin}/sitemap.xml\n`))

app.get('/sitemap.xml', async (c) => {
  await ensureDb(c.env.DB)
  const origin = new URL(c.req.url).origin
  const [products, categories] = await Promise.all([listProducts(c.env.DB), listCategories(c.env.DB)])
  const paths = ['/', '/shop', '/lookbook', '/video-call', '/faq', ...categories.map((x) => `/collections/${x.slug}`), ...products.map((p) => `/product/${p.slug}`)]
  return c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${origin}${p}</loc></url>`).join('')}</urlset>`, 200, { 'content-type': 'application/xml' })
})

app.get('/product/:slug', async (c) => {
  const page = await c.env.ASSETS.fetch(c.req.raw)
  await ensureDb(c.env.DB)
  const p = await getProduct(c.env.DB, c.req.param('slug'))
  if (!p) return page
  const title = `${p.name} | HOTS`
  const text = p.description.slice(0, 160)
  return new HTMLRewriter()
    .on('title', { element: (e) => void e.setInnerContent(title) })
    .on('meta[name="description"]', { element: (e) => void e.setAttribute('content', text) })
    .on('meta[property="og:title"]', { element: (e) => void e.setAttribute('content', title) })
    .on('meta[property="og:description"]', { element: (e) => void e.setAttribute('content', text) })
    .transform(page)
})

/* ------------------------------ fallbacks ------------------------------ */

app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))

app.onError((err, c) => {
  console.error('API error', err instanceof Error ? err.message : 'unknown')
  if (c.req.path.startsWith('/api/')) return c.json({ error: 'Something went wrong. Please try again.' }, 500)
  return c.text('Something went wrong.', 500)
})

app.all('*', async (c) => c.env.ASSETS.fetch(c.req.raw))

export { app }

export default {
  // Cron trigger (wrangler.jsonc) releases stock held by abandoned online payments.
  async scheduled(_event: unknown, env: Env): Promise<void> {
    await ensureDb(env.DB)
    await expirePendingOrders(env.DB)
  },

  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    return app.fetch(request, env, ctx as ExecutionContext)
  },
}
