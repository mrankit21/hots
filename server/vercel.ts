// Source of the Vercel serverless entry. Do not deploy this file directly: `bun run build:api`
// bundles it (with every ../src import inlined) into api/index.js, a single plain-JavaScript
// ES module that Node can load without TypeScript or extension rules. Only npm packages
// (hono, mongodb) stay external; Vercel installs and traces those itself.
import { app } from '../src/worker/index'

const handler = (request: Request) => app.fetch(request)

export const GET = handler
export const POST = handler
export const PUT = handler
export const PATCH = handler
export const DELETE = handler
export const OPTIONS = handler
export const HEAD = handler
