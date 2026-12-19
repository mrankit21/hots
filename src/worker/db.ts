import { seedCategories, seedCoupons, seedProducts, seedReviews, seedSettings } from '../data/seed'
import type { Category, Coupon, Order, OrderStatus, Product, Review, Settings } from '../shared/types'

export interface Env {
  ASSETS: Fetcher
  DB: D1Database
  APP_ORIGIN?: string
  RAZORPAY_KEY_ID?: string
  RAZORPAY_KEY_SECRET?: string
  RAZORPAY_WEBHOOK_SECRET?: string
  MEDIA?: R2Bucket
  IMAGEKIT_PRIVATE_KEY?: string
  RESEND_API_KEY?: string
  EMAIL_FROM?: string
  OWNER_EMAIL?: string
  ADMIN_PASSWORD?: string
  SHIPROCKET_EMAIL?: string
  SHIPROCKET_PASSWORD?: string
  PICKUP_PINCODE?: string
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS notified (order_id TEXT PRIMARY KEY)`,
  `CREATE TABLE IF NOT EXISTS returns (id TEXT PRIMARY KEY, order_id TEXT NOT NULL UNIQUE, type TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'requested', created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS appointments (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'new', created_at INTEGER NOT NULL)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_appointment_slot ON appointments (date, time) WHERE status != 'cancelled'`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', image TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'category', sort INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', fabric TEXT NOT NULL DEFAULT '', care TEXT NOT NULL DEFAULT '', price INTEGER NOT NULL, compare_at INTEGER, category TEXT NOT NULL, collections TEXT NOT NULL DEFAULT '[]', occasions TEXT NOT NULL DEFAULT '[]', colors TEXT NOT NULL DEFAULT '[]', sizes TEXT NOT NULL DEFAULT '[]', images TEXT NOT NULL DEFAULT '[]', stock INTEGER NOT NULL DEFAULT 0, badge TEXT, featured INTEGER NOT NULL DEFAULT 0, is_new INTEGER NOT NULL DEFAULT 0, bestseller INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, product_slug TEXT NOT NULL, user_sub TEXT, name TEXT NOT NULL, rating INTEGER NOT NULL, title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS coupons (code TEXT PRIMARY KEY, type TEXT NOT NULL, value INTEGER NOT NULL, min_subtotal INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, expires_at INTEGER, used INTEGER NOT NULL DEFAULT 0, description TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, user_sub TEXT, email TEXT NOT NULL, phone TEXT NOT NULL, name TEXT NOT NULL, address TEXT NOT NULL, items TEXT NOT NULL, subtotal INTEGER NOT NULL, discount INTEGER NOT NULL DEFAULT 0, shipping INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL, coupon_code TEXT, payment_method TEXT NOT NULL, payment_status TEXT NOT NULL DEFAULT 'cod', status TEXT NOT NULL DEFAULT 'placed', history TEXT NOT NULL DEFAULT '[]', razorpay_order_id TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS addresses (id TEXT PRIMARY KEY, user_sub TEXT NOT NULL, label TEXT NOT NULL DEFAULT 'Home', name TEXT NOT NULL, phone TEXT NOT NULL, line1 TEXT NOT NULL, line2 TEXT NOT NULL DEFAULT '', city TEXT NOT NULL, state TEXT NOT NULL, pincode TEXT NOT NULL, is_default INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS wishlist (user_sub TEXT NOT NULL, product_slug TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (user_sub, product_slug))`,
  `CREATE TABLE IF NOT EXISTS profiles (user_sub TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admins (user_sub TEXT PRIMARY KEY, role TEXT NOT NULL DEFAULT 'owner', created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS newsletter (email TEXT PRIMARY KEY, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_products_category ON products (category)`,
  `CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews (product_slug)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_user ON orders (user_sub)`,
  `CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses (user_sub)`,
]

const ready = new WeakMap<object, Promise<void>>()

export function ensureDb(db: D1Database): Promise<void> {
  let task = ready.get(db)
  if (!task) {
    task = init(db).catch((err) => {
      ready.delete(db)
      throw err
    })
    ready.set(db, task)
  }
  return task
}

async function init(db: D1Database) {
  for (const sql of SCHEMA) await db.prepare(sql).run()
  const addedWeave = await addColumn(db, "ALTER TABLE products ADD COLUMN weave TEXT NOT NULL DEFAULT ''")
  await addColumn(db, 'ALTER TABLE products ADD COLUMN ready_to_ship INTEGER NOT NULL DEFAULT 0')
  const count = await db.prepare('SELECT COUNT(*) AS n FROM products').first<{ n: number }>()
  if (count && count.n > 0) {
    if (addedWeave) await backfillWeaves(db)
    return
  }
  const now = Date.now()
  const statements = [
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind('site', JSON.stringify(seedSettings)),
    ...seedCategories.map((c) => db.prepare('INSERT OR IGNORE INTO categories (id, slug, name, description, image, kind, sort) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(c.id, c.slug, c.name, c.description, c.image, c.kind, c.sort)),
    ...seedProducts.map((p) =>
      db
        .prepare(
          'INSERT OR IGNORE INTO products (id, slug, name, description, fabric, care, price, compare_at, category, collections, occasions, colors, sizes, images, stock, badge, featured, is_new, bestseller, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          p.id, p.slug, p.name, p.description, p.fabric, p.care, p.price, p.compareAt ?? null, p.category, JSON.stringify(p.collections), JSON.stringify(p.occasions), JSON.stringify(p.colors), JSON.stringify(p.sizes), JSON.stringify(p.images), p.stock, p.badge ?? null, p.featured ? 1 : 0, p.isNew ? 1 : 0, p.bestseller ? 1 : 0, p.createdAt, now,
        ),
    ),
    ...seedReviews.map((r) => db.prepare('INSERT OR IGNORE INTO reviews (id, product_slug, user_sub, name, rating, title, body, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(r.id, r.productSlug, r.userSub ?? null, r.name, r.rating, r.title, r.body, r.status, r.createdAt)),
    ...seedCoupons.map((c) => db.prepare('INSERT OR IGNORE INTO coupons (code, type, value, min_subtotal, active, expires_at, used, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(c.code, c.type, c.value, c.minSubtotal, c.active ? 1 : 0, c.expiresAt ?? null, c.used ?? 0, c.description ?? '')),
    db.prepare('INSERT OR IGNORE INTO newsletter (email, created_at) VALUES (?, ?)').bind('seed@houseofsarees.in', now),
  ]
  await db.batch(statements)
  await backfillWeaves(db)
}

/** True when the column was created by this call. */
async function addColumn(db: D1Database, sql: string): Promise<boolean> {
  try {
    await db.prepare(sql).run()
    return true
  } catch (err) {
    if (/duplicate column/i.test(String(err))) return false
    throw err
  }
}

/** Guesses the weave of existing products from their names; the owner can correct it. */
async function backfillWeaves(db: D1Database) {
  const guesses = [['kanjivaram', 'Kanjeevaram'], ['banarasi', 'Banarasi'], ['patola', 'Patola'], ['tussar', 'Tussar'], ['bandhani', 'Bandhani'], ['chanderi', 'Chanderi'], ['linen', 'Linen'], ['organza', 'Organza']]
  for (const [needle, weave] of guesses) {
    await db.prepare("UPDATE products SET weave = ? WHERE weave = '' AND lower(name) LIKE ?").bind(weave, `%${needle}%`).run()
  }
}

function jsonArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  if (typeof value !== 'string' || !value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

/* ----------------------------- row mappers ----------------------------- */

type Row = Record<string, unknown>

export function toProduct(row: Row): Product {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: String(row.description ?? ''),
    fabric: String(row.fabric ?? ''),
    weave: String(row.weave ?? ''),
    readyToShip: Number(row.ready_to_ship) === 1,
    care: String(row.care ?? ''),
    price: Number(row.price),
    compareAt: row.compare_at == null ? null : Number(row.compare_at),
    category: String(row.category),
    collections: jsonArray<string>(row.collections),
    occasions: jsonArray<string>(row.occasions),
    colors: jsonArray<Product['colors'][number]>(row.colors),
    sizes: jsonArray<string>(row.sizes),
    images: jsonArray<string>(row.images),
    stock: Number(row.stock),
    badge: row.badge == null ? null : String(row.badge),
    featured: Number(row.featured) === 1,
    isNew: Number(row.is_new) === 1,
    bestseller: Number(row.bestseller) === 1,
    createdAt: Number(row.created_at),
    rating: row.rating != null ? Math.round(Number(row.rating) * 10) / 10 : undefined,
    reviewCount: row.review_count != null ? Number(row.review_count) : undefined,
  }
}

export function toCategory(row: Row): Category {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: String(row.description ?? ''),
    image: String(row.image ?? ''),
    kind: row.kind === 'collection' ? 'collection' : 'category',
    sort: Number(row.sort ?? 0),
  }
}

export function toReview(row: Row): Review {
  return {
    id: String(row.id),
    productSlug: String(row.product_slug),
    userSub: row.user_sub == null ? null : String(row.user_sub),
    name: String(row.name),
    rating: Number(row.rating),
    title: String(row.title ?? ''),
    body: String(row.body ?? ''),
    status: row.status === 'approved' ? 'approved' : 'pending',
    createdAt: Number(row.created_at),
    productName: row.product_name == null ? undefined : String(row.product_name),
  }
}

export function toCoupon(row: Row): Coupon {
  return {
    code: String(row.code),
    type: row.type === 'fixed' ? 'fixed' : 'percent',
    value: Number(row.value),
    minSubtotal: Number(row.min_subtotal),
    active: Number(row.active) === 1,
    expiresAt: row.expires_at == null ? null : Number(row.expires_at),
    used: Number(row.used ?? 0),
    description: String(row.description ?? ''),
  }
}

export function toOrder(row: Row): Order {
  const parse = <T,>(v: unknown, fallback: T): T => {
    try {
      return typeof v === 'string' ? (JSON.parse(v) as T) : fallback
    } catch {
      return fallback
    }
  }
  return {
    id: String(row.id),
    userSub: row.user_sub == null ? null : String(row.user_sub),
    email: String(row.email),
    phone: String(row.phone),
    name: String(row.name),
    address: parse(row.address, { name: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' }),
    items: parse(row.items, []),
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    shipping: Number(row.shipping),
    total: Number(row.total),
    couponCode: row.coupon_code == null ? null : String(row.coupon_code),
    paymentMethod: row.payment_method === 'razorpay' ? 'razorpay' : 'cod',
    paymentStatus: (row.payment_status as Order['paymentStatus']) ?? 'cod',
    status: (row.status as OrderStatus) ?? 'placed',
    history: parse(row.history, []),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  }
}

/* ----------------------------- settings ----------------------------- */

export async function loadSettings(db: D1Database): Promise<Settings> {
  const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind('site').first<{ value: string }>()
  let stored: Partial<Settings> = {}
  try {
    stored = row ? (JSON.parse(row.value) as Partial<Settings>) : {}
  } catch {
    stored = {}
  }
  // Databases seeded earlier still hold the old brand name and links.
  const fixed = JSON.stringify({ ...seedSettings, ...stored })
    .replace(/House of Sarees/g, 'House of the Sarees')
    .replace(/https:\/\/(www\.)?instagram\.com\/houseofsarees\b\/?/g, 'https://www.instagram.com/houseofthesarees')
    .replace(/https:\/\/(www\.)?facebook\.com\/houseofsarees\b\/?/g, '')
  return JSON.parse(fixed) as Settings
}

export async function saveSettings(db: D1Database, settings: Settings) {
  await db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind('site', JSON.stringify(settings)).run()
}

/* ----------------------------- queries ----------------------------- */

const PRODUCT_SELECT =
  'SELECT p.*, (SELECT AVG(r.rating) FROM reviews r WHERE r.product_slug = p.slug AND r.status = ?) AS rating, (SELECT COUNT(*) FROM reviews r WHERE r.product_slug = p.slug AND r.status = ?) AS review_count FROM products p'

export async function listProducts(db: D1Database): Promise<Product[]> {
  const { results } = await db.prepare(`${PRODUCT_SELECT} ORDER BY p.created_at DESC, p.name ASC`).bind('approved', 'approved').all<Row>()
  return results.map(toProduct)
}

export async function getProduct(db: D1Database, slug: string): Promise<Product | null> {
  const row = await db.prepare(`${PRODUCT_SELECT} WHERE p.slug = ?`).bind('approved', 'approved', slug).first<Row>()
  return row ? toProduct(row) : null
}

export async function listCategories(db: D1Database): Promise<Category[]> {
  const { results } = await db.prepare('SELECT * FROM categories ORDER BY sort ASC, name ASC').all<Row>()
  return results.map(toCategory)
}

export async function validSlug(slug: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80
}
