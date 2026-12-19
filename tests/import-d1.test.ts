import { Database } from 'bun:sqlite'
import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { importD1, mergeSettings } from '../scripts/import-d1'
import * as catalogue from '../src/worker/store/catalogue'
import * as commerce from '../src/worker/store/commerce'
import { openStore } from '../src/worker/store/core'
import { closeMongo } from '../src/worker/mongo'
import { hasMongo, TEST_URI } from './mongoTest'

test('old settings only replace values that are still the default', () => {
  const defaults = { logoImage: '', whatsappNumber: '', announcement: 'Hello' }
  const merged = mergeSettings({ logoImage: '', whatsappNumber: '91999', announcement: 'Hello' }, { logoImage: 'https://ik/x.png', whatsappNumber: '91000', announcement: 'Old text', extra: 1 }, defaults)
  expect(merged).toEqual({ logoImage: 'https://ik/x.png', whatsappNumber: '91999', announcement: 'Old text', extra: 1 })
})

describe.skipIf(!hasMongo)('importing the old D1 file into MongoDB', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hots-import-'))
  const dbName = `hots_test_import_${Date.now()}`
  afterAll(async () => {
    const db = await openStore({ MONGODB_URI: TEST_URI, MONGODB_DB: dbName })
    await db.dropDatabase()
    await closeMongo()
    rmSync(dir, { recursive: true, force: true })
  })

  test('settings (logo), edited products, orders and uploaded images arrive; a dry run writes nothing', async () => {
    const file = join(dir, 'old.sqlite')
    const sql = new Database(file)
    sql.run('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
    sql.run('CREATE TABLE products (id TEXT PRIMARY KEY, slug TEXT, name TEXT, description TEXT, fabric TEXT, care TEXT, price INTEGER, compare_at INTEGER, category TEXT, collections TEXT, occasions TEXT, colors TEXT, sizes TEXT, images TEXT, stock INTEGER, badge TEXT, featured INTEGER, is_new INTEGER, bestseller INTEGER, created_at INTEGER, updated_at INTEGER, weave TEXT, ready_to_ship INTEGER)')
    sql.run('CREATE TABLE images (id TEXT PRIMARY KEY, mime TEXT, data TEXT, created_at INTEGER)')
    sql.run('CREATE TABLE orders (id TEXT PRIMARY KEY, user_sub TEXT, email TEXT, phone TEXT, name TEXT, address TEXT, items TEXT, subtotal INTEGER, discount INTEGER, shipping INTEGER, total INTEGER, coupon_code TEXT, payment_method TEXT, payment_status TEXT, status TEXT, history TEXT, razorpay_order_id TEXT, created_at INTEGER, updated_at INTEGER)')
    sql.query('INSERT INTO settings VALUES (?, ?)').run('site', JSON.stringify({ logoImage: 'https://ik.imagekit.io/demo/logo.png', logoHeader: 'main' }))
    sql.query("INSERT INTO products VALUES ('prd-old','old-saree','Old Saree','d','Silk','',4500,5000,'sarees','[\"x\"]','[]','[{\"name\":\"Red\",\"hex\":\"#f00\"}]','[]','[\"https://ik/a.png\"]',3,NULL,1,0,1,1,2,'Banarasi',1)").run()
    sql.query("INSERT INTO images VALUES ('img-old','image/png','iVBORw0KGgo=',1)").run()
    sql.query("INSERT INTO orders VALUES ('HOTS-OLD','u','a@b.co','9876543210','Buyer','{\"line1\":\"1 Road\"}','[{\"slug\":\"old-saree\",\"qty\":1}]',4500,0,0,4500,NULL,'razorpay','paid','confirmed','[{\"status\":\"placed\",\"at\":1}]','rzp_1',1,2)").run()
    sql.close()

    process.env.MONGODB_URI = TEST_URI
    process.env.MONGODB_DB = dbName
    const silent = () => undefined
    expect(await importD1(file, false, silent)).toMatchObject({ products: 1, orders: 1, images: 1, settings: 2 })
    const db = await openStore({ MONGODB_URI: TEST_URI, MONGODB_DB: dbName })
    expect(await catalogue.getProduct(db, 'old-saree')).toBeNull()

    await importD1(file, true, silent)
    expect((await catalogue.loadSettings(db)).logoImage).toBe('https://ik.imagekit.io/demo/logo.png')
    expect(await catalogue.getProduct(db, 'old-saree')).toMatchObject({ name: 'Old Saree', price: 4500, compareAt: 5000, weave: 'Banarasi', readyToShip: true, featured: true, isNew: false, bestseller: true, images: ['https://ik/a.png'], colors: [{ name: 'Red', hex: '#f00' }] })
    expect(await catalogue.getImage(db, 'img-old')).toEqual({ mime: 'image/png', data: 'iVBORw0KGgo=' })
    expect(await commerce.getOrder(db, 'HOTS-OLD')).toMatchObject({ paymentStatus: 'paid', status: 'confirmed', razorpayOrderId: 'rzp_1', items: [{ slug: 'old-saree', qty: 1 }] })
    // Running it again changes nothing.
    await importD1(file, true, silent)
    expect((await catalogue.listProducts(db)).filter((p) => p.slug === 'old-saree').length).toBe(1)
  })
})
