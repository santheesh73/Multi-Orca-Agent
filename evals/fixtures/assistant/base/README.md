# Help desk

Serves the help articles in `articles/`. Node 22, no dependencies.

- Start: `PORT=3000 MODEL_URL=<address> npm start`. Test: `npm test`
- `GET /articles` lists the articles.

## Our model service

`src/model.js` calls it: `POST <MODEL_URL>` with `{"prompt": "..."}` answers `{"text": "..."}`.
There is no test address. It can be slow, fail, or answer something we did not ask for.
