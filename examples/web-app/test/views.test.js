'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { html } = require('../src/views/html.js');
const { homePage, classPage, errorPage } = require('../src/views/pages.js');

const cls = (over) => ({ id: 1, date: '2027-03-06', places: 8, free: 3, past: false, ...over });
const person = (id, name, position = null) => ({
  id, name, email: `${name.toLowerCase()}@example.com`,
  state: position ? 'waiting' : 'booked', position,
});
const home = (over) => homePage({ classes: [], values: { date: '', places: '' }, errors: {}, notice: null, ...over });
const one = (over) => classPage({
  cls: cls(), booked: [], waiting: [], values: { name: '', email: '' }, errors: {}, notice: null, ...over,
});
const has = (page, ...parts) => parts.forEach((p) => assert.ok(page.includes(p), `missing: ${p}`));
const lacks = (page, ...parts) => parts.forEach((p) => assert.ok(!page.includes(p), `unexpected: ${p}`));

test('html escapes values but not nested html', () => {
  assert.strictEqual(String(html`<p>${'<&>"\''}</p>`), '<p>&lt;&amp;&gt;&quot;&#39;</p>');
  assert.strictEqual(String(html`${[html`<b>${'<'}</b>`, null, false, 0]}`), '<b>&lt;</b>0');
});

test('AC18: names, emails, typed values, notices and messages appear as text', () => {
  const bad = '"><script>alert(1)</script>';
  const who = { id: 1, name: bad, email: bad, state: 'booked', position: null };
  const pages = [
    one({ booked: [who], waiting: [{ ...who, id: 2, position: 1 }], values: { name: bad, email: bad }, notice: bad, errors: { name: bad } }),
    home({ values: { date: bad, places: bad }, notice: bad, errors: { places: bad } }),
    errorPage({ status: 500, message: bad }),
  ];
  for (const page of pages) {
    lacks(page, '<script');
    has(page, '&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;');
  }
});

test('AC1: no classes', () => {
  const page = home();
  has(page, '<html lang="en">', 'name="viewport"', '<title>Pottery classes - Pottery studio</title>',
    'There are no classes yet. Add one below.', 'action="/classes"', 'Add class</button>');
  lacks(page, '<details', 'class="notice"', 'class="errors"');
});

test('AC2: class list, full and past classes', () => {
  const page = home({
    notice: 'Class added.',
    classes: [cls({ id: 1, date: '2020-01-01', past: true }), cls({ id: 2 }), cls({ id: 3, date: '2027-03-07', free: 0 })],
  });
  has(page, 'Class added.', 'Past classes (1)', '<span>Past</span>', 'href="/classes/2"',
    'Saturday 6 March 2027 (class 2)', '3 of 8 places free', 'Sunday 7 March 2027 (class 3)',
    'Full - you can join the waiting list (0 of 8 places free)');
  assert.ok(page.indexOf('(class 1)') < page.indexOf('(class 2)'));
  has(home({ classes: [cls({ past: true })] }), 'There are no upcoming classes.');
});

test('AC3: class form errors keep typed values', () => {
  const page = home({
    values: { date: '', places: 'abc' },
    errors: { date: 'Enter the class date.', places: 'Enter a whole number of places from 1 to 100.' },
  });
  has(page, '<title>Error: Pottery classes', 'Please fix the following',
    '<a href="#date">Date: Enter the class date.</a>', '<a href="#places">Number of places: ',
    'value="abc" aria-describedby="places-hint places-error" aria-invalid="true"',
    'id="date-error"', 'tabindex="-1" autofocus', 'novalidate');
  lacks(page, 'maxlength');
});

test('AC4, AC5: booking form, lists and notices', () => {
  const open = one({ notice: 'Ana is booked.' });
  has(open, 'href="/">All classes', 'Saturday 6 March 2027 (class 1)</h1>', '3 of 8 places free',
    'Ana is booked.', 'Book a place', '>Book</button>', 'action="/classes/1/bookings"',
    'No one is booked yet.', 'Nobody is waiting.');
  const full = one({ cls: cls({ places: 1, free: 0 }), booked: [person(1, 'Ana')], waiting: [person(2, 'Ben', 1)] });
  has(full, 'Full - 0 of 1 places free', 'Join the waiting list', 'Join waiting list</button>',
    'This class is full.', 'Booked (1)', 'Waiting list (1)', '<li value="1">');
});

test('AC6: booking errors keep typed values', () => {
  const page = one({ values: { name: '', email: 'abc' }, errors: { name: 'Enter your name.', email: 'Bad email.' } });
  has(page, '<title>Error: ', 'Name: Enter your name.', 'Email: Bad email.', 'value="abc"',
    'aria-describedby="email-error" aria-invalid="true"');
});

test('AC8-AC10: each active booking has a confirmed cancel with its consequence', () => {
  const page = one({ booked: [person(4, 'Ana')], waiting: [person(5, 'Ben', 1)] });
  has(page, 'action="/bookings/4/cancel"', 'action="/bookings/5/cancel"', 'Yes, cancel booking',
    ' booking for Ana, ana@example.com', 'Ben, first on the waiting list, will get the place.',
    'They will lose their position on the waiting list.');
  has(one({ booked: [person(4, 'Ana')] }), 'The place will become free.');
});

test('R6: a past class has lists only', () => {
  const page = one({ cls: cls({ past: true }), booked: [person(4, 'Ana')] });
  has(page, 'This class has passed. Bookings can no longer be changed.', 'ana@example.com');
  lacks(page, '<form', '<details');
});

test('AC11, AC12, AC16: error page heading follows status and message', () => {
  const cases = [
    [404, 'There is no class at this address. Choose one from the class list.', 'Class not found'],
    [404, 'There is no such booking. Nothing was changed.', 'Booking not found'],
    [404, 'There is no page at this address.', 'Page not found'],
    [409, 'Its bookings can no longer be changed.', 'This class has passed'],
    [409, 'It was already cancelled. Nothing else was changed. Open the class to see the current lists.', 'That booking is not there'],
    [503, 'm', 'Could not save or read'],
    [500, 'm', 'Something went wrong'],
    [421, 'm', 'Wrong address'],
    [403, 'm', 'Request blocked'],
    [405, 'm', 'Request not accepted'],
    [413, 'm', 'Request not accepted'],
    [415, 'm', 'Request not accepted'],
  ];
  for (const [status, message, heading] of cases) {
    has(errorPage({ status, message }), `<h1>${heading}</h1>`, message, 'Back to all classes');
  }
});
