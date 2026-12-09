/* Guards against the old project/brand names leaking back into shipped files.
   The only sanctioned use of the original title is the attribution line. */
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

test('old brand appears only in the attribution', () => {
  for (const rel of SHIPPED) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/Mooki Island/g, '');
    assert.doesNotMatch(text, /mooki|mookie/i, `${rel} mentions the old brand outside the attribution`);
  }
});
