const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build } = require('../tools/build-standalone');
const { ROOT } = require('./helpers');

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimo-build-'));
  fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(dir, 'index.html'));
  fs.mkdirSync(path.join(dir, 'css'));
  fs.mkdirSync(path.join(dir, 'js'));
  fs.mkdirSync(path.join(dir, 'assets'));
  fs.copyFileSync(path.join(ROOT, 'css/styles.css'), path.join(dir, 'css/styles.css'));
  fs.copyFileSync(path.join(ROOT, 'assets/favicon.svg'), path.join(dir, 'assets/favicon.svg'));
  for (const f of ['data.js', 'art.js', 'game.js']) {
    fs.copyFileSync(path.join(ROOT, 'js', f), path.join(dir, 'js', f));
  }
  return dir;
}

test('build inlines the CSS and scripts into one file', () => {
  const dir = fixture();
  try {
    const html = build(dir);
    assert.ok(html.includes('<style>'));
    assert.ok(!html.includes('href="css/styles.css"'));
    assert.ok(!/src="js\//.test(html));
    assert.ok(html.includes('function buildDeck'));
    assert.equal(fs.readFileSync(path.join(dir, 'standalone.html'), 'utf8'), html);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('standalone.html is up to date and fully self-contained', () => {
  const expected = build(ROOT, { write: false });
  const actual = fs.readFileSync(path.join(ROOT, 'standalone.html'), 'utf8');
  assert.equal(actual, expected, 'run `node tools/build-standalone.js` after changing sources');
  assert.ok(!actual.includes('href="assets/'), 'favicon must be inlined');
  assert.ok(!actual.includes("location.replace('standalone.html')"), 'no file redirect in the fallback');
});

test('build does not expand $-patterns in the inlined sources', () => {
  const dir = fixture();
  try {
    const marker = "/* $& $' $` */";
    fs.appendFileSync(path.join(dir, 'css/styles.css'), '\n' + marker + '\n');
    const html = build(dir);
    assert.ok(html.includes(marker), 'replacement patterns must be inserted literally');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('build fails loudly when index.html changes shape', () => {
  const dir = fixture();
  try {
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><html><body></body></html>');
    assert.throws(() => build(dir), /no <link/);

    fs.writeFileSync(
      path.join(dir, 'index.html'),
      '<html><head><link rel="stylesheet" href="css/styles.css"></head><body></body></html>'
    );
    assert.throws(() => build(dir), /script tags/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
