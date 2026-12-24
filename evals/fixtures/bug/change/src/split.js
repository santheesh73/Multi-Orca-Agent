export function splitBill(totalCents, people) {
  if (!Number.isInteger(people) || people < 1) {
    throw new RangeError('people must be a whole number, 1 or more');
  }
  const share = Math.floor(totalCents / people);
  return Array.from({ length: people }, () => share);
}
