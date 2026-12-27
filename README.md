# My Daily Tracker

Use Node.js 24.11+ and run `npm ci`, then `npm start`.
Open http://localhost:3000. Use `npm run dev` for Node watch mode.

Configure PostgreSQL before starting the server. Create an account on the
sign-in page. Each account has its own board. Existing unassigned tasks stay
in the database and are not automatically linked to new accounts.

## Google sign-in

Create a Google OAuth web client with http://localhost:3000 as an authorized
JavaScript origin. Set GOOGLE_CLIENT_ID in .env.local to the client ID and
restart npm start. Google accounts are separate from password accounts.

## PostgreSQL on Windows

1. With PostgreSQL 18 running locally, copy .env.example to .env.local if missing.
2. Run `npm run db:setup` and enter the postgres administrator password at
   the prompt. The script expects the todo_app role and database names to be
   unused. It saves the generated application password in .env.local.
   For an existing database, fill in .env.local instead.
3. Run `npm run db:check` and restart the app. The server adds the columns
   for status, category, due date and notes. Keep .env.local private.

Run `npm test` with Edge installed for the local browser smoke test.
This installation uses a separate PostgreSQL 18 cluster on 127.0.0.1 port 5433 under %LOCALAPPDATA%\MyDailyTracker. Keep admin.txt private. TRACKER_LOCAL=1 starts this cluster automatically with the app. No further setup is needed.


## Sharing

Open Invite and enter an existing username or the invite ID shown in the
recipient’s Invite panel. Invitations are delivered in the app. The recipient
can accept or decline under Shared with me. Accepting allows read-only access
to the entire board, including current and future notes. Owners can cancel
or revoke invites. Guests can leave. Open shared views refresh every 10 seconds.
