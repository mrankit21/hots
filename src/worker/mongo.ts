import { MongoClient, type Db } from 'mongodb'

export const DEFAULT_DB_NAME = 'hots'
const clients = new Map<string, Promise<MongoClient>>()

/** One shared connection per connection string, so serverless requests reuse it. */
export async function getMongo(uri: string | undefined, dbName: string = DEFAULT_DB_NAME): Promise<Db> {
  if (!uri) throw new Error('MONGODB_URI is not set.')
  let pending = clients.get(uri)
  if (!pending) {
    pending = new MongoClient(uri, { maxPoolSize: 5, appName: 'hots', ...(uri.includes('serverSelectionTimeoutMS') ? {} : { serverSelectionTimeoutMS: 8000 }) } as never).connect().catch((e) => {
      clients.delete(uri)
      throw e
    })
    clients.set(uri, pending)
  }
  return (await pending).db(dbName)
}

/** Closes every open connection (scripts and tests only). */
export async function closeMongo(): Promise<void> {
  const open = [...clients.values()]
  clients.clear()
  await Promise.all(open.map(async (p) => (await p.catch(() => null))?.close()))
}

/** Error text that never contains the connection string or password. */
export function safeMessage(err: unknown, uri = ''): string {
  let text = err instanceof Error ? err.message : String(err)
  const secrets = [uri, decodeURIComponent(uri.match(/\/\/[^:]+:([^@]+)@/)?.[1] ?? '')].filter(Boolean)
  for (const s of secrets) text = text.split(s).join('***')
  return text.replace(/mongodb(\+srv)?:\/\/\S+/g, 'mongodb://***')
}
