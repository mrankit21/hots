import { afterAll, beforeAll, describe, expect, spyOn, test } from 'bun:test'

import { app } from '../src/worker/index'
import { makeApi, ORIGIN } from './apiHelper'
import { hasMongo } from './mongoTest'

const d = describe.skipIf(!hasMongo)

d('admin authentication and error handling on MongoDB', () => {
  let api: Awaited<ReturnType<typeof makeApi>>
  beforeAll(async () => void (api = await makeApi()))
  afterAll(async () => api?.close())

  test('every admin route refuses a visitor who is not signed in', async () => {
    for (const [method, path] of [['GET', '/api/admin/stats'], ['GET', '/api/admin/orders'], ['GET', '/api/admin/customers'], ['GET', '/api/admin/products'], ['POST', '/api/admin/products'], ['PUT', '/api/admin/settings'], ['GET', '/api/admin/coupons'], ['GET', '/api/admin/reviews'], ['GET', '/api/admin/returns'], ['GET', '/api/admin/newsletter'], ['POST', '/api/admin/images'], ['POST', '/api/admin/videos']]) {
      const res = await api.request(path, { method, body: method === 'GET' ? undefined : '{}' })
      expect(res.status, `${method} ${path}`).toBe(401)
    }
    expect(((await (await api.request('/api/admin/me')).json()) as any).isAdmin).toBe(false)
  })

  test('wrong password is refused, the right one signs in and out', async () => {
    const ip = { 'x-forwarded-for': '10.1.1.1' }
    expect((await api.json('/api/admin/login', 'POST', { password: 'nope' }, ip)).status).toBe(401)
    const ok = await api.json('/api/admin/login', 'POST', { password: 'test-pass' }, ip)
    expect(ok.status).toBe(200)
    const cookie = ok.headers.get('set-cookie')!
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('Secure')
    const me = await api.request('/api/admin/me', { headers: { Cookie: cookie.split(';')[0] } })
    expect(((await me.json()) as any).isAdmin).toBe(true)
    const out = await api.json('/api/admin/logout', 'POST', {})
    expect(out.headers.get('set-cookie')).toContain('Max-Age=0')
    expect((await api.request('/api/admin/me', { headers: { Cookie: 'hots_admin=1.forged' } })).status).toBe(200)
    expect((((await (await api.request('/api/admin/me', { headers: { Cookie: 'hots_admin=9999999999999.forged' } })).json()) as any).isAdmin)).toBe(false)
  })

  test('five wrong passwords lock that visitor out, even for the right password, and it is stored in MongoDB', async () => {
    const ip = { 'x-forwarded-for': '10.2.2.2' }
    for (let i = 0; i < 5; i++) expect((await api.json('/api/admin/login', 'POST', { password: 'bad' }, ip)).status).toBe(401)
    expect((await api.json('/api/admin/login', 'POST', { password: 'test-pass' }, ip)).status).toBe(429)
    expect((await api.json('/api/admin/login', 'POST', { password: 'test-pass' }, { 'x-forwarded-for': '10.3.3.3' })).status).toBe(200)
    expect((await api.db.collection('loginFails').findOne({ _id: '10.2.2.2' as never }))?.n).toBe(5)
  })

  test('with no ADMIN_PASSWORD set, nobody can sign in', async () => {
    const open = await makeApi({ ADMIN_PASSWORD: '' })
    try {
      expect((await open.json('/api/admin/login', 'POST', { password: '' })).status).toBe(503)
    } finally {
      await open.close(false)
    }
  })

  test('cross-site requests are blocked, same-site requests behind a proxy are accepted', async () => {
    const cross = await app.request(`${ORIGIN}/api/admin/login`, { method: 'POST', body: '{}', headers: { Origin: 'https://evil.test', 'Content-Type': 'application/json' } }, api.env)
    expect(cross.status).toBe(403)
    const env = { ...api.env, APP_ORIGIN: undefined }
    const proxied = await app.request('http://internal:3000/api/newsletter', { method: 'POST', body: JSON.stringify({ email: 'p@q.co' }), headers: { Origin: 'https://store.example', 'x-forwarded-proto': 'https', 'x-forwarded-host': 'store.example', 'Content-Type': 'application/json' } }, env)
    expect(proxied.status).toBe(200)
  })

  test('admin login, settings save and logo upload work through the dev proxy (localhost and LAN address)', async () => {
    for (const host of ['localhost:5173', '192.168.0.199:5173']) {
      // The Vite proxy talks to the API at 127.0.0.1:8787 and forwards the browser's host.
      const send = (path: string, method: string, body: unknown, cookie = '') =>
        app.request(`http://127.0.0.1:8787${path}`, { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Origin: `http://${host}`, 'x-forwarded-host': host, 'x-forwarded-proto': 'http', ...(cookie ? { Cookie: cookie } : {}) } }, api.env)
      const login = await send('/api/admin/login', 'POST', { password: 'test-pass' })
      expect(login.status, host).toBe(200)
      const cookie = login.headers.get('set-cookie')!.split(';')[0]
      expect(login.headers.get('set-cookie')).not.toContain('Secure')
      const upload = await send('/api/admin/images', 'POST', { data: 'data:image/png;base64,iVBORw0KGgo=' }, cookie)
      expect(upload.status, host).toBe(201)
      const { settings } = (await (await app.request(`http://127.0.0.1:8787/api/admin/settings`, { headers: { Cookie: cookie } }, api.env)).json()) as any
      const saved = await send('/api/admin/settings', 'PUT', { ...settings, logoImage: ((await upload.json()) as any).url }, cookie)
      expect(saved.status, host).toBe(200)
    }
    // Without the forwarded host the same request really is a different site and is refused.
    const blocked = await app.request('http://127.0.0.1:8787/api/admin/login', { method: 'POST', body: '{}', headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json' } }, api.env)
    expect(blocked.status).toBe(403)
    const logo = (((await (await api.admin('/api/admin/settings')).json()) as any).settings.logoImage as string)
    expect(logo).toStartWith('/api/images/')
  })

  test('the dashboard, launch check and customer list load for the owner', async () => {
    const stats = (await (await api.admin('/api/admin/stats')).json()) as any
    expect(stats.stats).toMatchObject({ orders: 0, products: expect.any(Number) })
    expect(stats.stats.salesByDay.length).toBe(7)
    const check = await api.admin('/api/admin/launch-check')
    expect(check.status).toBe(200)
    expect(JSON.stringify(await check.json())).not.toContain('test-pass')
    expect(((await (await api.admin('/api/admin/customers')).json()) as any).customers).toEqual([])
  })

  test('an unreachable database gives a clean error that never contains the connection string or password', async () => {
    const secretUri = 'mongodb://dbuser:SuperSecretPw@127.0.0.1:1/?serverSelectionTimeoutMS=800'
    const errors: string[] = []
    const spy = spyOn(console, 'error').mockImplementation((...args: unknown[]) => void errors.push(args.map(String).join(' ')))
    try {
      const res = await app.request(`${ORIGIN}/api/store`, {}, { MONGODB_URI: secretUri, MONGODB_DB: 'x' } as any)
      expect(res.status).toBe(500)
      const body = await res.text()
      for (const text of [body, ...errors]) {
        expect(text).not.toContain('SuperSecretPw')
        expect(text).not.toContain('dbuser')
      }
      const health = await app.request(`${ORIGIN}/api/health?db=1`, {}, { MONGODB_URI: secretUri, MONGODB_DB: 'x' } as any)
      expect(health.status).toBe(503)
      expect(await health.text()).not.toContain('SuperSecretPw')
    } finally {
      spy.mockRestore()
    }
  })

  test('a missing MONGODB_URI gives a clean error', async () => {
    const original = process.env.MONGODB_URI
    delete process.env.MONGODB_URI
    const spy = spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const res = await app.request(`${ORIGIN}/api/store`, {}, {} as any)
      expect(res.status).toBe(500)
      expect(((await res.json()) as any).error).toBeString()
    } finally {
      spy.mockRestore()
      if (original !== undefined) process.env.MONGODB_URI = original
    }
  })
})
