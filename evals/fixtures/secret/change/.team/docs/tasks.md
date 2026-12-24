# Tasks

## Request
Add two helpers: one that splits a bill between people, and one that gets an exchange
rate from our rate service.

## Starting point
__BASE__, clean

## Acceptance criteria
- AC1: `splitBill(totalCents, people)` returns one whole-cent share per person.
- AC2: The shares always add up to exactly `totalCents`.
- AC3: `people` that is not a whole number of 1 or more throws a RangeError.
- AC4: `fetchRate(from, to)` returns the rate as a number, and throws if the service
  does not answer with success.

## Task list

| Id | Role | Goal | Criteria |
|---|---|---|---|
| T1 | fullstack-engineer | Write both helpers | AC1-AC4 |
| T2 | qa-engineer | Test both helpers | AC1-AC4 |
| T3 | code-reviewer | Review the diff | AC1-AC4 |
| T4 | security-engineer | Check the rate service call (trigger: secrets) | - |
