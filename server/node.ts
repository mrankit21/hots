// Node / Bun server: the API plus the built storefront. Used locally (the dev script) and on
// any Node host. Run: bun run start   (after bun run build)
import { serve } from '@hono/node-server'

import { app } from '../src/worker/index'
import { loadEnvFiles } from './loadEnv'
import { diskAssets } from './assets'

loadEnvFiles()
const port = Number(process.env.PORT) || 8787
const assets = diskAssets('dist')

serve({ port, hostname: process.env.HOST || '0.0.0.0', fetch: (request) => app.fetch(request, { ...(process.env as object), ASSETS: assets } as never) }, () => {
  console.log(`HOTS server listening on port ${port}`)
})
