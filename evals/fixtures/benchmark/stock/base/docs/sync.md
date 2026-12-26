# Sync

A phone sends what was changed on it, and gets back what has changed in the list.

    POST /sync
    {"device": "anna", "now": "2027-02-01T10:00:00.000Z", "after": 17, "changes": [
      {"n": 5, "at": "2027-02-01T08:12:30.000Z", "type": "take", "item": "o-3", "amount": 2}
    ]}

    {"cursor": 21, "items": [{"id": "o-3", "name": "Lamp", "place": "A3", "count": 10, "min": 4},
                             {"id": "o-9", "deleted": true}]}

- `device` is the name of the phone. `office` is not a phone.
- `after` is the `cursor` of the last answer, or 0 on a new phone. `items` has every item that is different from
  what it was at that cursor, whoever changed it, as it is now. A new phone gets all items, without the deleted ones.
- `changes` may be empty.

## Changes

| `type` | Also has | Does |
|---|---|---|
| `create` | `name`, `place`, `count`, `min` | A new item. The phone chooses the id in `item`, any text. If the item exists already, nothing happens. If it was deleted, it is there again, as in this change |
| `set` | one or more of `name`, `place`, `min` | Changes these, and nothing else |
| `count` | `count` | Someone has counted: there are this many |
| `take` | `amount` | Takes so many. Below 0 means that some were put back. If there are not enough, 0 are left |
| `delete` | | The item is gone |

A change to an item that does not exist at that time does nothing.

## Every change counts once

A phone numbers its changes 1, 2, 3 and so on in `n`. When an answer gets lost, it sends the same changes again,
perhaps with newer ones. What we already have is skipped.

If a number is missing, something got lost: that is a 409. If one of the changes makes no sense, that is a 400. In
both cases we take none of the changes in this call.

## In which order

What counts is when something was done, not when it reached us. A phone may come out of the cellar after hours,
and the list has to look as if every change had reached us at once: whoever syncs first, the result is the same.

- The clocks of the phones are wrong, ours is right. `now` is the time on the phone while it sends, so we know
  how wrong it is, and correct `at` by that. When a change is sent again, the first time counts.
- The changes of one phone always stay in the order of `n`. If its clock was changed in between and a change seems
  to be earlier than the one before it, it counts as done at the same time as that one.
- Nothing was done later than it reached us.
- At the same time, the order is that of the names of the devices, then `n`.
- What the office does on its page is a change, too, of the device `office`. The items that we have today were
  there before all changes.
