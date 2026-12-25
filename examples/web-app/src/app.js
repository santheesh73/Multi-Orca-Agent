'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const bookings = require('./bookings.js');
const security = require('./security.js');
const { localToday } = require('./validate.js');
const { homePage, classPage, errorPage } = require('./views/pages.js');

const STYLE = path.join(__dirname, '..', 'public', 'style.css');

const ID = '([1-9][0-9]{0,14})';
const ID_ONLY = new RegExp(`^${ID}$`);

const MESSAGES = {
  noClass: 'There is no class at this address. Choose one from the class list.',
  noBooking: 'There is no such booking. Nothing was changed.',
  noPage: 'There is no page at this address.',
  passed: 'Its bookings can no longer be changed.',
  cancelled: 'It was already cancelled. Nothing else was changed. Open the class to see the current lists.',
  unavailable: 'The database is busy or unavailable. Nothing was changed. Wait a moment, go back and try again. If it keeps happening, tell studio staff.',
  unexpected: 'Go to the class list and check whether your change is there before trying again.',
  host: 'Open the app using localhost or 127.0.0.1 on this computer.',
  origin: 'The form did not come from this app. Open the class list and try again.',
  notAccepted: 'Open the class list and try again.',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    ...security.HEADERS,
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...headers,
  });
  res.end(body);
}

const sendError = (res, status, message, headers) =>
  send(res, status, errorPage({ status, message }), headers);

const redirect = (res, location) => send(res, 303, '', { Location: location });

const queryId = (query, name) => {
  const value = query.get(name);
  return value !== null && ID_ONLY.test(value) ? Number(value) : null;
};

function sendHome(res, db, today, { status = 200, values = { date: '', places: '' }, errors = {}, notice = null } = {}) {
  send(res, status, homePage({
    classes: bookings.listClasses(db, today), values, errors, notice,
  }));
}

function sendClass(res, db, cls, { status = 200, values = { name: '', email: '' }, errors = {}, notice = null } = {}) {
  send(res, status, classPage({
    cls, ...bookings.classBookings(db, cls.id), values, errors, notice,
  }));
}

// The query only selects a message; it is shown only if the stored state agrees.
function classNotice(db, classId, query) {
  const find = (name) => {
    const id = queryId(query, name);
    return id === null ? null : bookings.findBooking(db, classId, id);
  };
  const made = find('booking');
  if (made?.state === 'booked') {
    return `${made.name} is booked. No email is sent, so please note the date.`;
  }
  if (made?.state === 'waiting') {
    return `${made.name} is on the waiting list at position ${made.position}. No email is sent; studio staff will tell you if you get a place.`;
  }
  const gone = find('cancelled');
  if (gone?.state !== 'cancelled') return null;
  let notice = `The booking for ${gone.name} (${gone.email}) was cancelled.`;
  const moved = find('promoted');
  if (moved?.state === 'booked') {
    notice += ` ${moved.name} (${moved.email}) moved up from the waiting list and is now booked. Staff: please tell them, no email is sent.`;
  }
  return notice;
}

const ROUTES = [
  {
    method: 'GET',
    path: /^\/$/,
    handle({ res, db, today, query }) {
      const added = queryId(query, 'added');
      const notice = added !== null && bookings.findClass(db, added, today) ? 'Class added.' : null;
      sendHome(res, db, today, { notice });
    },
  },
  {
    method: 'GET',
    path: /^\/style\.css$/,
    handle({ res }) {
      send(res, 200, fs.readFileSync(STYLE, 'utf8'), { 'Content-Type': 'text/css; charset=utf-8' });
    },
  },
  {
    method: 'POST',
    path: /^\/classes$/,
    handle({ res, db, today, form }) {
      const values = { date: form.get('date') ?? '', places: form.get('places') ?? '' };
      const result = bookings.addClass(db, values, today);
      if (result.refused) return sendHome(res, db, today, { status: 422, values, errors: result.errors });
      redirect(res, `/?added=${result.id}`);
    },
  },
  {
    method: 'GET',
    path: new RegExp(`^/classes/${ID}$`),
    handle({ res, db, today, query, id }) {
      const cls = bookings.findClass(db, id, today);
      if (!cls) return sendError(res, 404, MESSAGES.noClass);
      sendClass(res, db, cls, { notice: classNotice(db, id, query) });
    },
  },
  {
    method: 'POST',
    path: new RegExp(`^/classes/${ID}/bookings$`),
    handle({ res, db, today, form, id }) {
      const values = { name: form.get('name') ?? '', email: form.get('email') ?? '' };
      const result = bookings.book(db, id, values, today);
      switch (result.refused) {
        case undefined:
          return redirect(res, `/classes/${id}?booking=${result.id}`);
        case 'not-found':
          return sendError(res, 404, MESSAGES.noClass);
        case 'passed':
          return sendError(res, 409, MESSAGES.passed);
        case 'invalid':
          return sendClass(res, db, bookings.findClass(db, id, today),
            { status: 422, values, errors: result.errors });
        default:
          return sendClass(res, db, bookings.findClass(db, id, today), {
            status: 409,
            values,
            notice: result.state === 'booked'
              ? 'Nothing new was saved: that email is already booked in this class.'
              : 'Nothing new was saved: that email is already on the waiting list for this class.',
          });
      }
    },
  },
  {
    method: 'POST',
    path: new RegExp(`^/bookings/${ID}/cancel$`),
    handle({ res, db, today, id }) {
      const result = bookings.cancel(db, id, today);
      if (result.refused === 'not-found') return sendError(res, 404, MESSAGES.noBooking);
      if (result.refused === 'passed') return sendError(res, 409, MESSAGES.passed);
      if (result.refused === 'cancelled') return sendError(res, 409, MESSAGES.cancelled);
      const promoted = result.promotedId === null ? '' : `&promoted=${result.promotedId}`;
      redirect(res, `/classes/${result.classId}?cancelled=${id}${promoted}`);
    },
  },
];

async function handle(req, res, db, today, port) {
  if (!security.hostAllowed(req, port)) return sendError(res, 421, MESSAGES.host);

  const [pathname, ...search] = req.url.split('?');
  const matching = ROUTES.filter((route) => route.path.test(pathname));
  if (matching.length === 0) return sendError(res, 404, MESSAGES.noPage);
  const route = matching.find((r) => r.method === req.method);
  if (!route) {
    return sendError(res, 405, MESSAGES.notAccepted, { Allow: matching.map((r) => r.method).join(', ') });
  }

  let form = null;
  if (req.method === 'POST') {
    if (!security.originAllowed(req)) return sendError(res, 403, MESSAGES.origin);
    if (!security.isForm(req)) return sendError(res, 415, MESSAGES.notAccepted);
    const body = await security.readBody(req);
    if (body === null) return sendError(res, 413, MESSAGES.notAccepted);
    form = new URLSearchParams(body);
  }

  const id = Number(route.path.exec(pathname)[1]);
  // The date is read once, after the body has arrived (R6).
  route.handle({ res, db, today: today(), query: new URLSearchParams(search.join('?')), form, id });
}

// Returns an unstarted server.
function createApp({ db, today = localToday }) {
  // requireHostHeader off: a missing Host gets our 421 page, not Node's bare 400.
  const server = http.createServer({ requireHostHeader: false }, (req, res) => {
    handle(req, res, db, today, server.address().port).catch((err) => {
      // The caller went away while sending: nothing to answer or report.
      if (req.destroyed && !req.complete) return;
      const unavailable = err.code === 'ERR_SQLITE_ERROR';
      // Submitted names and emails are never logged.
      console.error(unavailable ? `Database error: ${err.message}` : err.stack);
      if (res.headersSent) return res.destroy();
      if (unavailable) return sendError(res, 503, MESSAGES.unavailable);
      sendError(res, 500, MESSAGES.unexpected);
    });
  });
  return server;
}

module.exports = { createApp };
