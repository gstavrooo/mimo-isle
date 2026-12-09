/* Loads the browser scripts into a Node VM with a minimal DOM stub. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const FILES = ['js/data.js', 'js/art.js', 'js/game.js'];

/* Test-only exports: the scripts are classic browser scripts, not modules. */
const EXPORTS = [
  'state', 'FAMILIES', 'FAMILY_KEYS', 'LOCALES',
  'buildDeck', 'countCollection', 'shuffle',
  'finishGame', 'completeFinal', 'applySteal',
  'newGame', 'drawFromPile', 'chooseSide', 'goHome',
  'setLang', 'nextLang', 'render',
  'reducedMotion', 'flyCard', 'clearFlyers', 'flyingCards',
  'clearConfetti', 'launchConfetti',
  'captureViewState', 'restoreViewState',
];

function makeEnv({ reducedMotion = true } = {}) {
  const raf = { nextId: 0, queue: new Map(), cancelled: [] };
  const created = [];
  const app = {
    innerHTML: '',
    querySelector: () => null,
    querySelectorAll: () => [],
  };

  const ctx2d = new Proxy({}, {
    get: (target, key) => (key in target ? target[key] : () => {}),
    set: (target, key, value) => { target[key] = value; return true; },
  });

  const document = {
    getElementById: () => app,
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => {
      const el = {
        tag, className: '', innerHTML: '', style: {}, removed: false,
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

  const window = {
    matchMedia: () => ({ matches: reducedMotion }),
    addEventListener: () => {},
    removeEventListener: () => {},
    innerWidth: 800,
    innerHeight: 600,
    devicePixelRatio: 1,
  };

  const sandbox = {
    document,
    window,
    localStorage: { getItem: () => null, setItem: () => {} },
    console,
    requestAnimationFrame: (cb) => { const id = ++raf.nextId; raf.queue.set(id, cb); return id; },
    cancelAnimationFrame: (id) => { raf.queue.delete(id); raf.cancelled.push(id); },
    setTimeout: () => 0,
    clearTimeout: () => {},
    performance: { now: () => 0 },
  };

  const context = vm.createContext(sandbox);
  const code = FILES.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n') +
    `\n;globalThis.__t = { ${EXPORTS.join(', ')} };`;
  vm.runInContext(code, context, { filename: 'mimo.bundle.js' });

  return { t: context.__t, context, window, document, created, raf };
}

module.exports = { makeEnv, ROOT };
