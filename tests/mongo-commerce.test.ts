import { afterAll, beforeAll, describe, expect, test } from 'bun:test'

import * as catalogue from '../src/worker/store/catalogue'
import * as shop from '../src/worker/store/commerce'
import type { NewOrder } from '../src/worker/store/commerce'
import { closeMongo, freshStore, hasMongo } from './mongoTest'

const d = describe.skipIf(!hasMongo)
if (!hasMongo) console.warn('Skipping MongoDB tests: set MONGODB_URI in .dev.vars or TEST_MONGODB_URI.')

d('MongoDB commerce store (real database)', () => {
  let ctx: Awaited<ReturnType<typeof freshStore>>
  let slug = ''
  let n = 0

  beforeAll(async () => {
    ctx = await freshStore()
    slug = (await catalogue.listProducts(ctx.db))[0].slug
  })
  afterAll(async () => {
    await ctx?.drop()
    await closeMongo()
  })

  const stock = async () => (await catalogue.getProduct(ctx.db, slug))!.stock
  const setStock = (value: number) => ctx.db.collection('products').updateOne({ slug }, { $set: { stock: value } })
  const coupon = async (code: string) => (await catalogue.findCoupon(ctx.db, code))!.used

  function makeOrder(over: Partial<NewOrder> & { qty?: number } = {}): NewOrder {
    const qty = over.qty ?? 1
    const method = over.paymentMethod ?? 'razorpay'
    return {
      id: `HOTS-T${++n}`, email: 'Buyer@Test.co', phone: '9876543210', name: 'Buyer',
      address: { name: 'Buyer', phone: '9876543210', line1: '1 Road', line2: '', city: 'Delhi', state: 'Delhi', pincode: '110001' },
      items: [{ slug, name: 'Saree', image: '', price: 1000, qty }],
      subtotal: 1000 * qty, discount: 0, shipping: 0, total: 1000 * qty, couponCode: null,
      paymentMethod: method, paymentStatus: method === 'cod' ? 'cod' : 'pending', status: 'placed',
      history: [{ status: 'placed', at: Date.now() }], razorpayOrderId: method === 'razorpay' ? `rzp_${n}` : null, createdAt: Date.now(),
      ...over,
    }
  }
  const saved = async (id: string) => {
    const o = (await shop.getOrder(ctx.db, id))!
    return { status: o.status, paymentStatus: o.paymentStatus }
  }
  const expireAll = () => shop.expirePendingOrders(ctx.db, Date.now() + shop.PENDING_TTL_MS + 1000)

  test('placing an order saves it, takes stock and counts the coupon', async () => {
    await setStock(5)
    const before = await coupon('WELCOME10')
    const o = makeOrder({ qty: 2, couponCode: 'WELCOME10' })
    expect(await shop.placeOrder(ctx.db, o)).toBe(true)
    expect(await stock()).toBe(3)
    expect(await coupon('WELCOME10')).toBe(before + 1)
    const got = await shop.getOrder(ctx.db, o.id)
    expect(got).toMatchObject({ id: o.id, email: 'Buyer@Test.co', total: 2000, razorpayOrderId: o.razorpayOrderId, items: [{ slug, qty: 2 }] })
    expect(shop.publicOrder(got!)).not.toHaveProperty('razorpayOrderId')
    expect(await shop.findOrderByRazorpayId(ctx.db, o.razorpayOrderId!)).toEqual({ id: o.id, total: 2000 })
    await shop.changeOrderStatus(ctx.db, o.id, 'cancelled')
    await shop.releaseCoupon(ctx.db, 'WELCOME10')
  })

  test('ordering more than is in stock changes nothing', async () => {
    await setStock(1)
    expect(await shop.placeOrder(ctx.db, makeOrder({ qty: 2 }))).toBe(false)
    expect(await stock()).toBe(1)
  })

  test('a multi-item order that is short on one item puts the first item back', async () => {
    const [a, b] = await catalogue.listProducts(ctx.db)
    await ctx.db.collection('products').updateOne({ slug: a.slug }, { $set: { stock: 4 } })
    await ctx.db.collection('products').updateOne({ slug: b.slug }, { $set: { stock: 0 } })
    const order = makeOrder({ items: [{ slug: a.slug, name: a.name, image: '', price: 1, qty: 2 }, { slug: b.slug, name: b.name, image: '', price: 1, qty: 1 }] })
    expect(await shop.placeOrder(ctx.db, order)).toBe(false)
    expect((await catalogue.getProduct(ctx.db, a.slug))!.stock).toBe(4)
    expect(await shop.getOrder(ctx.db, order.id)).toBeNull()
  })

  test('12 buyers at once for 5 items: exactly 5 orders succeed and stock never goes negative', async () => {
    await setStock(5)
    const results = await Promise.all(Array.from({ length: 12 }, () => shop.placeOrder(ctx.db, makeOrder({ paymentMethod: 'cod' }))))
    expect(results.filter(Boolean).length).toBe(5)
    expect(await stock()).toBe(0)
  })

  test('the matching payment confirms once, even when verify and webhook run together', async () => {
    await setStock(5)
    const o = makeOrder({ qty: 2, couponCode: 'WELCOME10' })
    await shop.placeOrder(ctx.db, o)
    const used = await coupon('WELCOME10')
    await Promise.all([shop.markPaid(ctx.db, o.id), shop.markPaid(ctx.db, o.id), shop.markPaid(ctx.db, o.id)])
    expect(await saved(o.id)).toEqual({ status: 'confirmed', paymentStatus: 'paid' })
    expect((await shop.getOrder(ctx.db, o.id))!.history.filter((h) => h.status === 'confirmed').length).toBe(1)
    expect(await stock()).toBe(3)
    expect(await coupon('WELCOME10')).toBe(used)
    expect(await expireAll()).toBe(0)
    await shop.changeOrderStatus(ctx.db, o.id, 'cancelled')
  })

  test('an abandoned online payment returns stock and coupon exactly once', async () => {
    await setStock(5)
    const o = makeOrder({ qty: 2, couponCode: 'WELCOME10' })
    await shop.placeOrder(ctx.db, o)
    const used = await coupon('WELCOME10')
    expect(await stock()).toBe(3)
    expect(await expireAll()).toBe(1)
    expect(await expireAll()).toBe(0)
    expect(await stock()).toBe(5)
    expect(await coupon('WELCOME10')).toBe(used - 1)
    expect(await saved(o.id)).toEqual({ status: 'cancelled', paymentStatus: 'failed' })
  })

  test('cash on delivery orders are never expired', async () => {
    await setStock(5)
    const o = makeOrder({ paymentMethod: 'cod' })
    await shop.placeOrder(ctx.db, o)
    expect(await expireAll()).toBe(0)
    expect((await saved(o.id)).status).toBe('placed')
  })

  test('a late payment reopens an expired order only while stock remains', async () => {
    await setStock(5)
    const a = makeOrder()
    await shop.placeOrder(ctx.db, a)
    await expireAll()
    await shop.markPaid(ctx.db, a.id)
    expect(await saved(a.id)).toEqual({ status: 'confirmed', paymentStatus: 'paid' })
    expect(await stock()).toBe(4)

    const b = makeOrder()
    await shop.placeOrder(ctx.db, b)
    await expireAll()
    await setStock(0)
    await shop.markPaid(ctx.db, b.id)
    expect(await saved(b.id)).toEqual({ status: 'cancelled', paymentStatus: 'paid' })
    expect(await stock()).toBe(0)
  })

  test('owner cancel gives stock back, reopen takes it again, and refuses when it is gone', async () => {
    await setStock(5)
    const o = makeOrder({ paymentMethod: 'cod', qty: 2 })
    await shop.placeOrder(ctx.db, o)
    expect(await stock()).toBe(3)
    expect(await shop.changeOrderStatus(ctx.db, o.id, 'cancelled')).toMatchObject({ order: { status: 'cancelled' } })
    expect(await stock()).toBe(5)
    expect(await shop.changeOrderStatus(ctx.db, o.id, 'cancelled')).toMatchObject({ order: { status: 'cancelled' } })
    expect(await stock()).toBe(5)
    await setStock(1)
    expect(await shop.changeOrderStatus(ctx.db, o.id, 'placed')).toEqual({ error: 'no-stock' })
    expect(await stock()).toBe(1)
    await setStock(5)
    expect(await shop.changeOrderStatus(ctx.db, o.id, 'placed')).toMatchObject({ order: { status: 'placed' } })
    expect(await stock()).toBe(3)
    expect(await shop.changeOrderStatus(ctx.db, 'missing', 'packed')).toEqual({ error: 'missing' })
  })

  test('delivering a cash-on-delivery order marks it paid, and history keeps every step', async () => {
    await setStock(5)
    const o = makeOrder({ paymentMethod: 'cod' })
    await shop.placeOrder(ctx.db, o)
    await shop.changeOrderStatus(ctx.db, o.id, 'shipped')
    const res = await shop.changeOrderStatus(ctx.db, o.id, 'delivered')
    expect('order' in res && res.order.paymentStatus).toBe('paid')
    expect((await shop.getOrder(ctx.db, o.id))!.history.map((h) => h.status)).toEqual(['placed', 'shipped', 'delivered'])
  })

  test('order emails are claimed once', async () => {
    expect(await shop.claimNotification(ctx.db, 'HOTS-N1')).toBe(true)
    expect(await shop.claimNotification(ctx.db, 'HOTS-N1')).toBe(false)
  })

  test('dashboard stats, order list and customers come from the saved orders', async () => {
    const stats = await shop.dashboardStats(ctx.db)
    const all = await shop.listOrders(ctx.db)
    expect(stats.orders).toBe(all.length)
    expect(stats.revenue).toBe(all.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0))
    expect(stats.products).toBe((await catalogue.listProducts(ctx.db)).length)
    expect(stats.salesByDay.length).toBe(7)
    expect(stats.recentOrders.length).toBeLessThanOrEqual(6)
    expect(stats.recentOrders[0]).not.toHaveProperty('razorpayOrderId')
    expect(stats.lowStock.every((p) => p.stock <= 5)).toBe(true)
    const customers = await shop.listCustomers(ctx.db)
    expect(customers.length).toBe(1)
    expect(customers[0]).toMatchObject({ email: 'Buyer@Test.co', signedUp: false })
    expect(customers[0].orders).toBe(all.filter((o) => o.status !== 'cancelled').length)
  })
})
