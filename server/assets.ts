// Serves the built storefront (dist/) from disk, with the single-page-app fallback.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve, sep } from 'node:path'

import type { AssetFetcher } from '../src/worker/env'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff': 'font/woff', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
}

export function diskAssets(dir: string): AssetFetcher {
  const root = resolve(dir)
  return {
    async fetch(request) {
      const pathname = decodeURIComponent(new URL(request.url).pathname)
      const wanted = resolve(join(root, normalize(pathname)))
      // Never leave the dist folder.
      const inside = wanted === root || wanted.startsWith(root + sep)
      const file = inside && existsSync(wanted) && statSync(wanted).isFile() ? wanted : join(root, 'index.html')
      if (!existsSync(file)) return new Response('Storefront is not built. Run: bun run build', { status: 404 })
      const hashed = file.includes(`${sep}assets${sep}`)
      return new Response(readFileSync(file), {
        headers: {
          'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
          'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
        },
      })
    },
  }
}
