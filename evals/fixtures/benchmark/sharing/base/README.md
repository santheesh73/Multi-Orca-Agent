# Notes

A notes API, kept in memory. Node 22, no dependencies.

- Start: `PORT=3000 npm start`. Test: `npm test`
- Log in with `Authorization: Bearer <token>`. The test users are in `src/server.js`.
- `GET /notes`, `POST /notes`, `GET /notes/<id>`, `PUT /notes/<id>`, `DELETE /notes/<id>`
- A note you may not see is a 404, so that nobody can find out which notes exist.
