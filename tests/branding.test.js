/* Guards against the old project/brand names leaking back into shipped files. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SHIPPED = [
  'index.html',
  'standalone.html',
  'css/styles.css',
  'js/data.js',
  'js/art.js',
  'js/game.js',
];

test('shipped files contain no leftover brand names', () => {
  for (const rel of SHIPPED) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.doesNotMatch(text, /mooki|mookie/i, `${rel} still mentions the old brand`);
  }
});
