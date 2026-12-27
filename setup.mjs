import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

const file = new URL('./.env.local', import.meta.url)
const settings = readFileSync(file, 'utf8')
const config = parseEnv(settings)
if (!config.PGPASSWORD) {
  if (config.PGHOST !== 'localhost' || config.PGPORT !== '5432' ||
      config.PGUSER !== 'todo_app' || config.PGDATABASE !== 'todo_app' ||
      !/^PGPASSWORD=\r?$/m.test(settings)) {
    throw new Error('Expected default local todo_app settings.')
  }
  const password = randomBytes(32).toString('hex')
  const psql = String.raw`C:\Program Files\PostgreSQL\18\bin\psql.exe`
  console.log('Enter the local postgres administrator password when prompted.')
  const result = spawnSync(psql, ['-X', '-W', '-h', 'localhost', '-p', '5432',
    '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-f', '-'], {
    stdio: ['pipe', 'inherit', 'inherit'],
    input: `CREATE ROLE todo_app LOGIN PASSWORD '${password}';
CREATE DATABASE todo_app OWNER todo_app;
`
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(1)
  writeFileSync(file, settings.replace(/^PGPASSWORD=$/m, 'PGPASSWORD=' + password))
  process.env.PGPASSWORD = password
}
const { db } = await import('./db.mjs')
await db.end()
console.log('PostgreSQL tasks table ready.')
