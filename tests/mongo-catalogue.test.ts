import { afterAll, beforeAll, describe, expect, test } from 'bun:test'

import { seedCategories, seedProducts } from '../src/data/seed'
import * as store from '../src/worker/store/catalogue'
import { closeMongo, freshStore, hasMongo } from './mongoTest'

const d = describe.skipIf(!hasMongo)
if (!hasMongo) console.warn('Skipping MongoDB tests: set MONGODB_URI in .dev.vars or TEST_MONGODB_URI.')

d('MongoDB catalogue store (real database)', () => {
  let ctx: Awaited<ReturnType<typeof freshStore>>
  beforeAll(async () => void (ctx = await freshStore()))
  afterAll(async () => {
    await ctx?.drop()
    await closeMongo()
  })

  test('first run seeds demo data once, with weaves guessed from names', async () => {
    const products = await store.listProducts(ctx.db)
    expect(products.length).toBe(seedProducts.length)
    expect((await store.listCategories(ctx.db)).length).toBe(seedCategories.length)
    expect(products.find((p) => p.slug === 'meera-kanjivaram-silk-saree')?.weave).toBe('Kanjeevaram')
    const settings = await store.loadSettings(ctx.db)
    expect(settings.siteName ?? settings).toBeTruthy()
    // Opening the same database again does not seed twice or restore deleted products.
    const first = products[0]
    expect(await store.deleteProduct(ctx.db, first.id)).toBe(true)
    const { openStore } = await import('../src/worker/store/core')
    await openStore(ctx.env)
    expect((await store.listProducts(ctx.db)).length).toBe(seedProducts.length - 1)
  })

  test('product CRUD: create, duplicate slug, update, slug clash, delete', async () => {
    const input = { slug: 'crud-saree', name: 'CRUD Saree', description: 'd', fabric: 'Silk', weave: 'Patola', readyToShip: true, care: '', price: 5000, compareAt: 6000, category: 'sarees', collections: ['x'], occasions: [], colors: [{ name: 'Red', hex: '#ff0000' }], sizes: [], images: ['https://a/b.png'], stock: 3, badge: null, featured: false, isNew: true, bestseller: false }
    expect(await store.createProduct(ctx.db, 'prd-crud', input)).toBe(true)
    expect(await store.createProduct(ctx.db, 'prd-crud2', input)).toBe(false)
    const got = await store.getProduct(ctx.db, 'crud-saree')
    expect(got).toMatchObject({ id: 'prd-crud', name: 'CRUD Saree', weave: 'Patola', readyToShip: true, compareAt: 6000, reviewCount: 0, collections: ['x'] })
    expect(got?.rating).toBeUndefined()
    expect(await store.updateProduct(ctx.db, 'prd-crud', { ...input, name: 'Renamed', price: 4500 })).toBe('ok')
    expect((await store.getProduct(ctx.db, 'crud-saree'))?.price).toBe(4500)
    expect(await store.createProduct(ctx.db, 'prd-other', { ...input, slug: 'other-saree' })).toBe(true)
    expect(await store.updateProduct(ctx.db, 'prd-other', { ...input, slug: 'crud-saree' })).toBe('slug-taken')
    expect(await store.updateProduct(ctx.db, 'nope', input)).toBe('missing')
    expect(await store.productSlugTaken(ctx.db, 'crud-saree')).toBe(true)
    expect(await store.productSlugTaken(ctx.db, 'crud-saree', 'prd-crud')).toBe(false)
    expect(await store.deleteProduct(ctx.db, 'prd-crud')).toBe(true)
    expect(await store.deleteProduct(ctx.db, 'prd-crud')).toBe(false)
    expect(await store.getProduct(ctx.db, 'crud-saree')).toBeNull()
  })

  test('category CRUD and ordering', async () => {
    const base = { slug: 'cat-a', name: 'Zed', description: '', image: '', kind: 'collection' as const, sort: -5 }
    expect(await store.createCategory(ctx.db, 'cat-a', base)).toBe(true)
    expect(await store.createCategory(ctx.db, 'cat-b', base)).toBe(false)
    expect((await store.listCategories(ctx.db))[0].id).toBe('cat-a')
    expect(await store.updateCategory(ctx.db, 'cat-a', { ...base, name: 'Alpha' })).toBe('ok')
    expect(await store.updateCategory(ctx.db, 'zzz', base)).toBe('missing')
    expect(await store.createCategory(ctx.db, 'cat-c', { ...base, slug: 'cat-c' })).toBe(true)
    expect(await store.updateCategory(ctx.db, 'cat-c', { ...base, slug: 'cat-a' })).toBe('slug-taken')
    expect(await store.deleteCategory(ctx.db, 'cat-a')).toBe(true)
    expect(await store.deleteCategory(ctx.db, 'cat-a')).toBe(false)
    await store.deleteCategory(ctx.db, 'cat-c')
  })

  test('settings save, reload and keep the brand-name fix', async () => {
    const s = await store.loadSettings(ctx.db)
    await store.saveSettings(ctx.db, { ...s, whatsappNumber: '919999999999', announcement: 'Welcome to House of Sarees' } as typeof s)
    const again = await store.loadSettings(ctx.db)
    expect(again.whatsappNumber).toBe('919999999999')
    expect(again.announcement).toBe('Welcome to House of the Sarees')
  })

  test('images store and read back; unknown id is null', async () => {
    await store.saveImage(ctx.db, 'img-1', 'image/png', 'iVBORw0KGgo=')
    expect(await store.getImage(ctx.db, 'img-1')).toEqual({ mime: 'image/png', data: 'iVBORw0KGgo=' })
    expect(await store.getImage(ctx.db, 'missing')).toBeNull()
  })

  test('reviews: pending is hidden, approving updates the rating, admin list has product names', async () => {
    const slug = (await store.listProducts(ctx.db))[0].slug
    const before = await store.getProduct(ctx.db, slug)
    await store.createReview(ctx.db, 'rev-test-1', { productSlug: slug, name: 'Asha', rating: 1, title: 't', body: 'a long enough review' })
    expect(await store.countPendingReviews(ctx.db, slug)).toBeGreaterThanOrEqual(1)
    expect((await store.listApprovedReviews(ctx.db, slug)).find((r) => r.id === 'rev-test-1')).toBeUndefined()
    expect((await store.getProduct(ctx.db, slug))?.reviewCount).toBe(before?.reviewCount)
    expect(await store.setReviewStatus(ctx.db, 'rev-test-1', 'approved')).toBe(true)
    const after = await store.getProduct(ctx.db, slug)
    expect(after?.reviewCount).toBe((before?.reviewCount ?? 0) + 1)
    expect((await store.listApprovedReviews(ctx.db, slug)).some((r) => r.id === 'rev-test-1')).toBe(true)
    const admin = await store.listReviewsForAdmin(ctx.db)
    expect(admin.find((r) => r.id === 'rev-test-1')?.productName).toBe((await store.getProduct(ctx.db, slug))?.name)
    expect(await store.setReviewStatus(ctx.db, 'nope', 'approved')).toBe(false)
    expect(await store.deleteReview(ctx.db, 'rev-test-1')).toBe(true)
    expect(await store.deleteReview(ctx.db, 'rev-test-1')).toBe(false)
  })

  test('coupons: find is case-insensitive, create/duplicate, rename, delete', async () => {
    const v = { code: 'TESTX', type: 'percent' as const, value: 10, minSubtotal: 1000, active: true, expiresAt: null, description: 'd' }
    expect(await store.createCoupon(ctx.db, v)).toBe(true)
    expect(await store.createCoupon(ctx.db, v)).toBe(false)
    expect(await store.findCoupon(ctx.db, ' testx ')).toMatchObject({ code: 'TESTX', value: 10, used: 0, active: true })
    expect(await store.updateCoupon(ctx.db, 'TESTX', { ...v, value: 20 })).toBe('ok')
    expect((await store.findCoupon(ctx.db, 'TESTX'))?.value).toBe(20)
    expect(await store.updateCoupon(ctx.db, 'TESTX', { ...v, code: 'RENAMED' })).toBe('ok')
    expect(await store.findCoupon(ctx.db, 'TESTX')).toBeNull()
    expect((await store.findCoupon(ctx.db, 'RENAMED'))?.value).toBe(10)
    await store.createCoupon(ctx.db, { ...v, code: 'OTHER1' })
    expect(await store.updateCoupon(ctx.db, 'OTHER1', { ...v, code: 'RENAMED' })).toBe('code-taken')
    expect(await store.updateCoupon(ctx.db, 'GONE', v)).toBe('missing')
    expect((await store.listCoupons(ctx.db)).map((c) => c.code)).toContain('RENAMED')
    expect(await store.deleteCoupon(ctx.db, 'RENAMED')).toBe(true)
    expect(await store.deleteCoupon(ctx.db, 'RENAMED')).toBe(false)
    await store.deleteCoupon(ctx.db, 'OTHER1')
  })

  test('newsletter ignores duplicates', async () => {
    await store.addSubscriber(ctx.db, 'a@b.co')
    await store.addSubscriber(ctx.db, 'a@b.co')
    await store.addSubscriber(ctx.db, 'c@d.co')
    const list = await store.listSubscribers(ctx.db)
    expect(list.filter((e) => e === 'a@b.co').length).toBe(1)
    expect(list).toContain('c@d.co')
  })

  test('appointments: a slot can be booked once, cancelling frees it, open count works', async () => {
    const slot = { name: 'N', phone: '9876543210', date: '2099-01-10', time: '11:00', note: '' }
    expect(await store.createAppointment(ctx.db, { ...slot, id: 'ap-1' })).toBe(true)
    expect(await store.createAppointment(ctx.db, { ...slot, id: 'ap-2', phone: '9111111111' })).toBe(false)
    expect(await store.countOpenAppointments(ctx.db, '9876543210', '2099-01-01')).toBe(1)
    await store.setAppointmentStatus(ctx.db, 'ap-1', 'confirmed')
    expect((await store.listAppointments(ctx.db)).find((a) => a.id === 'ap-1')?.status).toBe('confirmed')
    await store.setAppointmentStatus(ctx.db, 'ap-1', 'cancelled')
    expect(await store.countOpenAppointments(ctx.db, '9876543210', '2099-01-01')).toBe(0)
    expect(await store.createAppointment(ctx.db, { ...slot, id: 'ap-3', phone: '9222222222' })).toBe(true)
    // A cancelled booking cannot be revived.
    await store.setAppointmentStatus(ctx.db, 'ap-1', 'confirmed')
    expect((await store.listAppointments(ctx.db)).find((a) => a.id === 'ap-1')?.status).toBe('cancelled')
  })

  test('returns: one request per order, status updates', async () => {
    expect(await store.createReturn(ctx.db, 'rt-1', 'HOTS-1', 'exchange', 'wrong size')).toBe(true)
    expect(await store.createReturn(ctx.db, 'rt-2', 'HOTS-1', 'return', 'again')).toBe(false)
    expect((await store.listReturns(ctx.db))[0]).toEqual({ id: 'rt-1', orderId: 'HOTS-1', type: 'exchange', reason: 'wrong size', status: 'requested' })
    await store.setReturnStatus(ctx.db, 'rt-1', 'approved')
    expect((await store.listReturns(ctx.db))[0].status).toBe('approved')
  })
})
