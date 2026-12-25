# Booking and waiting list rules

## Terms
- **Class**: a date and a number of places.
- **Booking**: one name and email in one class. Its state is **booked** (holds a place), **waiting** (on the waiting list) or **cancelled**. **Active** = booked or waiting.
- **Free places** = places minus booked bookings.
- **Today (T)**: the local date of the computer running the app, read when it processes the request.
- **Open class**: date is T or later. **Past class**: date before T.
- **Trimmed**: leading and trailing white space removed (JavaScript `trim`).

## Rules
Source: **U** = stated by the user; **A** = assumed (including what the PRD assumed or added). There is no code yet. In examples, T+7 means seven days after today.

| # | Rule | Src | Example: input -> result |
|---|---|---|---|
| R1 | A class has a date and a number of places. Values are trimmed. The date is a real calendar date written YYYY-MM-DD, up to 9999-12-31. | U (date, places), A (format) | `2027-02-28` accepted; `2027-02-29`, `28/02/2027` and empty rejected, naming date |
| R2 | A class can be added only if its date is T or later. | A | T accepted; T-1 rejected, naming date |
| R3 | Places is digits only, value 1 to 100 inclusive. | A | `1`, `100` accepted; empty, `0`, `101`, `-1`, `2.5`, `1e1`, `abc` rejected, naming places |
| R4 | Any number of classes may share a date, even with equal places. Each is separate and has its own class number, shown with its date. Listed by date, then order added; past classes stay listed, marked past. | A | Add (T+7, 8) twice -> two classes with different numbers, the first added listed first |
| R5 | Bookings and cancellations are accepted up to the end of the class day (T = class date is in). There is no time of day. | A | Class dated T: book Ana -> booked; cancel her -> cancelled |
| R6 | A past class is frozen: no booking, no cancellation, no movement on the waiting list. Its names and states stay visible. | A | Class dated T-1 with Ana booked, Ben waiting: book Cal -> refused "class has passed"; cancel Ana -> refused, Ben stays waiting |
| R7 | Name is trimmed, then 1 to 100 characters (Unicode code points), with no control characters (U+0000-001F, U+007F-009F). All other characters are accepted and shown as text. | U (name), A (limits) | 100 x `é` and `<script>alert(1)</script>` accepted; 101 x `a`, three spaces, `An<tab>a` rejected, naming name |
| R8 | Email is trimmed, at most 254 characters, printable ASCII without spaces, with exactly one `@`. Before it: 1 to 64 characters. After it: two or more dot-separated parts, each non-empty and only letters, digits, hyphens. | U (email), A (limits) | `a@b.co`, `ana+pot@example.com` accepted; `abc`, `a@b`, `a@@b.co`, `a b@c.co`, `a@b..co`, `josé@example.com` rejected, naming email. 64 x `a` + `@` + 185 x `b` + `.com` (254) accepted; with 186 x `b` rejected |
| R9 | A class holds at most one active booking per email. Emails are compared trimmed and ignoring letter case; the name plays no part. It is stored and shown as typed (trimmed). Dots and `+tags` make different emails. | A | `Ana@Example.com` active; Bea books ` ana@example.com ` -> refused "already booked" or "already on the waiting list", nothing saved; `ana+2@example.com` accepted |
| R10 | The same email may be active in different classes, including two on one date. Equal names with different emails are different people. | A | `ana@example.com` books both R4 classes -> both accepted. "Ana" with `a1@x.co` and with `a2@x.co` in one class -> both accepted |
| R11 | A booking is booked if a place is free, otherwise waiting. Booked never exceeds places. | U | 1 place: Ana -> booked; Ben -> waiting, position 1; booked stays 1 |
| R12 | The waiting list is ordered by the order the app saved the bookings (first come, first served). Positions are 1, 2, 3 with no gaps. It has no length limit. | U (list), A (order, no limit) | 1 place, Ana booked, then Ben, Cal, Dee -> positions 1, 2, 3 |
| R13 | Cancelling a booked booking in an open class moves waiting position 1 to booked at once, in the same action, and the others move up. The page shows who moved up. No confirmation from that person is needed and no message is sent. With nobody waiting, free places rise by 1. | U (moves up), A (rest) | From R12: cancel Ana -> Ben booked, Cal 1, Dee 2. With only Ana in the class: cancel -> free places 1 |
| R14 | Cancelling a waiting booking removes it and those behind move up. Booked bookings do not change. | A | From R12: cancel Cal -> Ben 1, Dee 2; Ana booked |
| R15 | A cancellation targets one specific booking, not an email, and applies to its state at processing time. Cancelled is final: repeating it says "not there" and changes nothing. | A | Cancel Ana twice -> second says not there, one promotion only. Ben was promoted after the page loaded: cancelling Ben frees a booked place and promotes the next |
| R16 | After cancelling, the same email may book that open class again. It is a new booking: a free place if any, otherwise the end of the list. The old booking stays cancelled. | A | 1 place, Ana booked, Ben waiting: cancel Ana, book Ana -> Ben booked, Ana waiting 1. Resending the old cancel -> not there, new booking unchanged |
| R17 | Requests that change data are processed one at a time; each sees the result of the one before. Each happens completely or not at all. | A | 1 free place, Ana and Ben at once -> one booked, one waiting 1. Same email twice at once -> one saved, one refused. Cancel the same booking twice at once -> one cancel, one promotion |
| R18 | A class or booking that does not exist gives "not found"; nothing changes. | A | Book class 999999, or cancel booking 999999 -> not found |

## Decision tables
Read top down; the first matching row wins. `-` = any.

**Booking**

| Class exists | Open | Name and email valid | Email active in class | Free place | Result |
|---|---|---|---|---|---|
| no | - | - | - | - | not found (R18) |
| yes | no | - | - | - | refused, class has passed (R6) |
| yes | yes | no | - | - | refused, every invalid field named (R7, R8) |
| yes | yes | yes | yes | - | refused, duplicate (R9) |
| yes | yes | yes | no | yes | booked (R11) |
| yes | yes | yes | no | no | waiting, last position (R11, R12) |

**Cancelling**

| Booking exists | Class open | State | Anyone waiting | Result |
|---|---|---|---|---|
| no | - | - | - | not found (R18) |
| yes | no | booked or waiting | - | refused, class has passed (R6) |
| yes | - | cancelled | - | not there, no change (R15) |
| yes | yes | booked | yes | cancelled, position 1 booked (R13) |
| yes | yes | booked | no | cancelled, free places +1 (R13) |
| yes | yes | waiting | - (includes itself) | cancelled, those behind move up (R14) |

**Adding a class**: date (R1, R2) and places (R3) are both checked; every invalid field is named and nothing is added. Otherwise the class is added (R4).

**Cancel and new booking at once, full class** (R17): with someone waiting, that person gets the place and the newcomer joins the end. With nobody waiting, the newcomer ends up booked in either order.

## Open questions
None blocks building; the default applies until the user says otherwise.
1. May two people share one email in a class (a parent booking for a child)? Default: no (R9).
2. Should booking and cancelling still work on the class day itself? Default: yes (R5).
3. Do staff need to cancel or correct bookings after the class date? Default: no, the record is frozen (R6).
