import { afterAll, beforeAll, describe, expect, test } from 'bun:test'

import { makeApi, ORIGIN } from './apiHelper'
import { hasMongo } from './mongoTest'

const d = describe.skipIf(!hasMongo)

d('catalogue API on MongoDB', () => {
  let api: Awaited<ReturnType<typeof makeApi>>
  beforeAll(async () => void (api = await makeApi()))
  afterAll(async () => api?.close())

  test('the storefront data endpoint serves the seeded catalogue with weaves', async () => {
    const data = (await (await api.request('/api/store')).json()) as any
    expect(data.products.length).toBeGreaterThan(0)
    expect(data.categories.length).toBeGreaterThan(0)
    expect(data.products.find((p: any) => p.slug === 'meera-kanjivaram-silk-saree').weave).toBe('Kanjeevaram')
    expect(JSON.stringify(data)).not.toContain('razorpayOrderId')
  })

  test('owner can create a collection and put a ready-to-ship product in it', async () => {
    const made = await api.admin('/api/admin/categories', 'POST', { name: 'Haldi Edit', slug: 'haldi-edit', kind: 'collection', sort: 9, description: 'x'.repeat(900), image: '' })
    expect(made.status).toBe(201)
    const dup = await api.admin('/api/admin/categories', 'POST', { name: 'Haldi Edit', slug: 'haldi-edit', kind: 'collection', sort: 9, description: '', image: '' })
    expect(dup.status).toBe(409)
    const product = await api.admin('/api/admin/products', 'POST', { name: 'Yellow Patola', slug: 'yellow-patola', price: 5000, stock: 2, category: 'sarees', collections: ['haldi-edit'], description: 'd', weave: 'Patola', readyToShip: true })
    expect(product.status).toBe(201)
    expect((await api.admin('/api/admin/products', 'POST', { name: 'Yellow Patola', slug: 'yellow-patola', price: 5000, stock: 2, category: 'sarees', collections: [], description: 'd' })).status).toBe(409)
    const data = (await (await api.request('/api/store')).json()) as any
    expect(data.categories.find((c: any) => c.slug === 'haldi-edit').description.length).toBe(900)
    expect(data.products.find((p: any) => p.slug === 'yellow-patola')).toMatchObject({ weave: 'Patola', readyToShip: true, collections: ['haldi-edit'] })
  })

  test('admin product update, slug clash, delete and missing ids', async () => {
    const created = (await (await api.admin('/api/admin/products', 'POST', { name: 'Temp Saree', slug: 'temp-saree', price: 100, stock: 1, category: 'sarees', collections: [], description: 'd' })).json()) as any
    const id = created.product.id
    const upd = await api.admin(`/api/admin/products/${id}`, 'PUT', { name: 'Temp Saree 2', slug: 'temp-saree', price: 150, stock: 9, category: 'sarees', collections: [], description: 'd' })
    expect(upd.status).toBe(200)
    expect(((await upd.json()) as any).product).toMatchObject({ name: 'Temp Saree 2', price: 150, stock: 9 })
    expect((await api.admin(`/api/admin/products/${id}`, 'PUT', { name: 'Other Saree', slug: 'yellow-patola', price: 1, stock: 1, category: 'sarees', collections: [], description: 'd' })).status).toBe(409)
    expect((await api.admin('/api/admin/products/nope', 'PUT', { name: 'Other Saree', slug: 'zzz-saree', price: 1, stock: 1, category: 'sarees', collections: [], description: 'd' })).status).toBe(404)
    expect((await api.admin(`/api/admin/products/${id}`, 'DELETE')).status).toBe(200)
    expect((await api.admin(`/api/admin/products/${id}`, 'DELETE')).status).toBe(404)
    expect((await api.admin('/api/admin/products', 'POST', { name: '', slug: 'Bad Slug', price: -1 })).status).toBe(400)
  })

  test('category update and delete', async () => {
    const id = ((await (await api.admin('/api/admin/categories', 'POST', { name: 'Tmp', slug: 'tmp-cat', kind: 'category', sort: 1, description: '', image: '' })).json()) as any).id
    expect((await api.admin(`/api/admin/categories/${id}`, 'PUT', { name: 'Tmp2', slug: 'tmp-cat', kind: 'category', sort: 2, description: '', image: '' })).status).toBe(200)
    expect((await api.admin(`/api/admin/categories/${id}`, 'PUT', { name: 'Tmp2', slug: 'haldi-edit', kind: 'category', sort: 2, description: '', image: '' })).status).toBe(409)
    expect((await api.admin('/api/admin/categories/none', 'PUT', { name: 'Tee', slug: 'tee-cat', kind: 'category', sort: 2, description: '', image: '' })).status).toBe(404)
    expect((await api.admin(`/api/admin/categories/${id}`, 'DELETE')).status).toBe(200)
    expect((await api.admin(`/api/admin/categories/${id}`, 'DELETE')).status).toBe(404)
  })

  test('without ImageKit, photos are kept in MongoDB and videos are refused', async () => {
    expect((await api.admin('/api/admin/videos', 'POST', new Uint8Array(20), 'video/mp4')).status).toBe(501)
    const up = await api.admin('/api/admin/images', 'POST', { data: 'data:image/png;base64,iVBORw0KGgo=' })
    expect(up.status).toBe(201)
    const { url } = (await up.json()) as any
    const img = await api.request(url)
    expect(img.status).toBe(200)
    expect(img.headers.get('content-type')).toBe('image/png')
    expect((await api.request('/api/images/missing')).status).toBe(404)
    expect((await api.admin('/api/admin/images', 'POST', { data: 'data:text/html;base64,PGI+' })).status).toBeGreaterThanOrEqual(400)
  })

  test('with an ImageKit key, photos and videos go to ImageKit and the https URL is returned', async () => {
    const ik = await makeApi({ IMAGEKIT_PRIVATE_KEY: 'private_test' })
    const real = globalThis.fetch
    const auths: string[] = []
    globalThis.fetch = (async (_u: any, init: any) => {
      auths.push(init.headers.Authorization)
      return new Response(JSON.stringify({ url: `https://ik.imagekit.io/demo/hots/${auths.length}.bin` }), { status: 200 })
    }) as any
    try {
      const img = await ik.admin('/api/admin/images', 'POST', { data: 'data:image/png;base64,iVBORw0KGgo=' })
      expect(img.status).toBe(201)
      expect(((await img.json()) as any).url).toStartWith('https://ik.imagekit.io/demo/')
      const bytes = new Uint8Array(100)
      bytes.set([...'ftyp'].map((c) => c.charCodeAt(0)), 4)
      const vid = await ik.admin('/api/admin/videos', 'POST', bytes, 'video/mp4')
      expect(vid.status).toBe(201)
      expect(auths.every((a) => a === `Basic ${btoa('private_test:')}`)).toBe(true)
      expect((await ik.admin('/api/admin/videos', 'POST', 'not a video', 'video/mp4')).status).toBe(400)
    } finally {
      globalThis.fetch = real
      await ik.close(false)
    }
  })

  test('settings can be read and saved by the owner', async () => {
    const { settings } = (await (await api.admin('/api/admin/settings')).json()) as any
    const saved = await api.admin('/api/admin/settings', 'PUT', { ...settings, whatsappNumber: '919999999999' })
    expect(saved.status).toBe(200)
    expect((((await (await api.admin('/api/admin/settings')).json()) as any).settings.whatsappNumber)).toBe('919999999999')
    expect(JSON.stringify(await (await api.request('/api/config')).json())).not.toContain('test-pass')
  })

  test('coupons: owner CRUD, shopper validation and expiry rules', async () => {
    const v = { code: 'APITEST', type: 'percent', value: 10, minSubtotal: 1000, active: true, expiresAt: null, description: 'x' }
    expect((await api.admin('/api/admin/coupons', 'POST', v)).status).toBe(201)
    expect((await api.admin('/api/admin/coupons', 'POST', v)).status).toBe(409)
    const ok = await api.json('/api/coupons/validate', 'POST', { code: 'apitest', subtotal: 2000 })
    expect(ok.status).toBe(200)
    expect(((await ok.json()) as any).discount).toBe(200)
    expect((await api.json('/api/coupons/validate', 'POST', { code: 'APITEST', subtotal: 100 })).status).toBe(400)
    expect((await api.json('/api/coupons/validate', 'POST', { code: 'NOPE', subtotal: 5000 })).status).toBe(400)
    expect((await api.admin('/api/admin/coupons/APITEST', 'PUT', { ...v, code: 'APITEST2', active: false })).status).toBe(200)
    expect((await api.json('/api/coupons/validate', 'POST', { code: 'APITEST2', subtotal: 2000 })).status).toBe(400)
    expect((await api.admin('/api/admin/coupons/GONE', 'PUT', v)).status).toBe(404)
    expect((await api.admin('/api/admin/coupons/APITEST2', 'DELETE')).status).toBe(200)
    expect((await api.admin('/api/admin/coupons/APITEST2', 'DELETE')).status).toBe(404)
    expect((((await (await api.admin('/api/admin/coupons')).json()) as any).coupons as any[]).some((c) => c.code === 'APITEST2')).toBe(false)
  })

  test('reviews: a guest review stays hidden until the owner approves it', async () => {
    const slug = 'meera-kanjivaram-silk-saree'
    const before = (await (await api.request(`/api/products/${slug}/reviews`)).json()) as any
    expect((await api.json('/api/reviews', 'POST', { slug, name: 'A', rating: 9, body: 'short' })).status).toBe(400)
    expect((await api.json('/api/reviews', 'POST', { slug: 'missing', name: 'A', rating: 5, body: 'a long enough review' })).status).toBe(404)
    expect((await api.json('/api/reviews', 'POST', { slug, name: 'Asha', rating: 5, title: 'Lovely', body: 'Beautiful saree, great weave.' })).status).toBe(200)
    expect(((await (await api.request(`/api/products/${slug}/reviews`)).json()) as any).reviews.length).toBe(before.reviews.length)
    const pending = (((await (await api.admin('/api/admin/reviews')).json()) as any).reviews as any[]).find((r) => r.name === 'Asha')
    expect(pending).toMatchObject({ status: 'pending', productName: expect.any(String) })
    expect((await api.admin(`/api/admin/reviews/${pending.id}`, 'PUT', { status: 'approved' })).status).toBe(200)
    expect(((await (await api.request(`/api/products/${slug}/reviews`)).json()) as any).reviews.length).toBe(before.reviews.length + 1)
    expect((await api.admin(`/api/admin/reviews/${pending.id}`, 'DELETE')).status).toBe(200)
    expect((await api.admin(`/api/admin/reviews/${pending.id}`, 'DELETE')).status).toBe(404)
  })

  test('newsletter, appointments and the owner lists', async () => {
    expect((await api.json('/api/newsletter', 'POST', { email: 'Fan@Example.com' })).status).toBe(200)
    expect((await api.json('/api/newsletter', 'POST', { email: 'fan@example.com' })).status).toBe(200)
    expect((await (await api.admin('/api/admin/newsletter')).text()).match(/fan@example\.com/g)?.length).toBe(1)

    const day = new Date(Date.now() + 19_800_000 + 3 * 86_400_000).toISOString().slice(0, 10)
    const slot = { name: 'Riya', phone: '9876500000', date: day, time: '11:00', note: '' }
    const times = ((await import('../src/shared/types')).SLOTS as string[])
    slot.time = times[0]
    expect((await api.json('/api/appointments', 'POST', slot)).status).toBe(200)
    expect((await api.json('/api/appointments', 'POST', { ...slot, phone: '9111111111' })).status).toBe(409)
    expect((await api.json('/api/appointments', 'POST', { ...slot, date: '2001-01-01' })).status).toBe(400)
    const list = (((await (await api.admin('/api/admin/appointments')).json()) as any).appointments as any[])
    expect(list.length).toBe(1)
    expect((await api.admin(`/api/admin/appointments/${list[0].id}`, 'POST', { status: 'cancelled' })).status).toBe(200)
    expect((await api.json('/api/appointments', 'POST', { ...slot, phone: '9111111111' })).status).toBe(200)
  })

  test('product page share tags are filled in without Cloudflare', async () => {
    const page = await api.request('/product/meera-kanjivaram-silk-saree')
    expect(page.status).toBe(200)
    const html = await page.text()
    expect(html).toContain('| HOTS</title>')
    expect(html).not.toContain('content="old"')
    const unknown = await (await api.request('/product/not-a-product')).text()
    expect(unknown).toContain('content="old"')
    const sitemap = await (await api.request('/sitemap.xml')).text()
    expect(sitemap).toContain('meera-kanjivaram-silk-saree')
    expect(await (await api.request('/robots.txt')).text()).toContain(`${ORIGIN}/sitemap.xml`)
  })

  test('health check, protected cron route, and no secrets in responses', async () => {
    expect(await (await api.request('/api/health?db=1')).json()).toEqual({ ok: true, database: 'connected' })
    expect((await api.request('/api/cron/expire')).status).toBe(401)
    const cron = await makeApi({ CRON_SECRET: 'cron-secret' })
    try {
      expect((await cron.request('/api/cron/expire', { headers: { authorization: 'Bearer wrong' } })).status).toBe(401)
      const ok = await cron.request('/api/cron/expire', { headers: { authorization: 'Bearer cron-secret' } })
      expect(ok.status).toBe(200)
      expect(((await ok.json()) as any).expired).toBe(0)
    } finally {
      await cron.close(false)
    }
  })
})
