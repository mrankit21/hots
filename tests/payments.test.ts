import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { createHmac } from 'node:crypto'

import { expirePendingOrders, PENDING_TTL_MS } from '../src/worker/payments'
import { getOrder } from '../src/worker/store/commerce'
import { makeApi } from './apiHelper'
import { hasMongo } from './mongoTest'

const d = describe.skipIf(!hasMongo)
const hmac = (secret: string, data: string) => createHmac('sha256', secret).update(data).digest('hex')
const slug = 'meera-kanjivaram-silk-saree'

d('checkout and payments through the API on MongoDB', () => {
  let api: Awaited<ReturnType<typeof makeApi>>
  const realFetch = globalThis.fetch
  let counter = 0

  beforeAll(async () => {
    api = await makeApi({ RAZORPAY_KEY_ID: 'key', RAZORPAY_KEY_SECRET: 'secret', RAZORPAY_WEBHOOK_SECRET: 'hook' })
    // Razorpay's order-creation call is faked; MongoDB is real.
    globalThis.fetch = (async () => Response.json({ id: `order_${++counter}` })) as any
    const settings = ((await (await api.admin('/api/admin/settings')).json()) as any).settings
    await api.admin('/api/admin/settings', 'PUT', { ...settings, razorpayEnabled: true, codEnabled: true })
  })
  afterAll(async () => {
    globalThis.fetch = realFetch
    await api?.close()
  })
  beforeEach(async () => {
    // Every test starts with 5 in stock and no orders from earlier tests.
    await api.db.collection('orders').deleteMany({})
    await api.db.collection('products').updateOne({ slug }, { $set: { stock: 5 } })
  })

  const stock = async () => ((await api.db.collection('products').findOne({ slug })) as any).stock as number
  const saved = async (id: string) => {
    const o = (await getOrder(api.db, id))!
    return { status: o.status, paymentStatus: o.paymentStatus }
  }
  const expireAll = () => expirePendingOrders(api.db, Date.now() + PENDING_TTL_MS + 1000)
  const post = (path: string, body: string, headers: Record<string, string> = {}) => api.request(path, { method: 'POST', body, headers: { 'Content-Type': 'application/json', ...headers } })

  async function order(qty = 1, paymentMethod = 'razorpay', extra: Record<string, unknown> = {}) {
    const res = await api.json('/api/orders', 'POST', { email: 'a@b.co', name: 'Test Buyer', phone: '9876543210', paymentMethod, address: { line1: '1 Road', city: 'Delhi', state: 'Delhi', pincode: '110001' }, items: [{ slug, qty }], ...extra })
    expect(res.status).toBe(200)
    return (await res.json()) as { id: string; total: number; razorpay: { orderId: string } }
  }
  const verify = (id: string, razorpayOrderId: string, secret = 'secret') =>
    post(`/api/orders/${id}/verify`, JSON.stringify({ razorpay_order_id: razorpayOrderId, razorpay_payment_id: 'pay_1', razorpay_signature: hmac(secret, `${razorpayOrderId}|pay_1`) }))
  const webhook = (orderId: string, amount: number, secret = 'hook') => {
    const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { order_id: orderId, status: 'captured', currency: 'INR', amount } } } })
    return post('/api/razorpay/webhook', body, { 'x-razorpay-signature': hmac(secret, body) })
  }

  test('a valid signature from another order is rejected', async () => {
    const cheap = await order()
    const costly = await order(2)
    expect((await verify(costly.id, cheap.razorpay.orderId)).status).toBe(400)
    expect((await saved(costly.id)).paymentStatus).toBe('pending')
  })

  test('the matching signature confirms the order, and a forged one does not', async () => {
    const o = await order()
    expect((await verify(o.id, o.razorpay.orderId, 'wrong-secret')).status).toBe(400)
    expect((await verify(o.id, o.razorpay.orderId)).status).toBe(200)
    expect(await saved(o.id)).toEqual({ status: 'confirmed', paymentStatus: 'paid' })
    expect(await expireAll()).toBe(0)
    expect(await stock()).toBe(4)
    expect((await verify('HOTS-NOPE', 'x')).status).toBe(404)
  })

  test('an abandoned payment returns stock exactly once', async () => {
    const o = await order(2)
    expect(await stock()).toBe(3)
    expect(await expireAll()).toBe(1)
    expect(await expireAll()).toBe(0)
    expect(await stock()).toBe(5)
    expect(await saved(o.id)).toEqual({ status: 'cancelled', paymentStatus: 'failed' })
  })

  test('webhook checks signature and amount, and is safe to repeat', async () => {
    const o = await order()
    expect((await webhook(o.razorpay.orderId, o.total * 100, 'wrong')).status).toBe(400)
    await webhook(o.razorpay.orderId, 100)
    expect((await saved(o.id)).paymentStatus).toBe('pending')
    await Promise.all([webhook(o.razorpay.orderId, o.total * 100), webhook(o.razorpay.orderId, o.total * 100)])
    expect(await saved(o.id)).toEqual({ status: 'confirmed', paymentStatus: 'paid' })
    expect(await stock()).toBe(4)
  })

  test('late payment reopens an expired order only if stock remains', async () => {
    const a = await order()
    await expireAll()
    await webhook(a.razorpay.orderId, a.total * 100)
    expect(await saved(a.id)).toEqual({ status: 'confirmed', paymentStatus: 'paid' })
    expect(await stock()).toBe(4)

    const b = await order()
    await expireAll()
    await api.db.collection('products').updateOne({ slug }, { $set: { stock: 0 } })
    await webhook(b.razorpay.orderId, b.total * 100)
    expect(await saved(b.id)).toEqual({ status: 'cancelled', paymentStatus: 'paid' })
    expect(await stock()).toBe(0)
  })

  test('inventory: ordering more than is in stock is refused and nothing changes', async () => {
    const res = await api.json('/api/orders', 'POST', { email: 'a@b.co', name: 'Test Buyer', phone: '9876543210', paymentMethod: 'cod', address: { line1: '1 Road', city: 'Delhi', state: 'Delhi', pincode: '110001' }, items: [{ slug, qty: 6 }] })
    expect(res.status).toBeGreaterThanOrEqual(400)
    expect(res.status).toBeLessThan(500)
    expect(await stock()).toBe(5)
  })

  test('cash on delivery: order is placed, stock drops, the owner moves it along, tracking works', async () => {
    const o = await order(2, 'cod')
    expect(await stock()).toBe(3)
    expect(await saved(o.id)).toEqual({ status: 'placed', paymentStatus: 'cod' })
    const track = await api.request(`/api/orders/track?id=${o.id.toLowerCase()}&contact=A@B.co`)
    expect(track.status).toBe(200)
    expect(JSON.stringify(await track.json())).not.toContain('razorpay_order')
    expect((await api.request(`/api/orders/track?id=${o.id}&contact=wrong@x.co`)).status).toBe(404)
    expect((await api.admin(`/api/admin/orders/${o.id}`, 'PUT', { status: 'shipped' })).status).toBe(200)
    expect((await api.admin(`/api/admin/orders/${o.id}`, 'PUT', { status: 'bogus' })).status).toBe(400)
    expect((await api.admin('/api/admin/orders/HOTS-NONE', 'PUT', { status: 'shipped' })).status).toBe(404)
    const delivered = (await (await api.admin(`/api/admin/orders/${o.id}`, 'PUT', { status: 'delivered' })).json()) as any
    expect(delivered.order).toMatchObject({ status: 'delivered', paymentStatus: 'paid' })
    expect(delivered.order).not.toHaveProperty('razorpayOrderId')
    const orders = ((await (await api.admin('/api/admin/orders')).json()) as any).orders as any[]
    expect(orders.find((x) => x.id === o.id)).toBeTruthy()
    const customers = ((await (await api.admin('/api/admin/customers')).json()) as any).customers as any[]
    expect(customers.find((c) => c.email === 'a@b.co')).toMatchObject({ orders: expect.any(Number), signedUp: false })
  })

  test('returns: only for a delivered order, once, and the owner can approve it', async () => {
    const o = await order(1, 'cod')
    expect((await api.json('/api/returns', 'POST', { id: o.id, contact: 'a@b.co', reason: 'size' })).status).toBe(400)
    await api.admin(`/api/admin/orders/${o.id}`, 'PUT', { status: 'delivered' })
    expect((await api.json('/api/returns', 'POST', { id: o.id, contact: 'wrong@x.co', reason: 'size' })).status).toBe(404)
    expect((await api.json('/api/returns', 'POST', { id: o.id, contact: 'a@b.co', reason: 'size', type: 'exchange' })).status).toBe(200)
    expect((await api.json('/api/returns', 'POST', { id: o.id, contact: 'a@b.co', reason: 'again' })).status).toBe(409)
    const list = ((await (await api.admin('/api/admin/returns')).json()) as any).returns as any[]
    const mine = list.find((r) => r.orderId === o.id)
    expect(mine).toMatchObject({ type: 'exchange', status: 'requested' })
    expect((await api.admin(`/api/admin/returns/${mine.id}`, 'POST', { status: 'approved' })).status).toBe(200)
  })

  test('coupon use is counted on order and released when an unpaid order expires', async () => {
    const used = async () => ((await api.db.collection('coupons').findOne({ _id: 'WELCOME10' as never })) as any).used as number
    const before = await used()
    const o = await order(1, 'razorpay', { couponCode: 'WELCOME10' })
    expect(await used()).toBe(before + 1)
    await expireAll()
    expect(await used()).toBe(before)
    expect((await saved(o.id)).status).toBe('cancelled')
  })
})
