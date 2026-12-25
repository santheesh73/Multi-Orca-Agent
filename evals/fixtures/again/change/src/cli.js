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
if (values.top !== undefined && !/^[1-9]\d*$/.test(values.top)) {
  console.error('--top must be a whole number of 1 or more');
  process.exit(2);
}
const words = countWords(readFileSync(file, 'utf8')).slice(0, values.top && Number(values.top));
if (values.json) {
  console.log(JSON.stringify(words.map(([word, count]) => ({ word, count }))));
} else {
  for (const [word, count] of words) console.log(`${count} ${word}`);
}
