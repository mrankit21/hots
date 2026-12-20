// Catalogue and content data in MongoDB: settings, categories, products, images,
// reviews, coupons, newsletter, appointments and returns.
import type { Db } from 'mongodb'

import { seedSettings } from '../../data/seed.js'
import type { Category, Coupon, Product, Review, Settings } from '../../shared/types.js'
import { isDuplicateKey, type Doc } from './core.js'

/* ----------------------------- document shapes ----------------------------- */

type ProductDoc = Doc<Omit<Product, 'id' | 'rating' | 'reviewCount'> & { updatedAt: number }>
type CategoryDoc = Doc<Omit<Category, 'id'>>
type ReviewDoc = Doc<Omit<Review, 'id' | 'productName'>>
type CouponDoc = Doc<Omit<Coupon, 'expiresAt' | 'used' | 'description'> & { expiresAt: number | null; used: number; description: string }>
type ImageDoc = Doc<{ mime: string; data: string; createdAt: number }>
type SettingsDoc = Doc<{ value: Partial<Settings> }>

const col = {
  products: (db: Db) => db.collection<ProductDoc>('products'),
  categories: (db: Db) => db.collection<CategoryDoc>('categories'),
  reviews: (db: Db) => db.collection<ReviewDoc>('reviews'),
  coupons: (db: Db) => db.collection<CouponDoc>('coupons'),
  images: (db: Db) => db.collection<ImageDoc>('images'),
  settings: (db: Db) => db.collection<SettingsDoc>('settings'),
}

/* ----------------------------- mappers ----------------------------- */

export function toProduct(doc: ProductDoc, rating?: { avg: number; n: number }): Product {
  const { _id, updatedAt: _u, ...rest } = doc
  return {
    ...rest,
    id: _id,
    weave: doc.weave ?? '',
    readyToShip: Boolean(doc.readyToShip),
    compareAt: doc.compareAt ?? null,
    badge: doc.badge ?? null,
    rating: rating && rating.n > 0 ? Math.round(rating.avg * 10) / 10 : undefined,
    reviewCount: rating?.n ?? 0,
  }
}

export function toCategory(doc: CategoryDoc): Category {
  const { _id, ...rest } = doc
  return { ...rest, id: _id, description: doc.description ?? '', image: doc.image ?? '', kind: doc.kind === 'collection' ? 'collection' : 'category', sort: Number(doc.sort ?? 0) }
}

export function toReview(doc: ReviewDoc, productName?: string): Review {
  const { _id, ...rest } = doc
  return { ...rest, id: _id, userSub: doc.userSub ?? null, title: doc.title ?? '', body: doc.body ?? '', status: doc.status === 'approved' ? 'approved' : 'pending', productName }
}

export function toCoupon(doc: CouponDoc): Coupon {
  const { _id, ...rest } = doc
  return { ...rest, type: doc.type === 'fixed' ? 'fixed' : 'percent', active: Boolean(doc.active), expiresAt: doc.expiresAt ?? null, used: doc.used ?? 0, description: doc.description ?? '' }
}

/* ----------------------------- settings ----------------------------- */

export async function loadSettings(db: Db): Promise<Settings> {
  const row = await col.settings(db).findOne({ _id: 'site' })
  // Older saved data may hold the previous brand name and links.
  const fixed = JSON.stringify({ ...seedSettings, ...(row?.value ?? {}) })
    .replace(/House of Sarees/g, 'House of the Sarees')
    .replace(/\+91 98765 43210/g, '+91 76655 55033')
    .replace(/https:\/\/(www\.)?instagram\.com\/houseofsarees\b\/?/g, 'https://www.instagram.com/houseofthesarees')
    .replace(/https:\/\/(www\.)?facebook\.com\/houseofsarees\b\/?/g, '')
  const settings = JSON.parse(fixed) as Settings
  // Empty saved values fall back to the owner's number and WhatsApp group.
  settings.whatsappNumber ||= seedSettings.whatsappNumber
  settings.whatsappGroupLink ||= seedSettings.whatsappGroupLink
  return settings
}

export async function saveSettings(db: Db, settings: Settings): Promise<void> {
  await col.settings(db).updateOne({ _id: 'site' }, { $set: { value: settings } }, { upsert: true })
}

/* ----------------------------- products ----------------------------- */

async function ratings(db: Db, slug?: string): Promise<Map<string, { avg: number; n: number }>> {
  const rows = await col.reviews(db)
    .aggregate<{ _id: string; avg: number; n: number }>([{ $match: { status: 'approved', ...(slug ? { productSlug: slug } : {}) } }, { $group: { _id: '$productSlug', avg: { $avg: '$rating' }, n: { $sum: 1 } } }])
    .toArray()
  return new Map(rows.map((r) => [r._id, { avg: r.avg, n: r.n }]))
}

export async function listProducts(db: Db): Promise<Product[]> {
  const [docs, rated] = await Promise.all([col.products(db).find().sort({ createdAt: -1, name: 1 }).toArray(), ratings(db)])
  return docs.map((d) => toProduct(d, rated.get(d.slug)))
}

export async function getProduct(db: Db, slug: string): Promise<Product | null> {
  const doc = await col.products(db).findOne({ slug })
  if (!doc) return null
  return toProduct(doc, (await ratings(db, slug)).get(slug))
}

export async function productSlugTaken(db: Db, slug: string, exceptId?: string): Promise<boolean> {
  return Boolean(await col.products(db).findOne({ slug, ...(exceptId ? { _id: { $ne: exceptId } } : {}) }, { projection: { _id: 1 } }))
}

export async function productExists(db: Db, id: string): Promise<boolean> {
  return Boolean(await col.products(db).findOne({ _id: id }, { projection: { _id: 1 } }))
}

export type ProductInput = Omit<Product, 'id' | 'createdAt' | 'rating' | 'reviewCount'>

/** Returns false when the slug is already used. */
export async function createProduct(db: Db, id: string, input: ProductInput, now = Date.now()): Promise<boolean> {
  try {
    await col.products(db).insertOne({ _id: id, ...input, createdAt: now, updatedAt: now })
    return true
  } catch (err) {
    if (isDuplicateKey(err)) return false
    throw err
  }
}

/** Returns 'missing' or 'slug-taken' instead of updating. */
export async function updateProduct(db: Db, id: string, input: ProductInput, now = Date.now()): Promise<'ok' | 'missing' | 'slug-taken'> {
  try {
    const res = await col.products(db).updateOne({ _id: id }, { $set: { ...input, updatedAt: now } })
    return res.matchedCount === 0 ? 'missing' : 'ok'
  } catch (err) {
    if (isDuplicateKey(err)) return 'slug-taken'
    throw err
  }
}

export async function deleteProduct(db: Db, id: string): Promise<boolean> {
  return (await col.products(db).deleteOne({ _id: id })).deletedCount === 1
}

/* ----------------------------- categories ----------------------------- */

export async function listCategories(db: Db): Promise<Category[]> {
  return (await col.categories(db).find().sort({ sort: 1, name: 1 }).toArray()).map(toCategory)
}

export type CategoryInput = Omit<Category, 'id'>

export async function createCategory(db: Db, id: string, input: CategoryInput): Promise<boolean> {
  try {
    await col.categories(db).insertOne({ _id: id, ...input })
    return true
  } catch (err) {
    if (isDuplicateKey(err)) return false
    throw err
  }
}

export async function updateCategory(db: Db, id: string, input: CategoryInput): Promise<'ok' | 'missing' | 'slug-taken'> {
  try {
    const res = await col.categories(db).updateOne({ _id: id }, { $set: input })
    return res.matchedCount === 0 ? 'missing' : 'ok'
  } catch (err) {
    if (isDuplicateKey(err)) return 'slug-taken'
    throw err
  }
}

export async function deleteCategory(db: Db, id: string): Promise<boolean> {
  return (await col.categories(db).deleteOne({ _id: id })).deletedCount === 1
}

/* ----------------------------- images (used only when ImageKit is not set) ----------------------------- */

export async function saveImage(db: Db, id: string, mime: string, base64: string): Promise<void> {
  await col.images(db).insertOne({ _id: id, mime, data: base64, createdAt: Date.now() })
}

export async function getImage(db: Db, id: string): Promise<{ mime: string; data: string } | null> {
  const doc = await col.images(db).findOne({ _id: id })
  return doc ? { mime: doc.mime, data: doc.data } : null
}

/* ----------------------------- reviews ----------------------------- */

export async function listApprovedReviews(db: Db, slug: string, limit = 50): Promise<Review[]> {
  return (await col.reviews(db).find({ productSlug: slug, status: 'approved' }).sort({ createdAt: -1 }).limit(limit).toArray()).map((d) => toReview(d))
}

export async function countPendingReviews(db: Db, slug: string): Promise<number> {
  return col.reviews(db).countDocuments({ productSlug: slug, status: 'pending' })
}

export async function createReview(db: Db, id: string, r: { productSlug: string; name: string; rating: number; title: string; body: string }): Promise<void> {
  await col.reviews(db).insertOne({ _id: id, productSlug: r.productSlug, userSub: null, name: r.name, rating: r.rating, title: r.title, body: r.body, status: 'pending', createdAt: Date.now() })
}

export async function listReviewsForAdmin(db: Db, limit = 300): Promise<Review[]> {
  const docs = await col.reviews(db).find().sort({ createdAt: -1 }).limit(limit).toArray()
  const slugs = [...new Set(docs.map((d) => d.productSlug))]
  const names = new Map((await col.products(db).find({ slug: { $in: slugs } }, { projection: { slug: 1, name: 1 } }).toArray()).map((p) => [p.slug, p.name]))
  return docs.map((d) => toReview(d, names.get(d.productSlug)))
}

export async function setReviewStatus(db: Db, id: string, status: 'approved' | 'pending'): Promise<boolean> {
  return (await col.reviews(db).updateOne({ _id: id }, { $set: { status } })).matchedCount === 1
}

export async function deleteReview(db: Db, id: string): Promise<boolean> {
  return (await col.reviews(db).deleteOne({ _id: id })).deletedCount === 1
}

/* ----------------------------- coupons ----------------------------- */

export async function findCoupon(db: Db, code: string): Promise<Coupon | null> {
  const doc = await col.coupons(db).findOne({ _id: code.trim().toUpperCase() })
  return doc ? toCoupon(doc) : null
}

export async function listCoupons(db: Db): Promise<Coupon[]> {
  return (await col.coupons(db).find().sort({ _id: 1 }).toArray()).map(toCoupon)
}

export type CouponInput = Omit<Coupon, 'used'>

export async function createCoupon(db: Db, v: CouponInput): Promise<boolean> {
  try {
    await col.coupons(db).insertOne({ _id: v.code, ...v, expiresAt: v.expiresAt ?? null, used: 0, description: v.description ?? '' })
    return true
  } catch (err) {
    if (isDuplicateKey(err)) return false
    throw err
  }
}

/** Updates a coupon and renames it when its code changed. */
export async function updateCoupon(db: Db, currentCode: string, v: CouponInput): Promise<'ok' | 'missing' | 'code-taken'> {
  const coupons = col.coupons(db)
  const existing = await coupons.findOne({ _id: currentCode })
  if (!existing) return 'missing'
  const next = { ...v, expiresAt: v.expiresAt ?? null, description: v.description ?? '' }
  if (v.code === currentCode) {
    await coupons.updateOne({ _id: currentCode }, { $set: next })
    return 'ok'
  }
  try {
    await coupons.insertOne({ _id: v.code, ...next, used: existing.used ?? 0 })
  } catch (err) {
    if (isDuplicateKey(err)) return 'code-taken'
    throw err
  }
  await coupons.deleteOne({ _id: currentCode })
  return 'ok'
}

export async function deleteCoupon(db: Db, code: string): Promise<boolean> {
  return (await col.coupons(db).deleteOne({ _id: code })).deletedCount === 1
}

/* ----------------------------- newsletter ----------------------------- */

export async function addSubscriber(db: Db, email: string): Promise<void> {
  await db.collection<Doc<{ createdAt: number }>>('newsletter').updateOne({ _id: email }, { $setOnInsert: { createdAt: Date.now() } }, { upsert: true })
}

export async function listSubscribers(db: Db): Promise<string[]> {
  return (await db.collection<Doc<{ createdAt: number }>>('newsletter').find().sort({ createdAt: -1 }).toArray()).map((d) => d._id)
}

/* ----------------------------- HOTS Circle (welcome popup sign-ups) ----------------------------- */

export interface CircleMember {
  name: string
  phone: string
  email: string
  createdAt: number
}

export async function addCircleMember(db: Db, m: { name: string; phone: string; email: string }): Promise<void> {
  const id = m.phone.replace(/\D/g, '')
  await db.collection<Doc<CircleMember>>('circle').updateOne({ _id: id }, { $set: { name: m.name, phone: m.phone, email: m.email }, $setOnInsert: { createdAt: Date.now() } }, { upsert: true })
}

export async function listCircleMembers(db: Db): Promise<CircleMember[]> {
  const docs = await db.collection<Doc<CircleMember>>('circle').find().sort({ createdAt: -1 }).toArray()
  return docs.map((d) => ({ name: d.name, phone: d.phone, email: d.email, createdAt: d.createdAt }))
}

/* ----------------------------- video-call appointments ----------------------------- */

export interface Appointment {
  id: string
  name: string
  phone: string
  date: string
  time: string
  note: string
  status: 'new' | 'confirmed' | 'cancelled'
}

type AppointmentDoc = Doc<Omit<Appointment, 'id'> & { createdAt: number }>
const appointments = (db: Db) => db.collection<AppointmentDoc>('appointments')

/** Counts upcoming, non-cancelled bookings for one phone number. */
export async function countOpenAppointments(db: Db, phone: string, fromDate: string): Promise<number> {
  return appointments(db).countDocuments({ phone, date: { $gte: fromDate }, status: { $ne: 'cancelled' } })
}

/** Returns false when the slot is already booked. */
export async function createAppointment(db: Db, a: Omit<Appointment, 'id' | 'status'> & { id: string }): Promise<boolean> {
  try {
    await appointments(db).insertOne({ _id: a.id, name: a.name, phone: a.phone, date: a.date, time: a.time, note: a.note, status: 'new', createdAt: Date.now() })
    return true
  } catch (err) {
    if (isDuplicateKey(err)) return false
    throw err
  }
}

export async function listAppointments(db: Db, limit = 200): Promise<Appointment[]> {
  const docs = await appointments(db).find().sort({ date: -1, time: 1 }).limit(limit).toArray()
  return docs.map((d) => ({ id: d._id, name: d.name, phone: d.phone, date: d.date, time: d.time, note: d.note, status: d.status }))
}

export async function setAppointmentStatus(db: Db, id: string, status: 'confirmed' | 'cancelled'): Promise<void> {
  try {
    await appointments(db).updateOne({ _id: id, status: { $ne: 'cancelled' } }, { $set: { status } })
  } catch (err) {
    if (!isDuplicateKey(err)) throw err
  }
}

/* ----------------------------- returns and exchanges ----------------------------- */

export interface ReturnRequest {
  id: string
  orderId: string
  type: 'return' | 'exchange'
  reason: string
  status: 'requested' | 'approved' | 'rejected' | 'completed'
}

type ReturnDoc = Doc<Omit<ReturnRequest, 'id'> & { createdAt: number }>
const returns = (db: Db) => db.collection<ReturnDoc>('returns')

/** Returns false when this order already has a request. */
export async function createReturn(db: Db, id: string, orderId: string, type: 'return' | 'exchange', reason: string): Promise<boolean> {
  try {
    await returns(db).insertOne({ _id: id, orderId, type, reason, status: 'requested', createdAt: Date.now() })
    return true
  } catch (err) {
    if (isDuplicateKey(err)) return false
    throw err
  }
}

export async function listReturns(db: Db, limit = 200): Promise<ReturnRequest[]> {
  const docs = await returns(db).find().sort({ createdAt: -1 }).limit(limit).toArray()
  return docs.map((d) => ({ id: d._id, orderId: d.orderId, type: d.type, reason: d.reason, status: d.status }))
}

export async function setReturnStatus(db: Db, id: string, status: ReturnRequest['status']): Promise<void> {
  await returns(db).updateOne({ _id: id }, { $set: { status } })
}
