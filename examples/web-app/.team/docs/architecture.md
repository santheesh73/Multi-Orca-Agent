# Pottery studio booking: architecture

## Stack
- Node 22.24.0, CommonJS, no dependencies, no build step. `node:http`, `node:sqlite`, `node:test`.
- Server-rendered HTML with plain form posts. No client JavaScript.
- Run: `npm start` -> `node src/server.js`
- Test: `npm test` -> `node --test "test/**/*.test.js"`
- `node:sqlite` needs no flag on this version; it prints an `ExperimentalWarning`, which is expected.

Environment (read only in `src/server.js`):

| Name | Default | Rule |
|---|---|---|
| `PORT` | `3000` (also when empty) | digits only, 1-65535; anything else: exit 1 naming PORT (a non-number passed to `listen` would open a named pipe) |
| `DB_FILE` | `<project root>/data/studio.db` | parent directory is created; tests use a temp directory |

The host is fixed at `127.0.0.1` and is not configurable.

## Components and files
Owners do not share files. The scrum-master does the task split.

| File | Does | Depends on | Owner |
|---|---|---|---|
| `src/db/schema.sql` | Tables and indexes | - | database-administrator |
| `src/db/open.js` | `openDb(file)` | schema.sql | database-administrator |
| `test/db.test.js` | Schema constraints, reopen | open.js | database-administrator |
| `package.json`, `.gitignore` (`data/`) | Scripts, `engines.node >=22.13`, no dependencies | - | backend-engineer |
| `src/server.js` | Env, open database, listen, startup errors | app.js, open.js | backend-engineer |
| `src/app.js` | `createApp({ db, today })` returns an unstarted `http.Server`; routing, body reading, status codes | all below | backend-engineer |
| `src/security.js` | Host, Origin, content type, body limit, response headers | - | backend-engineer |
| `src/validate.js` | R1-R3, R7, R8, `localToday()` | - | backend-engineer |
| `src/bookings.js` | Reads and transactions for classes and bookings (R4-R6, R9-R18) | db handle, validate.js | backend-engineer |
| `test/helpers.js`, `test/rules.test.js`, `test/http.test.js`, `test/security.test.js`, `test/start.test.js` | Rules, HTTP, defences, process start | app | backend-engineer |
| `src/views/html.js` | Auto-escaping `html` template tag | - | frontend-engineer |
| `src/views/pages.js` | Page render functions (pure: data in, string out) | html.js | frontend-engineer |
| `public/style.css` | The only static file | - | frontend-engineer |
| `test/views.test.js` | Escaping, page content | pages.js | frontend-engineer |

Shared interfaces, fixed in api-contract.md: `openDb`, the render functions, the routes and form field names. Order: `package.json` and database files first; views and backend can then be built in parallel; `test/http.test.js` needs both.

## Data model
```
classes   id INTEGER PK AUTOINCREMENT          -- the class number shown (R4)
          date TEXT NOT NULL                   -- 'YYYY-MM-DD'
          places INTEGER NOT NULL CHECK 1..100

bookings  id INTEGER PK AUTOINCREMENT          -- also the waiting list order (R12)
          class_id INTEGER NOT NULL REFERENCES classes(id)
          name TEXT NOT NULL                   -- trimmed, as typed
          email TEXT NOT NULL                  -- trimmed, as typed
          state TEXT NOT NULL CHECK IN ('booked','waiting','cancelled')

UNIQUE INDEX on bookings(class_id, lower(email)) WHERE state IN ('booked','waiting')   -- R9
INDEX on bookings(class_id, state, id)
```
- Nothing is deleted. Cancelling sets `state`; booking again inserts a new row (R16).
- Derived, never stored: free places (`places` - booked count), position (rank by `id` among waiting), past (`date < today`).
- `places` as an upper bound on booked rows (R11) is enforced by the transaction, not the schema.
- Schema uses `IF NOT EXISTS` and is applied at every start. `PRAGMA foreign_keys=ON`, `busy_timeout=1000`, default rollback journal.

## Writes and concurrency (AC7, AC16, R17)
- Every change: `BEGIN IMMEDIATE`, then check, write, `COMMIT`; on any throw, including from `COMMIT`, `ROLLBACK` and rethrow. A rule refusal also rolls back.
- No `await` between `BEGIN` and `COMMIT`. `DatabaseSync` is synchronous, so one request's transaction finishes before the next starts; `IMMEDIATE` also covers a second process on the same file.
- The request body is fully read before `today()` is called and before `BEGIN`.
- Cancel and promotion are in the same transaction.
- A locked database blocks the whole server for up to `busy_timeout` (1 s). Accepted for one desk.

## Controlling "today" (R6)
- `createApp({ db, today })`: `today` is a function returning `'YYYY-MM-DD'`, default `localToday` (local getters on `new Date()`, not `toISOString`, which gives the UTC date).
- It is called once per request and the value passed to `bookings.js` and the views. Those never read the clock.
- Tests pass a variable clock: set it to T, add a class and book through the app, then move it to T+1 to make the class past. No environment variable or route changes the date in production.

## How the harder criteria are met
| AC | Design | Test |
|---|---|---|
| AC7 | Transaction rule above | `http.test.js`: one-place class, two POSTs with `Promise.all`; final state is 1 booked, 1 waiting |
| AC14 | `listen(PORT, '127.0.0.1')` | `start.test.js`: spawn `npm start` with a free PORT and temp `DB_FILE`; `127.0.0.1` answers; each non-internal IPv4 from `os.networkInterfaces()` is refused (that part is skipped, visibly, if there is none). Manual check with `PORT=4567` |
| AC15 | Start order: check PORT, `openDb`, then `listen`. Failure: one line on stderr, exit 1. `Cannot open database <path>: <sqlite message>` or `Port <n> is already in use` (other listen errors print their message) | `start.test.js`: occupied port; `DB_FILE` is a directory; `DB_FILE` is a non-SQLite file |
| AC16 | Transaction rule; SQLite errors give 503; the error page reads no database | `http.test.js`: (a) a second connection holds `BEGIN IMMEDIATE`; POST book and cancel give 503; after `ROLLBACK`, rows unchanged. (b) mid-transaction failure: a test trigger `BEFORE UPDATE ON bookings WHEN NEW.state='booked'` doing `RAISE(ABORT,...)`; cancel gives 503 and the booking is still booked, the waiter still waiting. (a) alone would not prove (b) |

## Failure handling
| Case | User sees |
|---|---|
| Database locked, read-only, full or unreadable during a request | 503 page: "The database is not available. Nothing was changed. Try again." |
| Database cannot be opened at start | Exit 1 with the cause (AC15) |
| Unexpected error | 500 page without internals; stack on stderr; server keeps running |

No other outside dependency. Names and emails are not logged.

## Security boundary
Defences against other web pages in the desk browser are in api-contract.md, "Rules for every request". Out of scope: other programs or OS users on the desk computer, who can reach the port or the file.

## Choices
| Choice | Instead of | Why |
|---|---|---|
| Server-rendered pages, form posts | JSON API plus client script | Fewer parts; CSP can forbid all script (AC18) |
| Host and Origin checks | CSRF tokens | No sessions; browsers send Origin on every POST; less to build |
| Injected `today` function | Env variable or faked system clock | Cannot be set in production; can change mid-test |
| Booking id as queue order | Stored position or timestamp | No renumbering, no ties, no clock dependence |
| Cancel keeps the row | Delete | Tells "already cancelled" (R15) from "never existed" (R18) |
| Rollback journal | WAL | One process; a single data file |
| Fixed `127.0.0.1` | `localhost` or configurable host | Predictable; cannot be exposed by mistake |
