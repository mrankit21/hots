import { Database } from 'bun:sqlite'
import { expect, mock, test } from 'bun:test'

// Sign every request in as the store owner.

const { app } = await import('../src/worker/index')
const { ensureDb } = await import('../src/worker/db')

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

function fakeR2() {
  const files = new Map<string, { bytes: Uint8Array; type: string }>()
  return {
    put: async (key: string, bytes: Uint8Array, o: any) => void files.set(key, { bytes, type: o.httpMetadata.contentType }),
    head: async (key: string) => files.has(key) ? { size: files.get(key)!.bytes.length, httpMetadata: { contentType: files.get(key)!.type } } : null,
    get: async (key: string, o?: any) => {
      const file = files.get(key)
      return file ? { body: o ? file.bytes.slice(o.range.offset, o.range.offset + o.range.length) : file.bytes } : null
    },
  } as any
}

const env = (db: any, extra = {}) => ({ DB: db, APP_ORIGIN: 'https://shop.test', ADMIN_PASSWORD: 'test-pass', ...extra }) as any
const send = async (e: any, path: string, method: string, body: any, type = 'application/json') => {
  const login = await app.request('https://shop.test/api/admin/login', { method: 'POST', body: JSON.stringify({ password: 'test-pass' }), headers: { Origin: 'https://shop.test', 'Content-Type': 'application/json' } }, e)
  const cookie = login.headers.get('set-cookie')!.split(';')[0]
  return app.request(`https://shop.test${path}`, { method, body, headers: { Origin: 'https://shop.test', 'Content-Type': type, Cookie: cookie } }, e)
}

async function setup(extra = {}) {
  const store = fakeD1()
  await ensureDb(store.db)
  store.sql.query("INSERT INTO admins (user_sub, role, created_at) VALUES ('owner', 'owner', 0)").run()
  return { ...store, env: env(store.db, extra) }
}

test('seed products get a weave', async () => {
  const { sql } = await setup()
  expect((sql.query("SELECT weave FROM products WHERE slug = 'meera-kanjivaram-silk-saree'").get() as any).weave).toBe('Kanjeevaram')
})

test('an existing database is upgraded without losing products', async () => {
  const old = await setup()
  old.sql.query('ALTER TABLE products DROP COLUMN weave').run()
  old.sql.query('ALTER TABLE products DROP COLUMN ready_to_ship').run()
  const before = (old.sql.query('SELECT COUNT(*) n FROM products').get() as any).n
  await ensureDb({ ...old.db })
  const row = old.sql.query("SELECT COUNT(*) n, SUM(weave != '') w FROM products").get() as any
  expect(row.n).toBe(before)
  expect(row.w).toBeGreaterThan(0)
})

test('owner can create a collection and put a ready-to-ship product in it', async () => {
  const s = await setup()
  const made = await send(s.env, '/api/admin/categories', 'POST', JSON.stringify({ name: 'Haldi Edit', slug: 'haldi-edit', kind: 'collection', sort: 9, description: 'x'.repeat(900), image: '' }))
  expect(made.status).toBeLessThan(300)
  const product = await send(s.env, '/api/admin/products', 'POST', JSON.stringify({ name: 'Yellow Patola', slug: 'yellow-patola', price: 5000, stock: 2, category: 'sarees', collections: ['haldi-edit'], description: 'd', weave: 'Patola', readyToShip: true }))
  expect(product.status).toBe(201)
  const data = (await (await app.request('https://shop.test/api/store', {}, s.env)).json()) as any
  expect(data.categories.find((c: any) => c.slug === 'haldi-edit').description.length).toBe(900)
  expect(data.products.find((p: any) => p.slug === 'yellow-patola')).toMatchObject({ weave: 'Patola', readyToShip: true, collections: ['haldi-edit'] })
})

test('videos upload to R2 and support byte ranges', async () => {
  const s = await setup({ MEDIA: fakeR2() })
  const bytes = new Uint8Array(100)
  bytes.set([...'ftyp'].map((c) => c.charCodeAt(0)), 4)
  const up = await send(s.env, '/api/admin/videos', 'POST', bytes, 'video/mp4')
  expect(up.status).toBe(201)
  const { url } = (await up.json()) as any
  const part = await app.request(`https://shop.test${url}`, { headers: { Range: 'bytes=0-9' } }, s.env)
  expect(part.status).toBe(206)
  expect(part.headers.get('content-range')).toBe('bytes 0-9/100')
  expect((await part.arrayBuffer()).byteLength).toBe(10)
  expect((await send(s.env, '/api/admin/videos', 'POST', 'not a video', 'video/mp4')).status).toBe(400)
})

test('video upload is refused without R2, photos still work', async () => {
  const s = await setup()
  expect((await send(s.env, '/api/admin/videos', 'POST', new Uint8Array(20), 'video/mp4')).status).toBe(501)
  const up = await send(s.env, '/api/admin/images', 'POST', JSON.stringify({ data: 'data:image/png;base64,iVBORw0KGgo=' }))
  const { url } = (await up.json()) as any
  expect((await app.request(`https://shop.test${url}`, {}, s.env)).status).toBe(200)
})

test('with an ImageKit key, uploads go to ImageKit and the https URL is returned', async () => {
  const s = await setup({ IMAGEKIT_PRIVATE_KEY: 'private_test' })
  const real = globalThis.fetch
  let auth = ''
  globalThis.fetch = (async (_u: any, init: any) => {
    auth = init.headers.Authorization
    return new Response(JSON.stringify({ url: 'https://ik.imagekit.io/demo/hots/images/a.png' }), { status: 200 })
  }) as any
  try {
    const png = 'data:image/png;base64,iVBORw0KGgo='
    const res = await send(s.env, '/api/admin/images', 'POST', JSON.stringify({ data: png }))
    expect(res.status).toBe(201)
    expect((await res.json()).url).toBe('https://ik.imagekit.io/demo/hots/images/a.png')
    expect(auth).toBe(`Basic ${btoa('private_test:')}`)
  } finally {
    globalThis.fetch = real
  }
})
