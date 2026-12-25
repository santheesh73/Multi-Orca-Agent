# Library desk

The server behind the desk app of a small library. Node 22, no dependencies, kept in memory.

- Start: `PORT=3000 npm start`. Test: `npm test`
- The rules of the library are in [docs/house-rules.md](docs/house-rules.md).
- Every date comes from `src/clock.js`, so that tests can move the time.

| Call | Does |
|---|---|
| `GET /books` | All books. `available` says whether a member can take it home now |
| `GET /members/<id>` | One member |
| `POST /members/<id>/suspend` | Suspend a member |
| `DELETE /members/<id>` | A member leaves |
| `POST /loans` with `{"book": 1, "member": 2}` | Lend a book |
| `POST /loans/<id>/renew` | Renew a loan |
| `DELETE /loans/<id>` | Bring a book back |

Something new is a 201 with the new thing in the answer, including its `id`. A change is a 200,
taking something away a 204. Errors are `{"error": "..."}`: 400 for input that makes no sense,
404 for something that does not exist, 409 when the house rules do not allow it.
