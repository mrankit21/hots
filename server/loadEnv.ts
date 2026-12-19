// Reads .dev.vars and .env into process.env for local runs. Real environment variables win.
import { existsSync, readFileSync } from 'node:fs'

export function loadEnvFiles(files = ['.dev.vars', '.env']): void {
  for (const file of files) {
    if (!existsSync(file)) continue
    for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const line = raw.trim()
      if (!line || line.startsWith('#')) continue
      const eq = line.indexOf('=')
      if (eq < 1) continue
      const key = line.slice(0, eq).trim()
      const value = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '')
      if (value && process.env[key] === undefined) process.env[key] = value
    }
  }
}
