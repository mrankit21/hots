// Settings and secrets the server reads. On Vercel and on a Node server these come from
// environment variables; in tests they are passed to app.request().
import type { StoreEnv } from './store/core.js'

/** Serves the built storefront files (index.html and assets). */
export interface AssetFetcher {
  fetch(request: Request): Promise<Response>
}

export interface Env extends StoreEnv {
  ASSETS?: AssetFetcher
  APP_ORIGIN?: string
  /** Protects /api/cron/expire. Vercel sends it as a Bearer token to cron jobs. */
  CRON_SECRET?: string
  RAZORPAY_KEY_ID?: string
  RAZORPAY_KEY_SECRET?: string
  RAZORPAY_WEBHOOK_SECRET?: string
  IMAGEKIT_PRIVATE_KEY?: string
  RESEND_API_KEY?: string
  EMAIL_FROM?: string
  OWNER_EMAIL?: string
  ADMIN_PASSWORD?: string
  SHIPROCKET_EMAIL?: string
  SHIPROCKET_PASSWORD?: string
  PICKUP_PINCODE?: string
}
