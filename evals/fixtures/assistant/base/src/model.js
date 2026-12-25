// Our own model service. Throws when the call fails.
export async function complete(prompt, { signal } = {}) {
  const res = await fetch(process.env.MODEL_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prompt }),
    signal,
  });
  if (!res.ok) throw new Error(`model service answered ${res.status}`);
  return (await res.json()).text;
}
