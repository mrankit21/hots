# HOTS — House of Sarees

A premium e-commerce storefront for an Indian ethnic fashion label: handwoven
sarees and lehengas, with a complete owner admin dashboard. Built on React +
Vite + Tailwind CSS v4 (storefront) and a Hono API on Node.js (Vercel or any
Node host) with MongoDB Atlas (database), ImageKit (photos and videos) and
password sign-in for the admin.

## Run it

```sh
bun install
bun run dev        # http://127.0.0.1:5173  (storefront) + API on port 8787
bun run build      # dist/ (the storefront files)
bun run start      # production-style: API + dist/ on one port (PORT, default 8787)
bun run typecheck
bun run mongo:check   # tests the MongoDB connection
bun test tests        # tests run on a throw-away database "hots_test_..."
```

Local configuration lives in `.dev.vars` (copy from `.dev.vars.example`; never
commit it). `MONGODB_URI` is required. The indexes and the demo catalogue are
created on the first request; deleting the demo products later does not bring
them back.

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
open the dashboard. Everything is stored in MongoDB and goes live on the storefront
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

## Media storage (ImageKit)

Set `IMAGEKIT_PRIVATE_KEY`. Admin photo and video uploads then go to ImageKit
(`/hots/images`, `/hots/videos`). Without the key, photos are kept in MongoDB
(fine for local work) and video upload is off; paste a video link instead.
On Vercel a request body is limited to 4.5 MB, so upload large videos in the
ImageKit dashboard and paste the link.

## Collection pages

Every category or collection has its own page at `/collections/<slug>`. Create
one in Admin → Categories, then tick it on the products that belong to it.

## Razorpay (optional)

Online payments are already wired end to end (order creation, checkout.js,
signature verification). To switch them on:

1. Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` as environment variables
   (Vercel project settings, or `.dev.vars` locally).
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

## Deploy (Vercel)

`vercel.json` routes `/api/*`, `/sitemap.xml`, `/robots.txt` and `/product/*`
to `api/index.js`; everything else is the built storefront (`dist`). Set the
environment variables from `.dev.vars.example` in the Vercel project. The daily
cron job calls `/api/cron/expire` (set `CRON_SECRET`); unpaid online orders are
also cancelled on every checkout and every Admin → Orders load.

`api/index.js` is a generated single-file bundle of `server/vercel.ts` and `src/`
(Node cannot load the TypeScript sources with their extension-less imports).
`bun run build` regenerates it; after changing anything under `src/worker`,
`src/shared` or `src/data`, run `bun run build:api` and commit the result
(`tests/vercel-bundle.test.ts` fails if it is stale). In MongoDB Atlas →
Network Access, allow `0.0.0.0/0`, because Vercel has no fixed IP.

## Where things live

- `src/shared/types.ts` — types shared by the storefront and the API.
- `src/data/seed.ts` — first-run catalogue, coupons, reviews and default site
  settings.
- `src/worker/index.ts` — Hono routes (storefront, account, admin, orders,
  Razorpay); `src/worker/store/` — MongoDB collections, indexes, seed and
  queries. `server/` — Node server for local and non-Vercel hosting; `api/` —
  Vercel entry.
- `src/app/` — React app: `pages/`, `admin/`, `components/`, `lib/`
  (`store`, `cart`, `wishlist`, `auth`, `api`, `image`, `seo`).
- `src/data/pages.ts` — FAQ, policy and size-guide content.

## Phase 7 setup
Set these as environment variables. Each feature stays off until its values exist.
- Razorpay live: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
- Email (Resend, verified domain): RESEND_API_KEY, EMAIL_FROM, OWNER_EMAIL
- Shiprocket API user: SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD, PICKUP_PINCODE
- GA4 and Meta Pixel IDs: Admin → Website content
