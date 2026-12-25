'use strict';

const { html } = require('./html.js');

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

// 'YYYY-MM-DD' -> 'Saturday 6 March 2027', in UTC so the day cannot shift.
function longDate(date) {
  const d = new Date(`${date}T00:00:00Z`);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const classTitle = (cls) => `${longDate(cls.date)} (class ${cls.id})`;

// errorPage gets no h1, so it is chosen from the status and, where one status
// has several headings, the exact message from ux.md.
const HEADINGS_BY_MESSAGE = {
  404: {
    'There is no class at this address. Choose one from the class list.': 'Class not found',
    'There is no such booking. Nothing was changed.': 'Booking not found',
    'There is no page at this address.': 'Page not found',
  },
  409: {
    'Its bookings can no longer be changed.': 'This class has passed',
    'It was already cancelled. Nothing else was changed. Open the class to see the current lists.':
      'That booking is not there',
  },
};
const HEADINGS = {
  403: 'Request blocked',
  404: 'Page not found',
  405: 'Request not accepted',
  413: 'Request not accepted',
  415: 'Request not accepted',
  421: 'Wrong address',
  503: 'Could not save or read',
};

function page(heading, body, { hasErrors = false, before = null } = {}) {
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${hasErrors ? 'Error: ' : ''}${heading} - Pottery studio</title>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<main>
${before}<h1>${heading}</h1>
${body}
</main>
</body>
</html>
`.toString();
}

const noticeBox = (notice) =>
  notice !== null && notice !== undefined && html`<div class="notice" tabindex="-1" autofocus><p>${notice}</p></div>`;

// fields: [[name, label]] in form order.
function errorBox(errors, fields) {
  const invalid = fields.filter(([name]) => errors[name]);
  return invalid.length > 0 && html`<div class="errors" tabindex="-1" autofocus>
<h2>Please fix the following</h2>
<ul>${invalid.map(([name, label]) => html`<li><a href="#${name}">${label}: ${errors[name]}</a></li>`)}</ul>
</div>`;
}

function field({ name, label, attrs, value, error, hint }) {
  const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(' ');
  return html`<div class="field">
<label for="${name}">${label}</label>
<input id="${name}" name="${name}" ${attrs} value="${value}"${describedBy && html` aria-describedby="${describedBy}"`}${error && html` aria-invalid="true"`}>
${hint && html`<p class="hint" id="${name}-hint">${hint}</p>`}
${error && html`<p class="field-error" id="${name}-error">${error}</p>`}
</div>`;
}

function classRow(cls) {
  let status = `${cls.free} of ${cls.places} places free`;
  if (cls.free === 0) {
    status = cls.past
      ? `Full - 0 of ${cls.places} places free`
      : `Full - you can join the waiting list (0 of ${cls.places} places free)`;
  }
  return html`<li><a class="class-row" href="/classes/${cls.id}">
<span class="class-name">${classTitle(cls)}</span>
<span>${status}</span>
${cls.past && html`<span>Past</span>`}
</a></li>`;
}

const classList = (classes) => html`<ul class="classes">${classes.map(classRow)}</ul>`;

function homePage({ classes, values, errors, notice }) {
  const past = classes.filter((c) => c.past);
  const upcoming = classes.filter((c) => !c.past);
  const empty = classes.length === 0
    ? 'There are no classes yet. Add one below.'
    : 'There are no upcoming classes.';
  const body = html`${noticeBox(notice)}
${errorBox(errors, [['date', 'Date'], ['places', 'Number of places']])}
${past.length > 0 && html`<details class="past">
<summary>Past classes (${past.length})</summary>
${classList(past)}
</details>`}
<h2>Upcoming classes</h2>
${upcoming.length > 0 ? classList(upcoming) : html`<p>${empty}</p>`}
<h2>Add a class (studio staff)</h2>
<form method="post" action="/classes" novalidate>
${field({ name: 'date', label: 'Date', attrs: html`type="date"`, value: values.date, error: errors.date })}
${field({ name: 'places', label: 'Number of places', attrs: html`type="text" inputmode="numeric"`, value: values.places, error: errors.places, hint: 'A whole number from 1 to 100' })}
<button type="submit">Add class</button>
</form>`;
  return page('Pottery classes', body, { hasErrors: Object.keys(errors).length > 0 });
}

function bookingIntro(full) {
  return html`<h2>${full ? 'Join the waiting list' : 'Book a place'}</h2>
${full && html`<p>This class is full. You will be added to the end of the waiting list.</p>`}
`;
}

function bookingRow(cls, booking, consequence) {
  return html`<div class="booking">
<span class="person">${booking.name}</span>
<span class="email">${booking.email}</span>
${!cls.past && html`<details>
<summary>Cancel<span class="visually-hidden"> booking for ${booking.name}, ${booking.email}</span></summary>
<p>Cancel the booking for ${booking.name} (${booking.email})? This cannot be undone.</p>
<p>${consequence}</p>
<p>To keep it, select Cancel again.</p>
<form method="post" action="/bookings/${booking.id}/cancel">
<button type="submit" class="danger">Yes, cancel booking</button>
</form>
</details>`}
</div>`;
}

function classPage({ cls, booked, waiting, values, errors, notice }) {
  const full = cls.free === 0;
  const status = `${full ? 'Full - ' : ''}${cls.free} of ${cls.places} places free`;
  const bookedConsequence = waiting.length > 0
    ? `${waiting[0].name}, first on the waiting list, will get the place.`
    : 'The place will become free.';
  const form = html`${bookingIntro(full)}<form method="post" action="/classes/${cls.id}/bookings" novalidate>
${field({ name: 'name', label: 'Name', attrs: html`type="text" autocomplete="off"`, value: values.name, error: errors.name })}
${field({ name: 'email', label: 'Email', attrs: html`type="email" autocomplete="off"`, value: values.email, error: errors.email })}
<p>Your name and email will be visible to anyone using this computer.</p>
<button type="submit">${full ? 'Join waiting list' : 'Book'}</button>
</form>`;
  const body = html`<p>${status}</p>
${noticeBox(notice)}
${errorBox(errors, [['name', 'Name'], ['email', 'Email']])}
${cls.past ? html`<p>This class has passed. Bookings can no longer be changed.</p>` : form}
<h2>Booked (${booked.length})</h2>
${booked.length > 0
    ? html`<ul class="bookings">${booked.map((b) => html`<li>${bookingRow(cls, b, bookedConsequence)}</li>`)}</ul>`
    : html`<p>No one is booked yet.</p>`}
<h2>Waiting list (${waiting.length})</h2>
${waiting.length > 0
    ? html`<ol class="bookings waiting">${waiting.map((b) => html`<li value="${b.position}">${bookingRow(cls, b, 'They will lose their position on the waiting list.')}</li>`)}</ol>`
    : html`<p>Nobody is waiting.</p>`}`;
  return page(classTitle(cls), body, {
    hasErrors: Object.keys(errors).length > 0,
    before: html`<p><a href="/">All classes</a></p>\n`,
  });
}

function errorPage({ status, message }) {
  const heading = HEADINGS_BY_MESSAGE[status]?.[message] ?? HEADINGS[status] ?? 'Something went wrong';
  return page(heading, html`<p>${message}</p>
<p><a href="/">Back to all classes</a></p>`);
}

module.exports = { homePage, classPage, errorPage };
