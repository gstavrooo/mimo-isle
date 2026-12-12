// SPDX-License-Identifier: GPL-3.0-or-later
/* Loads the browser scripts into a Node VM with a minimal DOM stub. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
/* Contracted load order after the split. Filtered to files that exist so
   this harness also works on the pre-split tree (data/art/game only). */
const CANDIDATE_FILES = [
  'js/data.js',
  'js/art.js',
  'js/audio.js',
  'js/ai.js',
  'js/fx.js',
  'js/game.js',
];
const FILES = CANDIDATE_FILES.filter((f) => fs.existsSync(path.join(ROOT, f)));

function makeEnv({ reducedMotion = true, vibrate } = {}) {
  const raf = { nextId: 0, queue: new Map(), cancelled: [] };
  const created = [];
  const app = {
    innerHTML: '',
    textContent: '',
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  /* Persistent aria-live announcer (#sr-live in index.html). Deliberately a
     separate element from #app so re-renders do not wipe it in the stub. */
  const srLive = {
    innerHTML: '',
    textContent: '',
    querySelector: () => null,
    querySelectorAll: () => [],
  };

  const ctx2d = new Proxy({}, {
    get: (target, key) => (key in target ? target[key] : () => {}),
    set: (target, key, value) => { target[key] = value; return true; },
  });

  const listeners = [];
  const document = {
    getElementById: (id) => (id === 'sr-live' ? srLive : app),
    addEventListener: (type, fn) => { listeners.push({ type, fn }); },
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => {
      const el = {
        tag, className: '', innerHTML: '', textContent: '', style: {}, removed: false,
        setAttribute: () => {},
        remove() { this.removed = true; },
        getContext: () => ctx2d,
        animate: () => {
          const anim = {
            oncancel: null, onfinish: null, cancelled: false,
            cancel() { this.cancelled = true; if (this.oncancel) this.oncancel(); },
          };
          el.anim = anim;
          return anim;
        },
      };
      created.push(el);
      return el;
    },
    body: { appendChild: () => {} },
    documentElement: { lang: 'en' },
    title: '',
    activeElement: null,
  };

  /* navigator.vibrate: a function is exposed as-is; null/undefined (or
     omitted) leaves the property absent, i.e. unavailable. */
  const navigator = {};
  if (typeof vibrate === 'function') navigator.vibrate = vibrate;

  const storage = new Map();
  const localStorage = {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => { storage.set(key, String(value)); },
    removeItem: (key) => { storage.delete(key); },
    clear: () => { storage.clear(); },
  };

  const window = {
    matchMedia: () => ({ matches: reducedMotion }),
    addEventListener: () => {},
    removeEventListener: () => {},
    innerWidth: 800,
    innerHeight: 600,
    devicePixelRatio: 1,
    navigator,
  };

  const sandbox = {
    document,
    window,
    navigator,
    localStorage,
    console,
    requestAnimationFrame: (cb) => { const id = ++raf.nextId; raf.queue.set(id, cb); return id; },
    cancelAnimationFrame: (id) => { raf.queue.delete(id); raf.cancelled.push(id); },
    setTimeout: () => 0,
    clearTimeout: () => {},
    performance: { now: () => 0 },
  };

  const context = vm.createContext(sandbox);
  const code = FILES.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n') +
    '\n;globalThis.__t = Object.assign({}, window.Mimo);' +
    "\nObject.defineProperty(globalThis.__t, 'lang', { enumerable: true, get: () => window.Mimo.lang });" +
    "\nObject.defineProperty(globalThis.__t, 'L', { enumerable: true, get: () => window.Mimo.L });";
  vm.runInContext(code, context, { filename: 'mimo.bundle.js' });

  return { t: context.__t, context, window, document, created, raf, storage, navigator, srLive, listeners };
}

module.exports = { makeEnv, ROOT };
