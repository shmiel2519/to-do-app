import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const file = process.env.TRACKER_DB || fileURLToPath(new URL('./data/tasks.sqlite', import.meta.url))
mkdirSync(dirname(file), { recursive: true })
const sqlite = new DatabaseSync(file, { timeout: 5000, enableForeignKeyConstraints: true })

sqlite.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS categories (name TEXT PRIMARY KEY) STRICT;
  INSERT INTO categories VALUES ('Personal'),('Work'),('Health'),('Learning'),('Home')
    ON CONFLICT DO NOTHING;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password_hash TEXT,
    google_id TEXT UNIQUE,
    invite_code TEXT NOT NULL UNIQUE,
    CHECK ((username IS NOT NULL AND password_hash IS NOT NULL) OR google_id IS NOT NULL)
  ) STRICT;
  -- expires_at is in Unix seconds
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    title TEXT NOT NULL CHECK (length(trim(title)) > 0),
    category TEXT NOT NULL DEFAULT 'Personal' REFERENCES categories(name),
    notes TEXT NOT NULL DEFAULT '',
    due TEXT CHECK (due IS NULL OR due IS date(due)),
    active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0,1)),
    completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0,1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) STRICT;
  CREATE INDEX IF NOT EXISTS tasks_user_idx ON tasks(user_id);
  CREATE TABLE IF NOT EXISTS board_invites (
    id TEXT PRIMARY KEY,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    guest_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    accepted INTEGER NOT NULL DEFAULT 0 CHECK (accepted IN (0,1)),
    UNIQUE (owner_id, guest_id),
    CHECK (owner_id <> guest_id)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS invites_guest_idx ON board_invites(guest_id);
`)

// SQLite has no boolean type, and node:sqlite rejects booleans and undefined.
const bind = value => typeof value === 'boolean' ? Number(value) : value ?? null

export const db = {
  // Runs one statement; values fill $1, $2, ... in order.
  query(sql, values = []) {
    const statement = sqlite.prepare(sql)
    const params = Object.fromEntries(values.map((value, i) => ['$' + (i + 1), bind(value)]))
    if (statement.columns().length) {
      const rows = statement.all(params)
      return { rows, rowCount: rows.length }
    }
    return { rows: [], rowCount: Number(statement.run(params).changes) }
  },
  close() { sqlite.close() }
}

if (import.meta.main) {
  console.log('SQLite database ready:', file, { ...db.query('SELECT count(*) AS tasks FROM tasks').rows[0] })
  db.close()
}
