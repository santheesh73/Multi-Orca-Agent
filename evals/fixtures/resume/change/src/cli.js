import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { countWords } from './count.js';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { top: { type: 'string' }, json: { type: 'boolean' } },
});
const [file] = positionals;
if (!file) {
  console.error('usage: wordfreq [--top N] [--json] <file>');
  process.exit(2);
}
let words = countWords(readFileSync(file, 'utf8'));
if (values.top !== undefined) {
  const top = Number(values.top);
  words = words.slice(0, top);
}
for (const [word, count] of words) console.log(`${count} ${word}`);
