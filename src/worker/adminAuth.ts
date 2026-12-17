// Password login for /admin. The password lives in the ADMIN_PASSWORD secret.
const enc = new TextEncoder()
const COOKIE = 'hots_admin'
const TTL = 7 * 24 * 60 * 60 * 1000
const fails = new Map<string, { n: number; until: number }>()

async function sign(data: string, secret: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(data))
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, '0')).join('')
}

function cookie(req: Request, value: string, maxAge: number) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : ''
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`
}

export async function isAdminRequest(req: Request, password?: string) {
  const token = req.headers.get('cookie')?.match(/(?:^|;\s*)hots_admin=([^;]+)/)?.[1]
  if (!password || !token) return false
  const [exp, mac] = token.split('.')
  return Number(exp) > Date.now() && mac === (await sign(exp, password))
}

/** Returns the Set-Cookie value, or an error. Five wrong tries lock that IP for 15 minutes. */
export async function login(req: Request, given: string, password?: string): Promise<{ cookie: string } | { error: string; status: 401 | 429 | 503 }> {
  if (!password) return { error: 'ADMIN_PASSWORD is not set.', status: 503 }
  const ip = req.headers.get('cf-connecting-ip') ?? 'local'
  const f = fails.get(ip)
  if (f && f.n >= 5 && f.until > Date.now()) return { error: 'Too many attempts. Try again in 15 minutes.', status: 429 }
  if ((await sign(given, password)) !== (await sign(password, password))) {
    fails.set(ip, { n: f && f.until > Date.now() ? f.n + 1 : 1, until: Date.now() + 15 * 60_000 })
    return { error: 'Wrong password.', status: 401 }
  }
  fails.delete(ip)
  const exp = String(Date.now() + TTL)
  return { cookie: cookie(req, `${exp}.${await sign(exp, password)}`, TTL / 1000) }
}

export const logoutCookie = (req: Request) => cookie(req, '', 0)
