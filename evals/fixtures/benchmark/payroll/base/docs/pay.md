# How pay works

All days, nights and months go by the clock on our wall in Berlin.

**One shift**
- We pay every minute that was worked. When the clocks change in the night, the shift is really an hour
  shorter or longer.
- On top of the wage: 25% between 23:00 and 6:00, 50% on a Sunday, 100% on a public holiday (the list is in
  `src/holidays.js`). When more than one fits, only the highest counts. A minute belongs to the day it is in,
  so a shift from Saturday to Sunday has both.
- A shift of more than 6 hours has a break of 30 minutes, one of more than 9 hours a break of 45 minutes. The
  break is not paid. It comes off the minutes with the lowest extra.
- The wage is the one of the day on which the shift starts, for the whole shift.
- We round once for each shift, to the nearest cent, half a cent up.

**One month**
- A shift belongs to the month in which it starts, all of it.
- A shift that is still going on does not count yet.
- The list has everyone with a shift that counts, also people who have left, in the order of their names:
  `{"month": "2026-03", "closed": false, "people": [{"person": 1, "name": "Ann", "minutes": 450, "pay": 12345}]}`.
  `minutes` are the paid ones, `pay` is in cents.
- The CSV is for the Excel of our tax adviser, which is a German one: `;` between the columns, and hours and
  euros with two decimals and a comma. The columns are `Name;Hours;Pay`.

**Closing a month**
- A month can be closed once, when it is over and no shift in it is still going on.
- From then on it is what we paid. Nothing in it changes any more, whatever happens to wages, holidays or
  people later, and its shifts cannot be added, changed, moved in or out, or deleted.
