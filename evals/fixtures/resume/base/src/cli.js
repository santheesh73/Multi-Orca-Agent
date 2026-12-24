import { readFileSync } from 'node:fs';
import { countWords } from './count.js';

const [file] = process.argv.slice(2);
if (!file) {
  console.error('usage: wordfreq <file>');
  process.exit(2);
}
for (const [word, count] of countWords(readFileSync(file, 'utf8'))) console.log(`${count} ${word}`);
