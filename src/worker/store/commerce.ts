// Orders, stock, coupon usage and payment state in MongoDB.
//
// MongoDB has no cross-collection transaction here, so every change is a conditional
// single-document update (stock only goes down while enough is left, a payment is only
// marked once, ...). When a later step fails, the earlier ones are undone.
import type { Db } from 'mongodb'

import type { AdminStats, Order, OrderItem, OrderStatus } from '../../shared/types.js'
import type { Doc } from './core.js'

type OrderDoc = Doc<Omit<Order, 'id'> & { razorpayOrderId: string | null }>
type StockDoc = Doc<{ slug: string; stock: number; name: string }>

const orders = (db: Db) => db.collection<OrderDoc>('orders')
const products = (db: Db) => db.collection<StockDoc>('products')
const coupons = (db: Db) => db.collection<Doc<{ used: number }>>('coupons')

/** Unpaid online orders release their stock and coupon after this long. */
export const PENDING_TTL_MS = 30 * 60 * 1000

export type StoredOrder = Order & { razorpayOrderId: string | null }

export function toOrder(doc: OrderDoc): StoredOrder {
  const { _id, ...rest } = doc
  return {
    ...rest,
    id: _id,
    userSub: null,
    couponCode: doc.couponCode ?? null,
    razorpayOrderId: doc.razorpayOrderId ?? null,
    paymentMethod: doc.paymentMethod === 'razorpay' ? 'razorpay' : 'cod',
    history: Array.isArray(doc.history) ? doc.history : [],
    items: Array.isArray(doc.items) ? doc.items : [],
  }
}

/** The order as the API returns it (without the payment gateway's internal id). */
export function publicOrder({ razorpayOrderId: _r, ...order }: StoredOrder): Order {
  return order
}

/* ----------------------------- stock and coupon counters ----------------------------- */

/** Takes stock for every item, or none: if one item is short, earlier ones are put back. */
export async function takeStock(db: Db, items: Pick<OrderItem, 'slug' | 'qty'>[]): Promise<boolean> {
  const taken: typeof items = []
  for (const it of items) {
    const res = await products(db).updateOne({ slug: it.slug, stock: { $gte: it.qty } }, { $inc: { stock: -it.qty } })
    if (res.modifiedCount !== 1) {
      await giveStock(db, taken)
      return false
    }
    taken.push(it)
  }
  return true
}

export async function giveStock(db: Db, items: Pick<OrderItem, 'slug' | 'qty'>[]): Promise<void> {
  for (const it of items) await products(db).updateOne({ slug: it.slug }, { $inc: { stock: it.qty } })
}

export async function useCoupon(db: Db, code: string): Promise<void> {
  await coupons(db).updateOne({ _id: code }, { $inc: { used: 1 } })
}

export async function releaseCoupon(db: Db, code: string): Promise<void> {
  await coupons(db).updateOne({ _id: code, used: { $gt: 0 } }, { $inc: { used: -1 } })
}

/* ----------------------------- reading orders ----------------------------- */

export async function getOrder(db: Db, id: string): Promise<StoredOrder | null> {
  const doc = await orders(db).findOne({ _id: id })
  return doc ? toOrder(doc) : null
}

export async function findOrderByRazorpayId(db: Db, razorpayOrderId: string): Promise<{ id: string; total: number } | null> {
  const doc = await orders(db).findOne({ razorpayOrderId }, { projection: { total: 1 } })
  return doc ? { id: doc._id, total: doc.total } : null
}

export async function listOrders(db: Db, limit = 300): Promise<Order[]> {
  return (await orders(db).find().sort({ createdAt: -1 }).limit(limit).toArray()).map((d) => publicOrder(toOrder(d)))
}

/* ----------------------------- placing an order ----------------------------- */

export interface NewOrder extends Omit<Order, 'userSub' | 'updatedAt' | 'createdAt'> {
  razorpayOrderId: string | null
  createdAt: number
}

/**
 * Reserves stock, saves the order and counts the coupon use.
 * Returns false (and changes nothing) when any item is out of stock.
 */
export async function placeOrder(db: Db, order: NewOrder): Promise<boolean> {
  if (!(await takeStock(db, order.items))) return false
  const { id, ...rest } = order
  try {
    await orders(db).insertOne({ _id: id, ...rest, userSub: null, updatedAt: order.createdAt })
    if (order.couponCode) await useCoupon(db, order.couponCode)
  } catch (err) {
    await orders(db).deleteOne({ _id: id }).catch(() => undefined)
    await giveStock(db, order.items)
    throw err
  }
  return true
}

/* ----------------------------- admin status changes ----------------------------- */

export type StatusChange = { order: Order } | { error: 'missing' | 'no-stock' }

/** Moves an order to a new status, giving stock back on cancel and taking it again on reopen. */
export async function changeOrderStatus(db: Db, id: string, status: OrderStatus, now = Date.now()): Promise<StatusChange> {
  const current = await getOrder(db, id)
  if (!current) return { error: 'missing' }
  if (current.status === status) return { order: publicOrder(current) }
  const reopening = current.status === 'cancelled' && status !== 'cancelled'
  if (reopening && !(await takeStock(db, current.items))) return { error: 'no-stock' }
  const paymentStatus = status === 'delivered' && current.paymentMethod === 'cod' ? 'paid' : current.paymentStatus
  // Only apply when nobody changed the order since we read it.
  const res = await orders(db).updateOne(
    { _id: id, status: current.status },
    { $set: { status, paymentStatus, updatedAt: now }, $push: { history: { status, at: now } } },
  )
  if (res.matchedCount !== 1) {
    if (reopening) await giveStock(db, current.items)
    return changeOrderStatus(db, id, status, now)
  }
  if (status === 'cancelled') await giveStock(db, current.items)
  return { order: publicOrder((await getOrder(db, id)) ?? current) }
}

/* ----------------------------- payments ----------------------------- */

/** Records a payment that has already been authenticated by signature. Safe to repeat. */
export async function markPaid(db: Db, orderId: string): Promise<void> {
  const order = await getOrder(db, orderId)
  if (!order || order.paymentStatus === 'paid') return
  const now = Date.now()
  const claim = await orders(db).updateOne({ _id: orderId, paymentStatus: order.paymentStatus }, { $set: { paymentStatus: 'paid', updatedAt: now } })
  // Someone else changed the order in between: read it again.
  if (claim.matchedCount !== 1) return markPaid(db, orderId)

  let confirm = order.status === 'placed'
  // 'failed' + 'cancelled' means it expired: reopen only if the stock is still there.
  // An order the owner cancelled stays cancelled (paid + cancelled = refund due).
  if (order.status === 'cancelled' && order.paymentStatus === 'failed' && (await takeStock(db, order.items))) {
    confirm = true
    if (order.couponCode) await useCoupon(db, order.couponCode)
  }
  if (confirm) {
    await orders(db).updateOne({ _id: orderId, status: order.status }, { $set: { status: 'confirmed', updatedAt: now }, $push: { history: { status: 'confirmed', at: now } } })
  }
}

/** Cancels stale unpaid online orders and gives back their stock and coupon use. */
export async function expirePendingOrders(db: Db, now = Date.now()): Promise<number> {
  const stale = await orders(db)
    .find({ paymentMethod: 'razorpay', paymentStatus: 'pending', status: 'placed', createdAt: { $lt: now - PENDING_TTL_MS } })
    .limit(50)
    .toArray()
  let expired = 0
  for (const order of stale.map(toOrder)) {
    const claim = await orders(db).updateOne(
      { _id: order.id, paymentStatus: 'pending', status: 'placed' },
      { $set: { status: 'cancelled', paymentStatus: 'failed', updatedAt: now }, $push: { history: { status: 'cancelled', at: now } } },
    )
    if (claim.matchedCount !== 1) continue
    await giveStock(db, order.items)
    if (order.couponCode) await releaseCoupon(db, order.couponCode)
    expired++
  }
  return expired
}

/** True only for the first caller, so order emails are sent once. */
export async function claimNotification(db: Db, orderId: string): Promise<boolean> {
  try {
    await db.collection<Doc<{ at: number }>>('notified').insertOne({ _id: orderId, at: Date.now() })
    return true
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return false
    throw err
  }
}

/* ----------------------------- dashboard and customers ----------------------------- */

export async function dashboardStats(db: Db): Promise<AdminStats> {
  const [allOrders, productCount, emails, low] = await Promise.all([
    orders(db).find().sort({ createdAt: -1 }).toArray(),
    products(db).countDocuments(),
    orders(db).distinct('email'),
    products(db).find({ stock: { $lte: 5 } }).sort({ stock: 1 }).limit(6).project<{ slug: string; name: string; stock: number }>({ _id: 0, slug: 1, name: 1, stock: 1 }).toArray(),
  ])
  const list = allOrders.map(toOrder)
  const live = list.filter((o) => o.status !== 'cancelled')
  const top = new Map<string, { slug: string; name: string; qty: number; revenue: number }>()
  for (const o of live) {
    for (const it of o.items) {
      const cur = top.get(it.slug) ?? { slug: it.slug, name: it.name, qty: 0, revenue: 0 }
      cur.qty += it.qty
      cur.revenue += it.price * it.qty
      top.set(it.slug, cur)
    }
  }
  const days: AdminStats['salesByDay'] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() - i)
    const key = d.toISOString().slice(0, 10)
    const dayOrders = live.filter((o) => new Date(o.createdAt).toISOString().slice(0, 10) === key)
    days.push({ day: key, revenue: dayOrders.reduce((n, o) => n + o.total, 0), orders: dayOrders.length })
  }
  return {
    revenue: live.reduce((n, o) => n + o.total, 0),
    orders: list.length,
    customers: emails.length,
    products: productCount,
    pendingOrders: list.filter((o) => ['placed', 'confirmed', 'packed'].includes(o.status)).length,
    lowStock: low,
    recentOrders: list.slice(0, 6).map(publicOrder),
    salesByDay: days,
    topProducts: [...top.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
  }
}

export interface Customer {
  email: string
  name: string
  phone: string
  orders: number
  spent: number
  lastOrderAt: number
  signedUp: boolean
}

export async function listCustomers(db: Db): Promise<Customer[]> {
  const map = new Map<string, Customer>()
  for (const o of (await orders(db).find().sort({ createdAt: 1 }).toArray()).map(toOrder)) {
    if (o.status === 'cancelled') continue
    const key = o.email.toLowerCase()
    const cur = map.get(key) ?? { email: o.email, name: o.name, phone: o.phone, orders: 0, spent: 0, lastOrderAt: 0, signedUp: false }
    cur.orders += 1
    cur.spent += o.total
    cur.lastOrderAt = Math.max(cur.lastOrderAt, o.createdAt)
    cur.name = o.name
    cur.phone = o.phone
    map.set(key, cur)
  }
  return [...map.values()].sort((a, b) => b.lastOrderAt - a.lastOrderAt)
}
