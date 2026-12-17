import { Database } from 'bun:sqlite'
import { afterAll, beforeEach, expect, test } from 'bun:test'
import { createHmac } from 'node:crypto'

import { app } from '../src/worker/index'
import { expirePendingOrders, PENDING_TTL_MS } from '../src/worker/payments'
import { ensureDb } from '../src/worker/db'

/** Just enough of D1 on top of SQLite. */
function fakeD1() {
  const sql = new Database(':memory:')
  const prepare = (query: string, args: any[] = []): any => ({
    bind: (...next: any[]) => prepare(query, next),
    run: async () => ({ meta: { changes: sql.query(query).run(...args).changes } }),
    first: async () => sql.query(query).get(...args) ?? null,
    all: async () => ({ results: sql.query(query).all(...args) }),
  })
  return { sql, db: { prepare, batch: async (list: any[]) => Promise.all(list.map((s) => s.run())) } as any }
}

const realFetch = globalThis.fetch
let counter = 0
globalThis.fetch = (async () => Response.json({ id: `order_${++counter}` })) as any
afterAll(() => void (globalThis.fetch = realFetch))

const hmac = (secret: string, data: string) => createHmac('sha256', secret).update(data).digest('hex')
const slug = 'meera-kanjivaram-silk-saree'
let store: ReturnType<typeof fakeD1>
let env: any

beforeEach(async () => {
  store = fakeD1()
  env = { DB: store.db, RAZORPAY_KEY_ID: 'key', RAZORPAY_KEY_SECRET: 'secret', RAZORPAY_WEBHOOK_SECRET: 'hook' }
  await ensureDb(store.db)
  const row = store.sql.query("SELECT value FROM settings WHERE key = 'site'").get() as { value: string }
  store.sql.query("UPDATE settings SET value = ?").run(JSON.stringify({ ...JSON.parse(row.value), razorpayEnabled: true }))
  store.sql.query('UPDATE products SET stock = 5 WHERE slug = ?').run(slug)
})

const post = (path: string, body: string, headers: Record<string, string> = {}) =>
  app.request(`https://shop.test${path}`, { method: 'POST', body, headers: { 'Content-Type': 'application/json', Origin: 'https://shop.test', ...headers } }, env)

async function order(qty = 1) {
  const res = await post('/api/orders', JSON.stringify({
    email: 'a@b.co', name: 'Test Buyer', phone: '9876543210', paymentMethod: 'razorpay',
    address: { line1: '1 Road', city: 'Delhi', state: 'Delhi', pincode: '110001' },
    items: [{ slug, qty }],
  }))
  expect(res.status).toBe(200)
  return (await res.json()) as { id: string; total: number; razorpay: { orderId: string } }
}

const verify = (id: string, razorpayOrderId: string) =>
  post(`/api/orders/${id}/verify`, JSON.stringify({ razorpay_order_id: razorpayOrderId, razorpay_payment_id: 'pay_1', razorpay_signature: hmac('secret', `${razorpayOrderId}|pay_1`) }))

const stock = () => (store.sql.query('SELECT stock FROM products WHERE slug = ?').get(slug) as any).stock
const saved = (id: string) => store.sql.query('SELECT status, payment_status FROM orders WHERE id = ?').get(id) as any
const expireAll = () => expirePendingOrders(store.db, Date.now() + PENDING_TTL_MS + 1000)

test('a valid signature from another order is rejected', async () => {
  const cheap = await order()
  const costly = await order(2)
  expect((await verify(costly.id, cheap.razorpay.orderId)).status).toBe(400)
  expect(saved(costly.id).payment_status).toBe('pending')
})

test('the matching signature confirms the order', async () => {
  const o = await order()
  expect((await verify(o.id, o.razorpay.orderId)).status).toBe(200)
  expect(saved(o.id)).toEqual({ status: 'confirmed', payment_status: 'paid' })
  expect(await expireAll()).toBe(0)
  expect(stock()).toBe(4)
})

test('an abandoned payment returns stock exactly once', async () => {
  const o = await order(2)
  expect(stock()).toBe(3)
  expect(await expireAll()).toBe(1)
  expect(await expireAll()).toBe(0)
  expect(stock()).toBe(5)
  expect(saved(o.id)).toEqual({ status: 'cancelled', payment_status: 'failed' })
})

function webhook(orderId: string, amount: number, secret = 'hook') {
  const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { order_id: orderId, status: 'captured', currency: 'INR', amount } } } })
  return post('/api/razorpay/webhook', body, { 'x-razorpay-signature': hmac(secret, body) })
}

test('webhook checks signature and amount, and is safe to repeat', async () => {
  const o = await order()
  expect((await webhook(o.razorpay.orderId, o.total * 100, 'wrong')).status).toBe(400)
  await webhook(o.razorpay.orderId, 100)
  expect(saved(o.id).payment_status).toBe('pending')
  await webhook(o.razorpay.orderId, o.total * 100)
  await webhook(o.razorpay.orderId, o.total * 100)
  expect(saved(o.id)).toEqual({ status: 'confirmed', payment_status: 'paid' })
  expect(stock()).toBe(4)
})

test('late payment reopens an expired order only if stock remains', async () => {
  const a = await order()
  await expireAll()
  await webhook(a.razorpay.orderId, a.total * 100)
  expect(saved(a.id)).toEqual({ status: 'confirmed', payment_status: 'paid' })
  expect(stock()).toBe(4)

  const b = await order()
  await expireAll()
  store.sql.query('UPDATE products SET stock = 0 WHERE slug = ?').run(slug)
  await webhook(b.razorpay.orderId, b.total * 100)
  expect(saved(b.id)).toEqual({ status: 'cancelled', payment_status: 'paid' })
  expect(stock()).toBe(0)
})
