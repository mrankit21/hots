// MongoDB connection, indexes and first-run seed data.
import type { Db } from 'mongodb'

import { seedCategories, seedCoupons, seedProducts, seedReviews, seedSettings } from '../../data/seed.js'
import { getMongo } from '../mongo.js'

export interface StoreEnv {
  MONGODB_URI?: string
  /** Database name. Defaults to "hots". */
  MONGODB_DB?: string
}

export type Doc<T> = { _id: string } & T

export function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000
}

const ready = new WeakMap<Db, Promise<void>>()

/** Connects, creates indexes and seeds demo data once, and returns the database. */
export async function openStore(env: StoreEnv): Promise<Db> {
  const db = await getMongo(env.MONGODB_URI, env.MONGODB_DB || undefined)
  let task = ready.get(db)
  if (!task) {
    task = init(db).catch((err) => {
      ready.delete(db)
      throw err
    })
    ready.set(db, task)
  }
  await task
  return db
}

async function init(db: Db) {
  await Promise.all([
    db.collection('products').createIndex({ slug: 1 }, { unique: true }),
    db.collection('products').createIndex({ category: 1 }),
    db.collection('categories').createIndex({ slug: 1 }, { unique: true }),
    db.collection('reviews').createIndex({ productSlug: 1, status: 1 }),
    // One live booking per slot; cancelled bookings free the slot.
    db.collection('appointments').createIndex({ date: 1, time: 1 }, { unique: true, partialFilterExpression: { status: { $in: ['new', 'confirmed'] } } }),
    db.collection('appointments').createIndex({ phone: 1 }),
    db.collection('returns').createIndex({ orderId: 1 }, { unique: true }),
    db.collection('loginFails').createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection('orders').createIndex({ createdAt: -1 }),
    db.collection('orders').createIndex({ razorpayOrderId: 1 }, { sparse: true }),
    db.collection('orders').createIndex({ paymentMethod: 1, paymentStatus: 1, status: 1, createdAt: 1 }),
  ])
  await seedOnce(db)
}

const WEAVE_GUESSES: [string, string][] = [['kanjivaram', 'Kanjeevaram'], ['banarasi', 'Banarasi'], ['patola', 'Patola'], ['tussar', 'Tussar'], ['bandhani', 'Bandhani'], ['chanderi', 'Chanderi'], ['linen', 'Linen'], ['organza', 'Organza']]

/** Guesses the weave of a demo product from its name; the owner can correct it. */
function guessWeave(name: string): string {
  const lower = name.toLowerCase()
  return WEAVE_GUESSES.find(([needle]) => lower.includes(needle))?.[1] ?? ''
}

/** Demo data is inserted once. Deleting it later never brings it back. */
async function seedOnce(db: Db) {
  const meta = db.collection<{ _id: string; at: number }>('meta')
  try {
    await meta.insertOne({ _id: 'seeded', at: Date.now() })
  } catch (err) {
    if (isDuplicateKey(err)) return
    throw err
  }
  const now = Date.now()
  const upsertAll = async (name: string, docs: { _id: string }[]) => {
    if (!docs.length) return
    await db.collection(name).bulkWrite(docs.map((d) => ({ updateOne: { filter: { _id: d._id as never }, update: { $setOnInsert: d as never }, upsert: true } })))
  }
  await upsertAll('settings', [{ _id: 'site', value: seedSettings } as never])
  await upsertAll('categories', seedCategories.map(({ id, ...c }) => ({ _id: id, ...c })))
  await upsertAll('products', seedProducts.map(({ id, rating: _r, reviewCount: _c, ...p }) => ({ _id: id, ...p, weave: p.weave || guessWeave(p.name), updatedAt: now })))
  await upsertAll('reviews', seedReviews.map(({ id, ...r }) => ({ _id: id, ...r, userSub: r.userSub ?? null })))
  await upsertAll('coupons', seedCoupons.map((c) => ({ _id: c.code, ...c, expiresAt: c.expiresAt ?? null, used: c.used ?? 0, description: c.description ?? '' })))
}
