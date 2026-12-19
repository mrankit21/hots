import { MongoClient, type Db } from 'mongodb'

const DB_NAME = 'hots'
let client: Promise<MongoClient> | undefined

/** One shared connection per server instance, so serverless requests reuse it. */
export async function getMongo(uri: string | undefined): Promise<Db> {
  if (!uri) throw new Error('MONGODB_URI is not set.')
  client ??= new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000, appName: 'hots' } as never).connect().catch((e) => {
    client = undefined
    throw e
  })
  return (await client).db(DB_NAME)
}

/** Error text that never contains the connection string or password. */
export function safeMessage(err: unknown, uri = ''): string {
  let text = err instanceof Error ? err.message : String(err)
  const secrets = [uri, decodeURIComponent(uri.match(/\/\/[^:]+:([^@]+)@/)?.[1] ?? '')].filter(Boolean)
  for (const s of secrets) text = text.split(s).join('***')
  return text.replace(/mongodb(\+srv)?:\/\/\S+/g, 'mongodb://***')
}
