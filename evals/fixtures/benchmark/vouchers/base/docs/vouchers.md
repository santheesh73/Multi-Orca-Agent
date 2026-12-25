# Gift vouchers

**Selling**
- A voucher is worth 5 to 200 euros, in whole euros. It is paid with cash or card.
- The code is 8 letters and digits, and nobody can guess the next one from the last.
- Looking one up shows `code`, `value`, `left` (what can still be spent) and `lastDay`.
- It can be used for 3 years. The last day is the same date 3 years later.

**Paying with one**
- People type codes in small letters and with spaces or dashes. That is fine.
- It can be used in parts. What is left stays on it.
- The discount for regulars comes off first. The voucher pays as much as it can, and `pay` says how
  the rest is paid. When the voucher covers everything, the till sends no `pay`.
- The order shows what the voucher paid as `voucherPaid`. The receipt has a line for it, and says how
  much is left.
- A voucher that is empty or too old is not allowed.

**Giving money back**
- What was paid with cash or card goes back first, the rest goes back on the voucher. We never pay
  out a voucher in cash.
- When the voucher is too old by then, or has fewer than 30 days left, it gets 30 more days from the
  day of the refund.

**The books**
- Selling a voucher is not revenue, because nobody has eaten anything yet. The day report shows it by
  itself as `vouchersSold`. It becomes revenue on the day it is used, and `byMethod` then has it under
  `voucher`.
- Cash is cash: what somebody pays for a voucher is in the drawer.
