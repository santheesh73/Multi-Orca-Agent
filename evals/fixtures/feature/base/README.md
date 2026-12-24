# Notes server

Keeps short notes in memory. Used by our own notes screen.

- Start: `PORT=3000 npm start`
- Test: `npm test`

| Call | Does |
|---|---|
| `GET /notes` | List all notes |
| `POST /notes` with `{"text": "..."}` | Add a note |
