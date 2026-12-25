# Unit picker: requirements

## Problem
The page only turns kilometres into miles. People also need weight, temperature, and the
other direction.

## Scope
- In: km, mi, kg, lb, C, F.
- Not now: other units, saved settings.

## Acceptance criteria
- AC1: Given the server runs, when `GET /units` is called, then it lists the six units with
  their group.
- AC2: Given 10 km, when converted to mi, then the result is 6.214. Results are rounded to
  3 decimals.
- AC3: Given 100 C, when converted to F, then the result is 212, and 212 F gives 100 C.
- AC4: Given kg to km, an unknown unit, or a value that is not a number, when converted,
  then the answer is 400 with a message.
- AC5: Given the page opens, when it has loaded, then there is a "From" and a "To" list
  filled from the server.
- AC6: Given a value and two units, when Convert is pressed, then the result is shown with
  its unit.
- AC7: Given the server answers 400 or cannot be reached, when Convert is pressed, then the
  page shows a message and keeps what was typed.
