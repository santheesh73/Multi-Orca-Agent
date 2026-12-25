# Unit picker: architecture

## Stack
Node 22, no dependencies, no build step. Start: `PORT=3000 npm start`. Test: `npm test`.

## Components
- `src/convert.js`: units and arithmetic. `src/server.js`: HTTP, serves `public/`.
- `public/`: the page. It gets the units from `GET /units`.

## Data model
None.

## Work split

| Role | Goal | Owns (files) | Depends on | Criteria |
|---|---|---|---|---|
| backend-engineer | Endpoints | `src/**` | contract | AC1-AC4 |
| frontend-engineer | Page | `public/**` | contract | AC5-AC7 |
| qa-engineer | Tests | `test/**` | both | all |
