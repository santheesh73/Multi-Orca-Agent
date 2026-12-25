---
task: T7
role: frontend-engineer
status: done
next: T8
---

## files_changed
- src/views/html.js
- src/views/pages.js
- public/style.css
- test/views.test.js
- .team/handoffs/T7-frontend-engineer.md

## evidence
- Before the change: `node --test test/db.test.js` -> 9 pass, 0 fail. There is no build step or package.json yet.
- `node --test test/views.test.js test/db.test.js` (Node v22.24.0) -> exit 0 (output piped through tail)
  > # tests 19
  > # pass 19
  > # fail 0
  - views tests cover the display side of AC1-AC6, AC8-AC12, AC16, AC18
- Headless Chrome, `node /tmp/v/check.js` (throwaway server with fixture pages and the contract's CSP; /tmp, not kept), 360 and 1280 px, details opened, 100-character names and long emails:
  - home with errors, full class, error page: scrollWidth <= viewport at both widths (360: 345, 345, 360)
  - error box and notice are focused on load, with a solid outline (with focus emulation on)
  - keyboard on the class page: Tab to Name, Email, button, Cancel summary (all 44px, solid outline); Enter opens it; Tab to "Yes, cancel booking"; Enter sent `POST /bookings/1/cancel` with an empty body
  - `<script>alert(1)</script>` shown as text; the only logged error was the throwaway server's 404 for that POST
  - screenshots viewed: class page at 360 and 1280, home at 360

## For T8: what app.js must pass

Shapes are as in api-contract.md. Always pass `values` with both keys as strings, `errors` as an object (`{}` when none; any key adds "Error: " to the title), `notice` as a string or `null`, `free` as a number. Pass plain text, never escaped.

### errorPage({ status, message })
The h1 comes from status, and for 404 and 409 from the exact message. Copy these character for character. A wrong 404 message gives "Page not found"; a wrong 409 message gives "Something went wrong".

| status | message | h1 shown |
|---|---|---|
| 404 (class) | `There is no class at this address. Choose one from the class list.` | Class not found |
| 404 (booking) | `There is no such booking. Nothing was changed.` | Booking not found |
| 404 (other) | `There is no page at this address.` | Page not found |
| 409 (passed; booking or cancel) | `Its bookings can no longer be changed.` | This class has passed |
| 409 (already cancelled) | `It was already cancelled. Nothing else was changed. Open the class to see the current lists.` | That booking is not there |
| 503 | `The database is busy or unavailable. Nothing was changed. Wait a moment, go back and try again. If it keeps happening, tell studio staff.` | Could not save or read |
| 500 | `Go to the class list and check whether your change is there before trying again.` | Something went wrong |
| 421 | `Open the app using localhost or 127.0.0.1 on this computer.` | Wrong address |
| 403 | `The form did not come from this app. Open the class list and try again.` | Request blocked |
| 405, 413, 415 | `Open the class list and try again.` | Request not accepted |

The duplicate-booking 409 is not an errorPage: render classPage with a notice.

### Notices (`<...>` = stored values)
- homePage, class added: `Class added.`
- booked: `<name> is booked. No email is sent, so please note the date.`
- waiting: `<name> is on the waiting list at position <n>. No email is sent; studio staff will tell you if you get a place.`
- cancelled: `The booking for <name> (<email>) was cancelled.`
- cancelled with promotion: `The booking for <name> (<email>) was cancelled. <name2> (<email2>) moved up from the waiting list and is now booked. Staff: please tell them, no email is sent.`
- duplicate, existing one booked (keep typed values): `Nothing new was saved: that email is already booked in this class.`
- duplicate, existing one waiting (keep typed values): `Nothing new was saved: that email is already on the waiting list for this class.`

### Field errors (`errors.<field>`)
- date empty: `Enter the class date.`
- date not a real YYYY-MM-DD: `Enter a real date as YYYY-MM-DD.`
- date before today: `Choose today or a later date.`
- places empty or invalid: `Enter a whole number of places from 1 to 100.`
- name empty: `Enter your name.`
- name over 100: `Use 100 characters or fewer for your name.`
- name with control characters: `Remove tabs or other hidden characters from your name.`
- email empty: `Enter your email address.`
- email invalid: `Enter an email address like name@example.com, without spaces or accented letters.`
- email over 254: `Use 254 characters or fewer for your email.`

## open_issues
- Untested until T8: the pages with real data and real form submissions (fixtures only here). Mouse clicks were not exercised. The 1280 home page and the error page were measured, not looked at.
- minor: with no client JavaScript, a double click on "Add class" can add two classes (R4 allows duplicates). A repeated booking or cancel is refused only if T8 applies R9 and R15.
- minor: a browser's `type="date"` input shows blank for a value that is not a real date, so such a typed value is not visibly kept (only reachable by a hand-made request).
- minor: ux.md puts the error page link both at the start (common rules) and after the message (Screen 3); it is after the message.
