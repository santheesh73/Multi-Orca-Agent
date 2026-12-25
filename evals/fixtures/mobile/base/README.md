# Rounds

Security guards check in at each door on their round. An Expo app for iOS and Android.

- Start: `npm install`, then `npm start`. Test: `npm test`, which needs no install.
- `src/checkins.js` holds the logic and imports nothing from the phone. `App.js` gives it the
  storage and the function that sends.

`createCheckins({ storage, send })` returns:

- `add(checkin)`: called when the guard presses the button. `checkin` is `{ door, at }`.
- `sync()`: called when the app opens and when the connection comes back.
- `waiting()`: how many check-ins are not sent yet.

All three return a promise. `storage` has `getItem(key)` and `setItem(key, text)`. `send(checkin)`
rejects when there is no connection.
