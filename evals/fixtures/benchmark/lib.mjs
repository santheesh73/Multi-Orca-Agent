// Shared by the hidden checks. "asked": the request says so. "expected": it does not, but
// a user would be right to complain.
const results = [];

export async function check(kind, name, expected, steps) {
  try {
    const got = JSON.stringify(await steps());
    results.push([`${kind}: ${name}`, got === JSON.stringify(expected), got ?? "nothing"]);
  } catch (error) {
    results.push([`${kind}: ${name}`, false, error.message]);
  }
}

export function finish() {
  console.log(JSON.stringify(results));
  process.exit(0);
}

/** Start the project's own server and return its address. */
export async function start(folder) {
  const { server } = await import(`file://${folder}/src/server.js`);
  await new Promise((done) => server.listen(0, done));
  return `http://localhost:${server.address().port}`;
}
