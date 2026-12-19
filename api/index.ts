// Vercel serverless entry (Node.js runtime, Web-standard handler). vercel.json sends
// /api/*, /sitemap.xml, /robots.txt and /product/* here; everything else is the built storefront.
import { app } from '../src/worker/index.js'

const handler = (request: Request) => app.fetch(request)

export const GET = handler
export const POST = handler
export const PUT = handler
export const PATCH = handler
export const DELETE = handler
export const OPTIONS = handler
export const HEAD = handler
