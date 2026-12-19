export function validSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80
}

/**
 * The address the visitor used. Behind a proxy (Vercel, a load balancer) the server itself
 * sees plain http, so the protocol comes from x-forwarded-proto.
 */
export function requestUrl(req: Request): URL {
  const url = new URL(req.url)
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
  if (proto === 'https' || proto === 'http') url.protocol = `${proto}:`
  const host = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  if (host && /^[a-z0-9.-]+(:\d+)?$/i.test(host)) url.host = host
  return url
}

/** Best guess of the visitor's IP behind a proxy. */
export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'local'
}
