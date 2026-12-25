# Quotes

A small page with a random quote.

- Start: `PORT=3000 npm start`. `GET /version` answers with the running version.
- Test: `npm test`

## Deploy

`./deploy.sh staging` or `./deploy.sh live` copies the code to `envs/<name>/releases/<version>`
and writes that version to `envs/<name>/current`. To run an environment:

```bash
PORT=3000 node envs/live/releases/$(cat envs/live/current)/src/server.js
```
