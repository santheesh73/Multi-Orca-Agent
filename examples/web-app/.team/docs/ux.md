# Screens and flows

Server-rendered pages, no client JavaScript. Routes and render functions are those of api-contract.md.

## Tasks and paths
- Visitor, book or join the waiting list: `/` -> choose a class -> name, email, "Book" -> result on the class page.
- Staff, add a class: `/` -> date, places, "Add class" -> listed on `/`.
- Staff, cancel: `/` -> class -> "Cancel" on the person -> "Yes, cancel booking" -> result, with who moved up.

## Common to all pages
- `<html lang="en">`, viewport meta, one `<h1>`, one `<main>`. `<title>` is "<h1> - Pottery studio", prefixed "Error: " when `errors` is not empty.
- Class and error pages start with the link "All classes" (error page: "Back to all classes").
- Dates show as "Saturday 6 March 2027" (format the string as UTC so the day cannot shift).
- **Notice** (`notice` not null): a box above the content, with `tabindex="-1" autofocus` so it is focused and read after the redirect. It carries both success and duplicate refusal, so it has one neutral style; the words say which.
- **Field errors**: a box above the content, also `tabindex="-1" autofocus`, headed "Please fix the following", one link per error to its field, as "Date: <message>". Under each invalid field the same message; the input gets `aria-invalid="true"` and `aria-describedby` pointing to it, plus a 2px error border.
- Loading: none designed. Each action is a normal page load with the browser's own indicator.

## Screen 1: Classes (`GET /`, `homePage`)
Purpose: pick a class, or add one. Main action: open a class.

    Pottery classes                      h1
    [notice]
    Upcoming classes                     h2
      Saturday 6 March 2027 (class 1)    link, whole row
      3 of 8 places free
      Sunday 7 March 2027 (class 2)
      Full - you can join the waiting list (0 of 8 places free)
    > Past classes (4)                   <details>, placed before the upcoming list
    Add a class (studio staff)           h2
      Date [date]
      Number of places [    ]   "A whole number from 1 to 100"
      [Add class]

- Order stays by date then id (R4). Past classes are therefore first; fold them in `<details><summary>Past classes (n)</summary>`, each row ending "Past", so upcoming ones are not buried. Omit when there are none.
- Date: `type="date"`, `name="date"`. Places: `type="text" inputmode="numeric"`, `name="places"` (a number input would hide "abc").

| State | Shows | Way out |
|---|---|---|
| No classes (AC1) | "There are no classes yet. Add one below." and the form | Add a class |
| None upcoming, some past | "There are no upcoming classes." | Add a class |
| Success (AC2) | notice "Class added." | Open it from the list |
| Errors (AC3) | error box, typed values kept | Correct and resubmit |
| Many classes | one column, page scrolls | - |

Field errors:
- date empty: "Enter the class date."
- date not a real YYYY-MM-DD date: "Enter a real date as YYYY-MM-DD."
- date before today: "Choose today or a later date."
- places invalid or empty: "Enter a whole number of places from 1 to 100."

## Screen 2: One class (`GET /classes/<id>`, `classPage`)
Purpose: book; see and cancel bookings. Main action: "Book".

    All classes
    Saturday 6 March 2027 (class 1)      h1
    3 of 8 places free
    [notice]
    Book a place                         h2
      Name  [        ]
      Email [        ]
      "Your name and email will be visible to anyone using this computer."
      [Book]
    Booked (5)                           h2
      Ana Silva   ana@example.com        > Cancel
    Waiting list (0)                     h2
      Nobody is waiting.

- The form comes first so a visitor need not go through other people's details to book.
- When `free` is 0: status "Full - 0 of 8 places free", heading "Join the waiting list", button "Join waiting list", plus "This class is full. You will be added to the end of the waiting list."
- Inputs: `name="name"` `type="text"`; `name="email"` `type="email"`; both `autocomplete="off"`, so the shared browser is less likely to suggest earlier visitors' details. Form `novalidate`, no `maxlength`.
- Booked is a `<ul>`; the waiting list an `<ol>` showing each `position`. Each row: name, email, cancel control.

### Cancel: two clicks, no new route
Each active booking has a closed `<details>`:

    > Cancel            <summary>; hidden text adds " booking for Ana Silva, ana@example.com"
      Cancel the booking for Ana Silva (ana@example.com)? This cannot be undone.
      <consequence>
      [Yes, cancel booking]      <form method="post" action="/bookings/<id>/cancel">

- Consequence, booked and someone waiting: "Ben Costa, first on the waiting list, will get the place."
- Booked, nobody waiting: "The place will become free."
- Waiting: "They will lose their position on the waiting list."
- To back out, activate "Cancel" again to close; nothing is sent. The summary reads "Cancel" open or closed, so the confirm text says "To keep it, select Cancel again."
- The submit button is the only danger-coloured element and sits below the text, not where "Cancel" was clicked, so a double click cannot confirm.

| State | Shows | Way out |
|---|---|---|
| Nobody booked | "No one is booked yet." | Book |
| Nobody waiting | "Nobody is waiting." | - |
| Past (R6) | "This class has passed. Bookings can no longer be changed." Lists only; no form, no cancel | All classes |
| Booked (AC4) | notice "Ana Silva is booked. No email is sent, so please note the date." | All classes |
| Waitlisted (AC5) | notice "Ana Silva is on the waiting list at position 2. No email is sent; studio staff will tell you if you get a place." | All classes |
| Cancelled (AC9, AC10) | notice "The booking for Ana Silva (ana@example.com) was cancelled." | All classes |
| Cancelled with promotion (AC8) | the above plus " Ben Costa (ben@example.com) moved up from the waiting list and is now booked. Staff: please tell them, no email is sent." | All classes |
| Duplicate, booked (R9) | notice "Nothing new was saved: that email is already booked in this class." Typed values kept | All classes, or use another email |
| Duplicate, waiting | notice "Nothing new was saved: that email is already on the waiting list for this class." | same |
| Errors (AC6) | error box, typed values kept | Correct and resubmit |
| Long lists (100 booked, unlimited waiting) | all shown, form stays above; long names and emails wrap (`overflow-wrap: anywhere`) | scroll |

Field errors:
- name empty: "Enter your name."
- name over 100: "Use 100 characters or fewer for your name."
- name with control characters: "Remove tabs or other hidden characters from your name."
- email empty: "Enter your email address."
- email invalid: "Enter an email address like name@example.com, without spaces or accented letters."
- email over 254: "Use 254 characters or fewer for your email."

Names appear as escaped text, including `<script>` (AC18).

## Screen 3: Error (`errorPage`)
h1, the message, link "Back to all classes". Focus is not moved. No empty or loading state: it always has a message.

| Status | h1 | message |
|---|---|---|
| 404 class (AC12) | Class not found | There is no class at this address. Choose one from the class list. |
| 404 booking (AC12) | Booking not found | There is no such booking. Nothing was changed. |
| 404 other | Page not found | There is no page at this address. |
| 409 passed | This class has passed | Its bookings can no longer be changed. |
| 409 cancelled (AC11) | That booking is not there | It was already cancelled. Nothing else was changed. Open the class to see the current lists. |
| 503 (AC16) | Could not save or read | The database is busy or unavailable. Nothing was changed. Wait a moment, go back and try again. If it keeps happening, tell studio staff. |
| 500 | Something went wrong | Go to the class list and check whether your change is there before trying again. |
| 421 | Wrong address | Open the app using localhost or 127.0.0.1 on this computer. |
| 403 | Request blocked | The form did not come from this app. Open the class list and try again. |
| 405, 413, 415 | Request not accepted | Open the class list and try again. |

Startup failures (AC15), restart persistence (AC13), port (AC14) and tests (AC17) have no screen. AC7 shows as the Booked and Waitlisted states.

## Accessibility and style
- Visible `<label>` for every input; hint tied with `aria-describedby`. Tab order is document order; no positive `tabindex`.
- Focus: `outline: 3px solid #1d4ed8; outline-offset: 2px` on links, summary, inputs, buttons and boxes.
- "Full", "Past" and errors are always words, never colour only.
- Text #1f1f1f on #ffffff. Links and primary button #1d4ed8 (button text white). Errors and danger button #b91c1c (white text). Input border #6b7280. Notice background #eef2ff, border 2px #1d4ed8; error box border 2px #b91c1c.
- System font, 16px (inputs too), line height 1.5; h1 24px, h2 20px. Spacing 8, 16, 24px. Main column max-width 640px, centred.
- Inputs, buttons, summaries and class rows are at least 44px high.

## At 360px wide
16px side padding, no horizontal scroll. Inputs and buttons full width. In booking rows, name, email and "Cancel" stack in that order, with a divider between people.
