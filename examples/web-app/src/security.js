'use strict';

// api-contract.md, "Rules for every request".

const HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cache-Control': 'no-store',
};

const BODY_LIMIT = 16 * 1024;

// DNS rebinding: only this computer's own names, with the listening port.
function hostAllowed(req, port) {
  const host = (req.headers.host ?? '').toLowerCase();
  return ['127.0.0.1', 'localhost'].some(
    (name) => host === `${name}:${port}` || (port === 80 && host === name));
}

// Cross-site forms. Call only after hostAllowed.
function originAllowed(req) {
  const { origin, host } = req.headers;
  const site = req.headers['sec-fetch-site'];
  return origin === `http://${host.toLowerCase()}`
    && (site === undefined || site === 'same-origin' || site === 'none');
}

function isForm(req) {
  const type = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  return type === 'application/x-www-form-urlencoded';
}

// Resolves to the body text, or null if it is over the limit. The rest of an
// oversized body is read and dropped so that the 413 page reaches the caller.
async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= BODY_LIMIT) chunks.push(chunk);
  }
  return size > BODY_LIMIT ? null : Buffer.concat(chunks).toString('utf8');
}

module.exports = { HEADERS, BODY_LIMIT, hostAllowed, originAllowed, isForm, readBody };
