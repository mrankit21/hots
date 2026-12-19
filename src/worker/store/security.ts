// Failed admin sign-ins, kept in MongoDB so the lock holds across serverless instances.
import type { Db } from 'mongodb'

type Doc = { _id: string; n: number; until: number; expireAt: Date }
const fails = (db: Db) => db.collection<Doc>('loginFails')

export const MAX_FAILS = 5
export const LOCK_MS = 15 * 60_000

export async function isLocked(db: Db, ip: string, now = Date.now()): Promise<boolean> {
  const f = await fails(db).findOne({ _id: ip })
  return Boolean(f && f.n >= MAX_FAILS && f.until > now)
}

export async function recordFailure(db: Db, ip: string, now = Date.now()): Promise<void> {
  const until = now + LOCK_MS
  const expireAt = new Date(until)
  // Start again when the previous window is over; otherwise count up.
  const restarted = await fails(db).updateOne({ _id: ip, until: { $lte: now } }, { $set: { n: 1, until, expireAt } })
  if (restarted.matchedCount === 1) return
  await fails(db).updateOne({ _id: ip }, { $inc: { n: 1 }, $set: { until, expireAt } }, { upsert: true })
}

export async function clearFailures(db: Db, ip: string): Promise<void> {
  await fails(db).deleteOne({ _id: ip })
}
