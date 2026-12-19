// Shared helper for tests that talk to a real MongoDB.
// URI order: TEST_MONGODB_URI, MONGODB_URI (environment), then MONGODB_URI in .dev.vars.
// Every test uses its own throw-away database ("hots_test_...") that is dropped afterwards,
// so the real "hots" database is never touched.
import { existsSync, readFileSync } from 'node:fs'

import { closeMongo, getMongo } from '../src/worker/mongo'
import { openStore, type StoreEnv } from '../src/worker/store/core'

function readUri(): string {
  if (process.env.TEST_MONGODB_URI) return process.env.TEST_MONGODB_URI
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI
  for (const file of ['.dev.vars', '.env']) {
    if (!existsSync(file)) continue
    const line = readFileSync(file, 'utf8').split(/\r?\n/).find((l) => l.startsWith('MONGODB_URI='))
    if (line) return line.slice('MONGODB_URI='.length).trim().replace(/^["']|["']$/g, '')
  }
  return ''
}

export const TEST_URI = readUri()
export const hasMongo = Boolean(TEST_URI)

export async function freshStore() {
  const env: StoreEnv = { MONGODB_URI: TEST_URI, MONGODB_DB: `hots_test_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}` }
  const db = await openStore(env)
  return { env, db, drop: async () => void (await db.dropDatabase()) }
}

/** An empty database with no indexes or seed data. */
export async function bareDb() {
  const name = `hots_test_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`
  const db = await getMongo(TEST_URI, name)
  return { db, drop: async () => void (await db.dropDatabase()) }
}

export { closeMongo }
