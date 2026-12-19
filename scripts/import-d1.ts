// Copies data from the old local D1 (SQLite) database into MongoDB.
// Safe to try: it only READS the old file, and without --apply it just shows what it found.
//
//   bun run scripts/import-d1.ts                 # looks in .wrangler/state for the old database
//   bun run scripts/import-d1.ts <file.sqlite>   # or give the file yourself
//   bun run scripts/import-d1.ts --apply         # really write to MongoDB
//
// Same-id records (products, categories, coupons, orders, ...) are replaced by the old data.
// Settings: an old value is only used where MongoDB still has the default, so anything you
// saved in Admin after the switch is kept.
import { Database } from 'bun:sqlite'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { seedSettings } from '../src/data/seed'
import { closeMongo, safeMessage } from '../src/worker/mongo'
import { openStore } from '../src/worker/store/core'
import { loadEnvFiles } from '../server/loadEnv'

type Row = Record<string, unknown>

function findSqlite(dir: string, found: string[] = []): string[] {
  if (!existsSync(dir)) return found
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) findSqlite(path, found)
    else if (name.endsWith('.sqlite')) found.push(path)
  }
  return found
}

const json = <T>(v: unknown, fallback: T): T => {
  try {
    return typeof v === 'string' ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
const num = (v: unknown, d = 0) => (v == null || Number.isNaN(Number(v)) ? d : Number(v))
const bool = (v: unknown) => Number(v) === 1

/** Maps old rows to the MongoDB document shape used by src/worker/store/. */
export const mappers = {
  products: (r: Row) => ({
    _id: String(r.id), slug: String(r.slug), name: String(r.name), description: String(r.description ?? ''), fabric: String(r.fabric ?? ''), weave: String(r.weave ?? ''),
    readyToShip: bool(r.ready_to_ship), care: String(r.care ?? ''), price: num(r.price), compareAt: r.compare_at == null ? null : num(r.compare_at), category: String(r.category ?? ''),
    collections: json<string[]>(r.collections, []), occasions: json<string[]>(r.occasions, []), colors: json<unknown[]>(r.colors, []), sizes: json<string[]>(r.sizes, []), images: json<string[]>(r.images, []),
    stock: num(r.stock), badge: r.badge == null ? null : String(r.badge), featured: bool(r.featured), isNew: bool(r.is_new), bestseller: bool(r.bestseller), createdAt: num(r.created_at, Date.now()), updatedAt: num(r.updated_at, Date.now()),
  }),
  categories: (r: Row) => ({ _id: String(r.id), slug: String(r.slug), name: String(r.name), description: String(r.description ?? ''), image: String(r.image ?? ''), kind: r.kind === 'collection' ? 'collection' : 'category', sort: num(r.sort) }),
  coupons: (r: Row) => ({ _id: String(r.code), code: String(r.code), type: r.type === 'fixed' ? 'fixed' : 'percent', value: num(r.value), minSubtotal: num(r.min_subtotal), active: bool(r.active), expiresAt: r.expires_at == null ? null : num(r.expires_at), used: num(r.used), description: String(r.description ?? '') }),
  reviews: (r: Row) => ({ _id: String(r.id), productSlug: String(r.product_slug), userSub: null, name: String(r.name), rating: num(r.rating), title: String(r.title ?? ''), body: String(r.body ?? ''), status: r.status === 'approved' ? 'approved' : 'pending', createdAt: num(r.created_at, Date.now()) }),
  orders: (r: Row) => ({
    _id: String(r.id), userSub: null, email: String(r.email), phone: String(r.phone), name: String(r.name), address: json(r.address, {}), items: json(r.items, []), subtotal: num(r.subtotal), discount: num(r.discount), shipping: num(r.shipping), total: num(r.total),
    couponCode: r.coupon_code == null ? null : String(r.coupon_code), paymentMethod: r.payment_method === 'razorpay' ? 'razorpay' : 'cod', paymentStatus: String(r.payment_status ?? 'cod'), status: String(r.status ?? 'placed'), history: json(r.history, []),
    razorpayOrderId: r.razorpay_order_id == null ? null : String(r.razorpay_order_id), createdAt: num(r.created_at, Date.now()), updatedAt: num(r.updated_at, Date.now()),
  }),
  images: (r: Row) => ({ _id: String(r.id), mime: String(r.mime), data: String(r.data), createdAt: num(r.created_at, Date.now()) }),
  newsletter: (r: Row) => ({ _id: String(r.email), createdAt: num(r.created_at, Date.now()) }),
  appointments: (r: Row) => ({ _id: String(r.id), name: String(r.name), phone: String(r.phone), date: String(r.date), time: String(r.time), note: String(r.note ?? ''), status: String(r.status ?? 'new'), createdAt: num(r.created_at, Date.now()) }),
  returns: (r: Row) => ({ _id: String(r.id), orderId: String(r.order_id), type: r.type === 'exchange' ? 'exchange' : 'return', reason: String(r.reason ?? ''), status: String(r.status ?? 'requested'), createdAt: num(r.created_at, Date.now()) }),
} as const

/** Old value wins only where MongoDB still holds the default. */
export function mergeSettings(current: Row, old: Row, defaults: Row = seedSettings as unknown as Row): Row {
  const out: Row = { ...current }
  for (const [key, value] of Object.entries(old)) {
    if (!(key in current) || JSON.stringify(current[key]) === JSON.stringify(defaults[key])) out[key] = value
  }
  return out
}

export async function importD1(file: string, apply: boolean, log: (line: string) => void = console.log) {
  const sqlite = new Database(file, { readonly: true })
  const tables = new Set((sqlite.query("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((t) => t.name))
  const db = apply ? await openStore({ MONGODB_URI: process.env.MONGODB_URI, MONGODB_DB: process.env.MONGODB_DB }) : null
  const counts: Record<string, number> = {}
  for (const [table, map] of Object.entries(mappers)) {
    if (!tables.has(table)) continue
    const docs = (sqlite.query(`SELECT * FROM ${table}`).all() as Row[]).map(map as (r: Row) => { _id: string })
    counts[table] = docs.length
    if (apply && db && docs.length) await db.collection(table).bulkWrite(docs.map((d) => ({ replaceOne: { filter: { _id: d._id as never }, replacement: d as never, upsert: true } })))
  }
  if (tables.has('settings')) {
    const row = sqlite.query("SELECT value FROM settings WHERE key = 'site'").get() as { value: string } | null
    if (row) {
      const old = json<Row>(row.value, {})
      counts.settings = Object.keys(old).length
      if (apply && db) {
        const current = ((await db.collection('settings').findOne({ _id: 'site' as never })) as { value?: Row } | null)?.value ?? {}
        await db.collection('settings').updateOne({ _id: 'site' as never }, { $set: { value: mergeSettings(current, old) } }, { upsert: true })
      }
    }
  }
  sqlite.close()
  for (const [name, n] of Object.entries(counts)) log(`  ${name}: ${n}`)
  return counts
}

if (import.meta.main) {
  loadEnvFiles()
  const args = process.argv.slice(2)
  const apply = args.includes('--apply')
  const given = args.find((a) => !a.startsWith('--'))
  const files = given ? [given] : findSqlite('.wrangler/state').filter((f) => !f.endsWith('metadata.sqlite'))
  const usable = files.filter((f) => existsSync(f)).sort((a, b) => statSync(b).size - statSync(a).size)
  if (!usable.length) {
    console.log('No old D1 database file found (.wrangler/state is missing). Nothing to import.\nIf you still have the old .wrangler folder somewhere, pass the .sqlite file path as an argument.')
    process.exit(1)
  }
  if (apply && !process.env.MONGODB_URI) {
    console.error('MONGODB_URI is not set. Add it to .dev.vars.')
    process.exit(1)
  }
  try {
    for (const file of usable) {
      console.log(`${apply ? 'Importing' : 'Found (dry run)'}: ${file}`)
      await importD1(file, apply)
    }
    console.log(apply ? 'Done. Reload /admin.' : 'Nothing was written. Run again with --apply to import.')
  } catch (err) {
    console.error('Import failed:', safeMessage(err, process.env.MONGODB_URI))
    process.exitCode = 1
  } finally {
    await closeMongo()
  }
}
