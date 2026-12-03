const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const assets = path.join(__dirname, '..', 'app_src', 'assets');
const html = fs.readFileSync(path.join(assets, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(assets, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(assets, 'styles.css'), 'utf8');
const serviceWorker = fs.readFileSync(path.join(assets, 'sw.js'), 'utf8');

function loadApp({ initialState = null, failWrites = false } = {}) {
  const storage = new Map();
  if (initialState !== null) storage.set('ESTOQUE_MAIS_STATE_V5', initialState);
  const elements = new Map();
  for (const id of ['t', 'modal-container']) {
    elements.set(id, { id, style: {}, textContent: '', innerHTML: '', className: '', focus() {}, setSelectionRange() {} });
  }
  const app = { id: 'app', className: '', _html: '' };
  Object.defineProperty(app, 'innerHTML', {
    get() { return this._html; },
    set(value) {
      this._html = value;
      if (String(value).includes('produto-search-input')) {
        const input = { id: 'produto-search-input', selectionStart: 0, selectionEnd: 0, focusCalled: false, focus() { this.focusCalled = true; }, setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; } };
        elements.set(input.id, input);
      } else elements.delete('produto-search-input');
    },
  });
  elements.set('app', app);
  const context = {
    console: { warn() {}, error() {}, log() {} },
    localStorage: {
      getItem(key) { return storage.get(key) ?? null; },
      setItem(key, value) {
        if (failWrites) throw new Error('quota exceeded');
        storage.set(key, value);
      },
      removeItem(key) { storage.delete(key); },
    },
    document: {
      getElementById(id) { return elements.get(id) ?? null; },
      querySelector() { return null; },
      activeElement: null,
    },
    window: {
      location: { protocol: 'file:' },
      addEventListener() {},
    },
    navigator: {},
    setTimeout() { return 1; },
    clearTimeout() {},
    confirm() { return false; },
    alert() {},
    prompt() { return null; },
  };
  vm.createContext(context);
  vm.runInContext(js, context, { filename: 'app.js' });
  return { context, elements, storage };
}

test('HTML loads external styles and classic script assets', () => {
  assert.match(html, /href="styles\.css"/);
  assert.match(html, /src="app\.js"/);
  assert.doesNotMatch(html, /<style\b|<script\s*>/i);
  assert.ok(css.includes(':root'));
  assert.doesNotMatch(css, /<\/style>/i);
  assert.doesNotThrow(() => new vm.Script(js));
});

test('service worker precaches extracted assets and uses a new cache version', () => {
  assert.match(serviceWorker, /estoquemais-cache-v3/);
  assert.match(serviceWorker, /'\.\/styles\.css'/);
  assert.match(serviceWorker, /'\.\/app\.js'/);
});

test('malformed persisted JSON falls back to usable default state', () => {
  const { context } = loadApp({ initialState: '{broken' });
  assert.ok(Array.isArray(context.S.produtos));
  assert.ok(context.S.produtos.length > 0);
  assert.equal(context.S.perfil, null);
});

test('audit history is capped at 500 records', () => {
  const { context, storage } = loadApp();
  for (let index = 0; index < 510; index += 1) context.auditLog(`event-${index}`);
  assert.equal(context.S.audit.length, 500);
  assert.equal(JSON.parse(storage.get('ESTOQUE_MAIS_STATE_V5')).audit.length, 500);
});

test('storage quota errors are visible and reported to the caller', () => {
  const { context, elements } = loadApp({ failWrites: true });
  assert.equal(context.saveState(), false);
  assert.match(elements.get('t').textContent, /Sem espa\u00e7o para salvar/);
});

test('user text escaping covers HTML and attribute delimiters', () => {
  const { context } = loadApp();
  assert.equal(context.escapeHtml(`<img src=x onerror='x'>&`), '&lt;img src=x onerror=&#39;x&#39;&gt;&amp;');
});

test('product search redraw keeps keyboard focus and selection', () => {
  const { context, elements } = loadApp();
  context.S.perfil = 'admin';
  context.S.tab = 'produtos';
  context.S.searchQuery = 'Parafuso';
  context.draw();
  const currentInput = elements.get('produto-search-input');
  currentInput.selectionStart = 3;
  currentInput.selectionEnd = 6;
  context.document.activeElement = currentInput;

  context.draw();

  const replacementInput = elements.get('produto-search-input');
  assert.equal(replacementInput.focusCalled, true);
  assert.equal(replacementInput.selectionStart, 3);
  assert.equal(replacementInput.selectionEnd, 6);
});
