# My Daily Tracker

Use Node.js 24.11+ and run `npm ci`, then `npm start`.
Open http://localhost:3000. Use `npm run dev` for Node watch mode.

No database setup is needed. Create an account on the sign-in page. Each
account has its own board.

## Google sign-in

Create a Google OAuth web client with http://localhost:3000 as an authorized
JavaScript origin. Copy .env.example to .env.local, set GOOGLE_CLIENT_ID to the client ID and
restart npm start. Google accounts are separate from password accounts.

## Database

Data is stored with Node's built-in SQLite in `data/tasks.sqlite`, created on
first start. Set TRACKER_DB in .env.local to use a different file. Run
`npm run db:check` to check the database. To back it up, stop the app and copy
the `data` folder. Keep it private; Git ignores the database files.

Run `npm test` with Edge installed for the local browser smoke test. It uses a
temporary database.

## Sharing

Open Invite and enter an existing username or the invite ID shown in the
recipient’s Invite panel. Invitations are delivered in the app. The recipient
can accept or decline under Shared with me. Accepting allows read-only access
to the entire board, including current and future notes. Owners can cancel
or revoke invites. Guests can leave. Open shared views refresh every 10 seconds.
