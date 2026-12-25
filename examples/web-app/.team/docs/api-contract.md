# API contract

Changing this file after design approval needs the system-architect and a line in decisions.md.

## Rules for every request
Who may call: the desk browser. No login. Checked in this order, before any database access:

1. **Host** (DNS rebinding): must equal, ignoring case, `127.0.0.1:<port>` or `localhost:<port>`, where `<port>` is the port the server is listening on (`:<port>` may be absent only if it is 80). Else or missing: **421**.
2. **Method and path**: unknown path **404**; known path, wrong method **405** with `Allow`. `HEAD` is not supported.
3. **POST only, cross-site forms**: `Origin` must be present and equal `http://` + the `Host` value (`null` fails). If `Sec-Fetch-Site` is present it must be `same-origin` or `none`. Else **403**.
4. **POST only**: `Content-Type` `application/x-www-form-urlencoded` (parameters allowed), else **415**. Body at most 16 KiB, else **413**.

`GET` never changes data. No CORS headers are ever sent.

Headers on every response:
- `Content-Security-Policy: default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`
- `X-Frame-Options: DENY` (with `frame-ancestors`: no click-jacked Cancel button)
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: same-origin` (not `no-referrer`, which makes browsers send `Origin: null` on our own forms)
- `Cross-Origin-Resource-Policy: same-origin`
- `Cache-Control: no-store`

Pages are `text/html; charset=utf-8` with `<meta charset="utf-8">`. All errors are HTML pages with a plain message and a link to `/`.
Common errors on any route: **503** SQLite error (nothing changed), **500** unexpected.
`<id>` is `[1-9][0-9]{0,14}`; anything else is **404**.
Field rules are in rules.md (R1-R3, R7, R8). A missing field counts as empty; unknown fields are ignored; a repeated field uses the first.
Test callers must set `Origin` on POST; Host tests need `http.request`, as `fetch` cannot override `Host`.

## GET /
- Purpose: list classes (by date, then id) with number, date, total, free, past mark; add-class form.
- Input: none. A `?added=<id>` query shows "Class added" if that class exists.
- Success: 200. With no classes, says so and still shows the form.
- Errors: common.
- Criteria: AC1, AC2.

## POST /classes
- Input: `date` (R1, R2), `places` (R3).
- Success: **303** `Location: /?added=<id>`.
- Errors: **422** the `/` page with the typed values and a message naming each invalid field (`date`, `places`); nothing added.
- Example: `date=2027-03-01&places=8` -> 303 `/?added=1`
- Criteria: AC2, AC3.

## GET /classes/<id>
- Purpose: one class: date, number, places, free, booked list, waiting list with positions, each with name and email; booking form; a cancel button per active booking. Past: marked, no form, no buttons.
- Input: optional `?booking=<id>`, `?cancelled=<id>`, `?promoted=<id>`. They only select a message. Ignored unless that booking is in this class and its current state fits (booked or waiting; cancelled; booked). No message text comes from the URL.
- Success: 200.
- Errors: **404** "Class not found"; common.
- Criteria: AC2, AC4, AC5, AC8, AC10, AC12, AC18.

## POST /classes/<id>/bookings
- Input: `name` (R7), `email` (R8).
- Success: **303** `Location: /classes/<id>?booking=<bookingId>`; the page says booked, or waiting with position.
- Errors, first match wins:
  - **404** class not found
  - **409** "This class has passed"
  - **422** class page with typed values, naming every invalid field
  - **409** class page: "already booked" or "already on the waiting list"
- Example: `name=Ana&email=ana%40example.com` -> 303 `/classes/1?booking=1`
- Criteria: AC4, AC5, AC6, AC7, AC9, AC12, AC16.

## POST /bookings/<id>/cancel
- Input: no fields (empty urlencoded body).
- Success: **303** `Location: /classes/<classId>?cancelled=<id>`, plus `&promoted=<otherId>` if someone moved up; the page names who moved up.
- Errors, first match wins:
  - **404** booking not found
  - **409** "This class has passed" (state booked or waiting)
  - **409** "That booking is not there (already cancelled)"; nothing changes
- Example: cancel booking 1 with booking 2 waiting -> 303 `/classes/1?cancelled=1&promoted=2`
- Criteria: AC8, AC9, AC10, AC11, AC12, AC16.

## GET /style.css
- Success: 200 `text/css; charset=utf-8`, the content of `public/style.css`. No other files are served.

## openDb(file) - `src/db/open.js`
- Caller: `server.js`, tests.
- Success: a `DatabaseSync` with the pragmas set and the schema applied; creates the parent directory.
- Errors: throws (directory, non-SQLite file, no permission, locked past 1 s).
- Criteria: AC13, AC15.

## Render functions - `src/views/pages.js`
Caller: `app.js`. Each returns a complete HTML document string. All values go through the escaping `html` tag (AC18).

```
Class   = { id, date, places, free, past }                       // past: boolean
Booking = { id, name, email, state, position }                   // position: number if waiting, else null
Errors  = { date?, places?, name?, email? }                      // message per invalid field

homePage({ classes: Class[], values: {date, places}, errors: Errors, notice: string|null })
classPage({ cls: Class, booked: Booking[], waiting: Booking[], values: {name, email}, errors: Errors, notice: string|null })
errorPage({ status: number, message: string })
```
- `booked` in id order, `waiting` in position order; cancelled bookings are not listed.
- `notice` is plain text built by `app.js` (result, promotion, duplicate refusal); the view escapes it.
- Forms use `novalidate` and no `maxlength` (it counts UTF-16 units, not code points), so the server's messages are what the user sees (AC3, AC6). Field names as above; `values` are refilled.
- Layout and wording beyond this are for ux.md.
