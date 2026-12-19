// bun run dev: the API server (port 8787, restarts on change) and the storefront (port 5173) together.
// Open http://127.0.0.1:5173
import { loadEnvFiles } from '../server/loadEnv'

loadEnvFiles()
const run = (cmd: string[]) => Bun.spawn(cmd, { stdout: 'inherit', stderr: 'inherit', stdin: 'inherit', env: process.env })
const api = run(['bun', '--watch', 'server/node.ts'])
const web = run(['bunx', 'vite', '--host', '0.0.0.0'])
const stop = () => {
  api.kill()
  web.kill()
}
process.on('SIGINT', () => {
  stop()
  process.exit(0)
})
await Promise.race([api.exited, web.exited])
stop()
