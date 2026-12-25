import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function wordfreq(text, ...options) {
  const folder = mkdtempSync(join(tmpdir(), 'wordfreq-'));
  try {
    writeFileSync(join(folder, 'in.txt'), text);
    return spawnSync('node', ['src/cli.js', ...options, join(folder, 'in.txt')], { encoding: 'utf8' });
  } finally {
    rmSync(folder, { recursive: true });
  }
}

test('--top prints the most frequent words only (AC1)', () => {
  assert.equal(wordfreq('c b b a a a', '--top', '2').stdout, '3 a\n2 b\n');
});

test('--json prints one array, also with --top (AC2, AC3)', () => {
  assert.deepEqual(JSON.parse(wordfreq('b a a', '--json').stdout), [{ word: 'a', count: 2 }, { word: 'b', count: 1 }]);
  assert.deepEqual(JSON.parse(wordfreq('b a a', '--json', '--top', '1').stdout), [{ word: 'a', count: 2 }]);
  assert.equal(wordfreq('', '--json').stdout, '[]\n');
});

test('a bad --top is refused (AC4)', () => {
  for (const top of ['0', 'x', '1.5', '']) {
    const run = wordfreq('a', '--top', top);
    assert.deepEqual([run.status, run.stdout], [2, ''], top);
    assert.match(run.stderr, /--top/);
  }
});
