// Uploaded photos and videos. New files go to R2 (binding MEDIA) when it exists;
// without it, photos keep using the D1 `images` table and video upload is off.
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024

export function videoType(bytes: Uint8Array): 'video/mp4' | 'video/webm' | null {
  if (bytes.length > 12 && String.fromCharCode(...bytes.subarray(4, 8)) === 'ftyp') return 'video/mp4'
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return 'video/webm'
  return null
}

const CACHE = 'public, max-age=31536000, immutable'

/** Serves an R2 object, honouring single byte ranges (Safari needs them for video). */
export async function serveObject(bucket: R2Bucket, key: string, rangeHeader?: string): Promise<Response | null> {
  const meta = await bucket.head(key)
  if (!meta) return null
  const size = meta.size
  const headers = new Headers({
    'Content-Type': meta.httpMetadata?.contentType ?? 'application/octet-stream',
    'Cache-Control': CACHE,
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
  })
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader ?? '')
  if (match && (match[1] || match[2])) {
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
    const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
    const part = await bucket.get(key, { range: { offset: start, length: end - start + 1 } })
    if (!part) return null
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`)
    headers.set('Content-Length', String(end - start + 1))
    return new Response(part.body, { status: 206, headers })
  }
  const object = await bucket.get(key)
  if (!object) return null
  headers.set('Content-Length', String(size))
  return new Response(object.body, { headers })
}
