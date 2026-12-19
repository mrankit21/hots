// Password login for /admin. The password lives in the ADMIN_PASSWORD secret.
import type { Db } from 'mongodb'

import { clearFailures, isLocked, recordFailure } from './store/security.js'
import { clientIp, requestUrl } from './util.js'

const enc = new TextEncoder()
const COOKIE = 'hots_admin'
const TTL = 7 * 24 * 60 * 60 * 1000

async function sign(data: string, secret: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(data))
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, '0')).join('')
}

function cookie(req: Request, value: string, maxAge: number) {
  const secure = requestUrl(req).protocol === 'https:' ? '; Secure' : ''
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`
}

export async function isAdminRequest(req: Request, password?: string) {
  const token = req.headers.get('cookie')?.match(/(?:^|;\s*)hots_admin=([^;]+)/)?.[1]
  if (!password || !token) return false
  const [exp, mac] = token.split('.')
  return Number(exp) > Date.now() && mac === (await sign(exp, password))
}

/** Returns the Set-Cookie value, or an error. Five wrong tries lock that IP for 15 minutes. */
export async function login(req: Request, given: string, password: string | undefined, db: Db): Promise<{ cookie: string } | { error: string; status: 401 | 429 | 503 }> {
  if (!password) return { error: 'ADMIN_PASSWORD is not set.', status: 503 }
  const ip = clientIp(req)
  if (await isLocked(db, ip)) return { error: 'Too many attempts. Try again in 15 minutes.', status: 429 }
  if ((await sign(given, password)) !== (await sign(password, password))) {
    await recordFailure(db, ip)
    return { error: 'Wrong password.', status: 401 }
  }
  await clearFailures(db, ip)
  const exp = String(Date.now() + TTL)
  return { cookie: cookie(req, `${exp}.${await sign(exp, password)}`, TTL / 1000) }
}

export const logoutCookie = (req: Request) => cookie(req, '', 0)
