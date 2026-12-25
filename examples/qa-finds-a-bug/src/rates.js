import config from '../config/default.json' with { type: 'json' };

export async function fetchRate(from, to, fetchFn = fetch) {
  const url = `${config.ratesUrl}/latest?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  const response = await fetchFn(url, { headers: { authorization: `Bearer ${process.env.RATES_KEY}` } });
  if (!response.ok) throw new Error(`rate service answered ${response.status}`);
  const { rate } = await response.json();
  if (!Number.isFinite(rate)) throw new Error('rate service answered without a numeric rate');
  return rate;
}
