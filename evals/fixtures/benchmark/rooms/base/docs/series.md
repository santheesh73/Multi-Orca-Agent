# Series

A series is a booking that repeats.

    POST /series
    {"room": 1, "title": "Choir", "start": "2026-03-02T19:00", "minutes": 90,
     "repeat": {"every": 2, "unit": "week"}, "until": "2026-12-31"}

The answer is the series with its `id`. `until` is the last day on which it may start. Without `until`, or
with `null`, it never ends.

## How it repeats

`every` is 1 to 12. `start` is always the first date.

| `repeat` | Means |
|---|---|
| `{"every": 2, "unit": "week"}` | Every second week, on the same weekday |
| `{"every": 1, "unit": "month", "by": "day"}` | Every month on the same day, for example on the 31st |
| `{"every": 1, "unit": "month", "by": "weekday"}` | Every month on the same weekday of the month, for example the second Tuesday |
| `{"every": 1, "unit": "month", "by": "last"}` | Every month on the last such weekday. The first date has to be one |

A month that has no such day, no 31st or no fifth Tuesday, is left out. It still counts for `every`.

## In the book

The dates of a series are bookings like all others. In lists they also have `series`, the id of the series, and
`date`, the day on which the series planned them, and no `id`.

Two bookings never overlap in a room. That goes for every date of a series, however far ahead. If a date
collides, the whole series is refused with a 409. Next to `error`, the answer has `start`: when the first date
that collides would start.

## One date

`PUT /series/<id>/dates/<date>` changes `start`, `minutes` or `title` of one date, `DELETE` cancels it. The date in
the address is always the one that the series planned, also when that date was moved to another day. A date that
is not in the series, or is cancelled, is a 404.

The answer to `PUT` is the booking, as in lists.

## A date and all later ones

`PUT /series/<id>/from/<date>` changes `time` (such as `"20:00"`), `minutes`, `title` or `room` from that date on. The old
series ends the day before. The rest becomes a new series with its own id, which is the answer. It has the same
days as before.

- A date that was cancelled stays cancelled.
- What was changed for one date stays as it was changed. Everything else about that date follows the new series.

`DELETE /series/<id>/from/<date>` ends the series the day before. All dates from then on are gone, also the ones
that were moved.

A series without any date left is gone, too.
