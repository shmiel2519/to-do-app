import pg from 'pg'
import { startLocal } from './local-postgres.mjs'

process.loadEnvFile(new URL('./.env.local', import.meta.url))
if (!process.env.PGPASSWORD) throw new Error('Run npm run db:setup to configure PostgreSQL.')

if (process.env.TRACKER_LOCAL === '1') startLocal()
export const db = new pg.Pool({ connectionTimeoutMillis: 5000 })

try {
  await db.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      title TEXT NOT NULL CHECK (length(trim(title)) > 0),
      completed BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS categories (name text PRIMARY KEY);
    INSERT INTO categories VALUES ('Personal'),('Work'),('Health'),('Learning'),('Home')
      ON CONFLICT DO NOTHING;
    ALTER TABLE tasks
      ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Personal' REFERENCES categories(name),
      ADD COLUMN IF NOT EXISTS due date,
      ADD COLUMN IF NOT EXISTS notes text NOT NULL DEFAULT '';
    CREATE INDEX IF NOT EXISTS tasks_due_idx ON tasks(due);
    CREATE TABLE IF NOT EXISTS users (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      username text UNIQUE,
      password_hash text,
      google_id text UNIQUE,
      CHECK ((username IS NOT NULL AND password_hash IS NOT NULL) OR google_id IS NOT NULL)
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash text PRIMARY KEY,
      user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at timestamptz NOT NULL
    );
    ALTER TABLE tasks ADD COLUMN IF NOT EXISTS user_id integer REFERENCES users(id);
    CREATE INDEX IF NOT EXISTS tasks_user_idx ON tasks(user_id);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS invite_code uuid DEFAULT gen_random_uuid() UNIQUE;
    CREATE TABLE IF NOT EXISTS board_invites (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      guest_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      accepted boolean NOT NULL DEFAULT false,
      UNIQUE(owner_id,guest_id),
      CHECK(owner_id<>guest_id)
    );
    CREATE INDEX IF NOT EXISTS invites_guest_idx ON board_invites(guest_id)
  `)
  if (import.meta.main) {
    const { rows } = await db.query('SELECT current_database() AS database, count(*) AS tasks FROM tasks')
    console.log('Connected to PostgreSQL', rows[0])
  }
} catch (error) {
  await db.end()
  throw error
}
if (import.meta.main) await db.end()
