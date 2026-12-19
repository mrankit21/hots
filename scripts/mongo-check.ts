// Run: bun run mongo:check   (reads MONGODB_URI from .dev.vars or the environment)
import { existsSync, readFileSync } from 'node:fs'

import { getMongo, safeMessage } from '../src/worker/mongo'

function readUri(): string {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI
  for (const file of ['.dev.vars', '.env']) {
    if (!existsSync(file)) continue
    const line = readFileSync(file, 'utf8').split(/\r?\n/).find((l) => l.startsWith('MONGODB_URI='))
    if (line) return line.slice('MONGODB_URI='.length).trim().replace(/^["']|["']$/g, '')
  }
  return ''
}

const uri = readUri()
if (!uri) {
  console.error('MONGODB_URI not found in .dev.vars, .env or the environment.')
  process.exit(1)
}
try {
  const db = await getMongo(uri)
  await db.command({ ping: 1 })
  const col = db.collection<{ _id: string; at: number }>('_healthcheck')
  const id = crypto.randomUUID()
  await col.insertOne({ _id: id, at: Date.now() })
  const found = await col.findOne({ _id: id })
  await col.deleteOne({ _id: id })
  if (!found) throw new Error('Wrote a test document but could not read it back.')
  console.log('OK: connected to MongoDB, wrote, read and deleted a test document (database "hots").')
  process.exit(0)
} catch (err) {
  console.error('FAILED:', safeMessage(err, uri))
  console.error('Check: password in the URI, Network Access (0.0.0.0/0) and that the cluster is running.')
  process.exit(1)
}
