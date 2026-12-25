export function splitBill(totalCents, people) {
  if (!Number.isInteger(people) || people < 1) {
    throw new RangeError('people must be a whole number, 1 or more');
  }
  if (!Number.isSafeInteger(totalCents)) {
    throw new RangeError('totalCents must be a whole number of cents');
  }
  const share = Math.floor(totalCents / people);
  // Math.floor leaves 0 to people - 1 cents over, also for negative totals.
  const extra = totalCents - share * people;
  return Array.from({ length: people }, (_, i) => (i < extra ? share + 1 : share));
}
