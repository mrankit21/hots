// Guards the Vercel entry: api/index.js must be the current bundle and must be loadable by plain Node
// (no relative imports, no TypeScript), which is what produced ERR_MODULE_NOT_FOUND on Vercel.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { bundleApi } from '../scripts/build-api'

const file = resolve(import.meta.dir, '../api/index.js')

test('api/index.js is up to date with src/ (run: bun run build:api)', async () => {
  expect(readFileSync(file, 'utf8')).toBe(await bundleApi())
})

test('api/index.js only imports npm packages and node built-ins', () => {
  const specs = [...readFileSync(file, 'utf8').matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1])
  expect(specs.length).toBeGreaterThan(0)
  for (const s of specs) expect(s.startsWith('.') || s.startsWith('/')).toBe(false)
  expect(new Set(specs.map((s) => s.split('/')[0]))).toEqual(new Set(['mongodb', 'hono']))
})
