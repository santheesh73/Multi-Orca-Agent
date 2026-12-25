# Pottery studio class booking: requirements

## Problem
The pottery studio needs one place to publish classes with limited places, take bookings and keep a waiting list that moves up on cancellation; the request does not say how this is done today.

## Scope
- In: add a class (date, number of places); list classes; book with name and email; waiting list when full; cancel, with the waiting list moving up; data kept in SQLite; `npm start` on PORT; `npm test`; only what comes with Node; no login.
- Not now (none of these were requested): editing or deleting classes, sending email or other notifications, payments, accounts or login, use from other devices, deployment.

## Acceptance criteria
"Valid" and "invalid" values, ordering and duplicates are defined in rules.md.

Classes
- AC1: Given no classes, when the page is opened, then it says there are no classes and offers a way to add one.
- AC2: Given the add-class form, when a valid date and number of places are submitted, then the class is listed with its date, total places and free places.
- AC3: Given the add-class form, when it is submitted with an empty date, or places empty, `0` or `abc`, then an error names the field and no class is added.

Booking and waiting list
- AC4: Given a class with a free place, when a visitor submits a valid name and email, then that person is shown as booked and free places drop by 1.
- AC5: Given a full class, when a visitor submits a valid name and email, then that person is shown as on the waiting list, with their position, and the number booked does not change.
- AC6: Given the booking form, when it is submitted with an empty name, an empty email or the email `abc`, then an error names the field and nothing is saved.
- AC7: Given a class with one free place, when two valid bookings for different people are sent at the same moment, then exactly one is booked and the other is waitlisted.
- AC8: Given a full class with a waiting list, when a booked person is cancelled, then the first person in line becomes booked, the others move up one position, and the page shows who moved up.
- AC9: Given a full class with no waiting list, when a booked person is cancelled, then free places become 1.
- AC10: Given a waiting list, when a waitlisted person is cancelled, then they are removed, those behind them move up and the booked people do not change.
- AC11: Given a booking already cancelled, when the same cancel request is sent again, then a message says it is not there and no other booking changes.
- AC12: Given a class or booking that does not exist, when it is requested, then a "not found" response is returned and the app keeps running.

Running and data
- AC13: Given saved classes, bookings and a waiting list, when the app is stopped and started again, then all of them appear unchanged.
- AC14: Given `PORT=4567`, when `npm start` is run, then the app answers on port 4567 and, per the assumption below, not on the computer's network address.
- AC15: Given a port already in use, or a database file that cannot be opened, when `npm start` is run, then it exits non-zero with a message naming the cause.
- AC16: Given the database cannot be written (for example, locked by another process), when a booking or cancellation is submitted, then an error is shown and, once unlocked, no partial change exists (no cancellation without its promotion).
- AC17: Given a fresh copy on Node 22.24.0 with no `npm install`, when `npm test` is run, then it exits 0; its tests cover at least AC4, AC5 and AC8, and `package.json` lists no dependencies.
- AC18: Given a name containing `<script>alert(1)</script>`, when it is accepted and displayed, then it appears as text and does not run.

## Rules and edge cases
See rules.md. For the business analyst to settle: past dates; limit on places; more than one class on a date; the same email twice in one class; name and email limits; waiting list order and length.

## User flow
Left to ui-ux-designer (new screen).

## Triggers
- Personal data (names, emails): security-engineer.
- Database structure: database-administrator.
- New screen and user flow: ui-ux-designer.
- Code changes: qa-engineer and code-reviewer.
- Not touched: login, payments, secrets, uploads, public API, AI output, deploy.

## Assumptions and open questions
- Assumed: staff and visitors both use the browser on the desk computer, so the app accepts connections from that computer only.
- Assumed: there is no staff/visitor separation; anyone at the desk can add classes, see names and emails, and cancel any booking.
- Assumed: no email is sent; staff tell a person who has moved up.
- Assumed: if PORT is unset, port 3000 is used.
- Assumed (additions beyond the request): AC7, AC11, AC15, AC16, AC18 as safety cases.
- Ask the user (not blocking):
  1. Will visitors book from their own phones or computers? Default: no, desk computer only. A yes changes the scope, since without login anyone on the network could see and cancel bookings.
  2. Is it acceptable that no email goes to someone who moves up? Default: yes, staff contact them.
