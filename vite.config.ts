import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const API = 'http://127.0.0.1:8787'

/** Forwards the address the browser used (localhost, 192.168.x.x, ...) so the API's same-site check passes. */
function proxy() {
  return {
    target: API,
    configure: (p: { on: (event: 'proxyReq', fn: (req: { setHeader: (k: string, v: string) => void }, incoming: { headers: Record<string, string | string[] | undefined> }) => void) => void }) => {
      p.on('proxyReq', (proxyReq, incoming) => {
        const host = incoming.headers.host
        if (typeof host === 'string') proxyReq.setHeader('x-forwarded-host', host)
        proxyReq.setHeader('x-forwarded-proto', 'http')
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The API runs as a separate Node server (see scripts/dev.ts).
  server: { port: 5173, strictPort: false, proxy: { '/api': proxy(), '/sitemap.xml': proxy(), '/robots.txt': proxy() } },
})
