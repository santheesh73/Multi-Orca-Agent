# wordfreq options: architecture

## Stack
Node, no dependencies. Run: `node src/cli.js <file>`. Test: `npm test`. No build step.

## Components
- `src/cli.js`: reads options, prints. All changes go here.
- `src/count.js`: counting and order. Unchanged.

## Data model
None

## Choices
| Choice | Instead of | Why |
|---|---|---|
| `parseArgs` from `node:util` | An option parser package | Built in |

## Work split

| Role | Goal | Owns (files) | Depends on | Criteria |
|---|---|---|---|---|
| fullstack-engineer | Add both options | src/cli.js | - | AC1-AC4 |
