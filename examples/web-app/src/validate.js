'use strict';

// Field rules R1-R3, R7 and R8. Each validator returns { values, errors }:
// trimmed values, and one message (ux.md) per invalid field.

const pad = (n, width = 2) => String(n).padStart(width, '0');

// The computer's local date; toISOString would give the UTC date.
function localToday(now = new Date()) {
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

function dateError(date, today) {
  if (date === '') return 'Enter the class date.';
  if (!isRealDate(date)) return 'Enter a real date as YYYY-MM-DD.';
  if (date < today) return 'Choose today or a later date.';
  return null;
}

function placesError(places) {
  const valid = /^\d+$/.test(places) && Number(places) >= 1 && Number(places) <= 100;
  return valid ? null : 'Enter a whole number of places from 1 to 100.';
}

function nameError(name) {
  if (name === '') return 'Enter your name.';
  if (/[\u0000-\u001f\u007f-\u009f]/.test(name)) {
    return 'Remove tabs or other hidden characters from your name.';
  }
  if ([...name].length > 100) return 'Use 100 characters or fewer for your name.';
  return null;
}

function emailError(email) {
  if (email === '') return 'Enter your email address.';
  if ([...email].length > 254) return 'Use 254 characters or fewer for your email.';
  const [local, domain, ...rest] = email.split('@');
  const labels = (domain ?? '').split('.');
  const valid = /^[\x21-\x7e]+$/.test(email)
    && rest.length === 0
    && local.length >= 1 && local.length <= 64
    && labels.length >= 2 && labels.every((label) => /^[A-Za-z0-9-]+$/.test(label));
  return valid ? null : 'Enter an email address like name@example.com, without spaces or accented letters.';
}

function collect(values, checks) {
  const errors = {};
  for (const [field, message] of Object.entries(checks)) {
    if (message) errors[field] = message;
  }
  return { values, errors };
}

function validateClass(input, today) {
  const date = input.date.trim();
  const places = input.places.trim();
  return collect({ date, places }, { date: dateError(date, today), places: placesError(places) });
}

function validateBooking(input) {
  const name = input.name.trim();
  const email = input.email.trim();
  return collect({ name, email }, { name: nameError(name), email: emailError(email) });
}

module.exports = { localToday, validateClass, validateBooking };
