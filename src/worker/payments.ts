// Payment state changes. Every transition is a conditional UPDATE, so the browser
// verify call, the Razorpay webhook and the expiry sweep cannot apply twice.
import { toOrder } from './db'
import type { Order, OrderStatus } from '../shared/types'

/** Unpaid online orders release their stock and coupon after this long. */
export const PENDING_TTL_MS = 30 * 60 * 1000

type Row = Record<string, unknown>

function historyWith(order: Order, status: OrderStatus, at: number) {
  return JSON.stringify([...order.history, { status, at }])
}

async function reserveStock(db: D1Database, order: Order): Promise<boolean> {
  const taken: Order['items'] = []
  for (const it of order.items) {
    const res = await db.prepare('UPDATE products SET stock = stock - ? WHERE slug = ? AND stock >= ?').bind(it.qty, it.slug, it.qty).run()
    if ((res.meta?.changes ?? 0) !== 1) {
      for (const t of taken) await db.prepare('UPDATE products SET stock = stock + ? WHERE slug = ?').bind(t.qty, t.slug).run()
      return false
    }
    taken.push(it)
  }
  return true
}

/** Records a payment that has already been authenticated by signature. */
export async function markPaid(db: D1Database, orderId: string): Promise<void> {
  const row = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first<Row>()
  if (!row) return
  const order = toOrder(row)
  if (order.paymentStatus === 'paid') return
  const now = Date.now()

  const claim = await db
    .prepare("UPDATE orders SET payment_status = 'paid', updated_at = ? WHERE id = ? AND payment_status = ?")
    .bind(now, order.id, order.paymentStatus)
    .run()
  // Someone else changed the order in between: read it again.
  if ((claim.meta?.changes ?? 0) !== 1) return markPaid(db, orderId)

  let confirm = order.status === 'placed'
  // 'failed' + 'cancelled' means it expired: reopen only if the stock is still there.
  // An order the owner cancelled stays cancelled (paid + cancelled = refund due).
  if (order.status === 'cancelled' && order.paymentStatus === 'failed' && (await reserveStock(db, order))) {
    confirm = true
    if (order.couponCode) await db.prepare('UPDATE coupons SET used = used + 1 WHERE code = ?').bind(order.couponCode).run()
  }
  if (confirm) {
    await db.prepare("UPDATE orders SET status = 'confirmed', history = ? WHERE id = ?").bind(historyWith(order, 'confirmed', now), order.id).run()
  }
}

/** Cancels stale unpaid online orders and gives back their stock and coupon use. */
export async function expirePendingOrders(db: D1Database, now = Date.now()): Promise<number> {
  const { results } = await db
    .prepare("SELECT * FROM orders WHERE payment_method = 'razorpay' AND payment_status = 'pending' AND status = 'placed' AND created_at < ? LIMIT 50")
    .bind(now - PENDING_TTL_MS)
    .all<Row>()
  let expired = 0
  for (const order of results.map(toOrder)) {
    const claim = await db
      .prepare("UPDATE orders SET status = 'cancelled', payment_status = 'failed', history = ?, updated_at = ? WHERE id = ? AND payment_status = 'pending' AND status = 'placed'")
      .bind(historyWith(order, 'cancelled', now), now, order.id)
      .run()
    if ((claim.meta?.changes ?? 0) !== 1) continue
    for (const it of order.items) await db.prepare('UPDATE products SET stock = stock + ? WHERE slug = ?').bind(it.qty, it.slug).run()
    if (order.couponCode) await db.prepare('UPDATE coupons SET used = MAX(0, used - 1) WHERE code = ?').bind(order.couponCode).run()
    expired++
  }
  return expired
}
