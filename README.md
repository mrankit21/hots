# HOTS — House of Sarees

A premium e-commerce storefront for an Indian ethnic fashion label: handwoven
sarees and lehengas, with a complete owner admin dashboard. Built on React +
Vite + Tailwind CSS v4 (storefront) and Hono on Cloudflare Workers with D1
(database) with password sign-in for the admin.

## Run it

```sh
bun install
bun run dev        # http://127.0.0.1:5173  (storefront + API + local D1)
bun run build      # dist/client (assets) + dist/store/index.js (Worker)
bun run typecheck
bun test tests
```

Local development config lives in `.dev.vars` (public values only; copy from
`.dev.vars.example` on a new machine). The Worker binds a local D1 database
`DB` as configured in `wrangler.jsonc`; the schema and seed catalogue are
created automatically on the first API request.

## Storefront

- **/** — hero, shop by category, new arrivals, best sellers, featured
  collection, brand story, promo banner, testimonials, Instagram gallery,
  newsletter.
- **/shop** — filters for category/collection, price, fabric, colour, occasion
  and availability; sort; search; wishlist; quick view.
- **/product/:slug** — gallery with zoom, colours, sizes, quantity, PIN-code
  delivery estimate, Add to Bag / Buy Now, wishlist, reviews and review form,
  related products, Product JSON-LD.
- **/cart**, **/checkout**, **/order/:id** — bag, coupons, shipping rules,
  Cash on Delivery, Razorpay online payments (when configured), order
  confirmation.
- **/wishlist**, **/track**, **/about**, **/contact**, **/faq**,
  **/shipping-policy**, **/returns**, **/privacy**, **/terms**, **/size-guide**.

All prices are in INR. Orders, stock decrements, coupon validation and totals
are computed on the server.

## Admin dashboard — /admin

Sign in with the ADMIN_PASSWORD secret. Customers do not sign in.
the store (button: “Become the store owner”); after that only the owner can
open the dashboard. Everything is stored in D1 and goes live on the storefront
as soon as you save.

- **Overview** — revenue, orders, customers, products, 7-day sales chart, top
  products, low stock, recent orders.
- **Products** — add, edit, delete; category, collections, occasions, colours,
  sizes, price, compare-at price, stock, badges, flags, up to 8 photos
  (browser-compressed and uploaded to the server).
- **Categories** — manage categories (Sarees, Lehengas) and collections (Silk,
  Festive Wear, Wedding Collection).
- **Orders** — view orders, update status (cancelling restores stock).
- **Customers** — buyers and signed-up accounts with lifetime value.
- **Coupons** — percentage or flat discounts with minimum order and expiry.
- **Reviews** — approve, unpublish or delete customer reviews.
- **Website content** — brand name, announcement, hero, promo banner, brand
  story, contact details, shipping fee / free-shipping threshold, COD and
  Razorpay switches, testimonials and Instagram gallery.

## Photos

The seed catalogue ships without product photography. Until you upload real
photos in **Admin → Products** (or **Website content**), products and banners
show zari-inspired art placeholders in the product's own colour. No stock
photos are used.

## Media storage (R2)

Create a bucket (`npx wrangler r2 bucket create hots-media`) and uncomment
`r2_buckets` in `wrangler.jsonc`. New photos then go to R2 and the hero editor
can upload MP4/WebM videos (up to 25 MB). Without it, photos stay in D1 and
video upload is disabled. Photos uploaded earlier keep working from D1.

## Collection pages

Every category or collection has its own page at `/collections/<slug>`. Create
one in Admin → Categories, then tick it on the products that belong to it.

## Razorpay (optional)

Online payments are already wired end to end (order creation, checkout.js,
signature verification). To switch them on:

1. Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` as Worker secrets
   (Sites → Secrets on Freebuff Sites, or `.dev.vars` locally).
2. Tick “Online payments (Razorpay)” in **Admin → Website content**.

Until then, checkout offers Cash on Delivery only.

**Webhook (required before going live):** in the Razorpay dashboard add
`https://YOUR-DOMAIN/api/razorpay/webhook` with the events `payment.captured`
and `order.paid`, and save the same secret as `RAZORPAY_WEBHOOK_SECRET`.
Turn on automatic payment capture. Unpaid online orders are cancelled after 30
minutes (cron, plus a check at checkout and in Admin → Orders). An order shown
as cancelled **and** paid needs a refund.

## Payments, auth and data

- Only /admin needs sign-in (ADMIN_PASSWORD). Shoppers check out and review as guests.

## Deploy with Freebuff Sites

`site.json` holds the Sites project id. The project already has D1 (`DB`)
storage.

## Where things live

- `src/shared/types.ts` — types shared by the storefront and the Worker.
- `src/data/seed.ts` — first-run catalogue, coupons, reviews and default site
  settings.
- `src/worker/index.ts` — Hono routes (storefront, account, admin, orders,
  Razorpay); `src/worker/db.ts` — schema, seeding and queries.
- `src/app/` — React app: `pages/`, `admin/`, `components/`, `lib/`
  (`store`, `cart`, `wishlist`, `auth`, `api`, `image`, `seo`).
- `src/data/pages.ts` — FAQ, policy and size-guide content.

## Phase 7 setup
Set these as Worker secrets (`npx wrangler secret put NAME`). Each feature stays off until its values exist.
- Razorpay live: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
- Email (Resend, verified domain): RESEND_API_KEY, EMAIL_FROM, OWNER_EMAIL
- Shiprocket API user: SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD, PICKUP_PINCODE
- GA4 and Meta Pixel IDs: Admin → Website content
