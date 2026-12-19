// Runs the real API (Hono app) against a throw-away MongoDB database.
import { app } from '../src/worker/index'
import { closeMongo, freshStore } from './mongoTest'

export const ORIGIN = 'https://shop.test'
export const INDEX_HTML = '<html><head><title>HOTS</title><meta\n name="description"\n content="old" /><meta property="og:title" content="old" /><meta property="og:description" content="old" /></head><body>app</body></html>'

export async function makeApi(extra: Record<string, unknown> = {}) {
  const store = await freshStore()
  const env = {
    ...store.env,
    APP_ORIGIN: ORIGIN,
    ADMIN_PASSWORD: 'test-pass',
    ASSETS: { fetch: async () => new Response(INDEX_HTML, { headers: { 'content-type': 'text/html' } }) },
    ...extra,
  } as any
  let cookie = ''

  const request = (path: string, init: RequestInit & { headers?: Record<string, string> } = {}) =>
    app.request(`${ORIGIN}${path}`, { ...init, headers: { Origin: ORIGIN, ...(init.headers ?? {}) } }, env)

  const json = (path: string, method: string, body: unknown, headers: Record<string, string> = {}) =>
    request(path, { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', ...headers } })

  async function signIn() {
    const res = await json('/api/admin/login', 'POST', { password: 'test-pass' }, { 'x-forwarded-for': '10.9.9.9' })
    cookie = res.headers.get('set-cookie')!.split(';')[0]
    return cookie
  }

  /** A request made as the signed-in store owner. */
  async function admin(path: string, method = 'GET', body?: unknown, type = 'application/json') {
    if (!cookie) await signIn()
    const payload = body === undefined ? undefined : typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body)
    return request(path, { method, body: payload as any, headers: { 'Content-Type': type, Cookie: cookie } })
  }

  return {
    ...store,
    env, request, json, admin, signIn, /** Drops this test database. Pass true from the last cleanup to close the connection too. */
    close: async (closeConnection = true) => {
      await store.drop()
      if (closeConnection) await closeMongo()
    },
  }
}
