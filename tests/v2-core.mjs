import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PRESETS } from '../lib/presets.mjs';
import { serialize } from '../lib/theme-core.mjs';
import { catalog, compile, detachShared, migrateTheme, references, variableGroups } from '../lib/v2/compiler.mjs';
import { createProjects } from '../lib/v2/projects.mjs';

const legacy = { id: 'blue', label: '蓝', base: 'light', tokens: { accent: '#3366ff' },
  sidebarImage: { on: true, image: 'slot-1' }, regions: { composer: { fill: '#ffffff', image: { on: true, image: 'slot-2' } } } };
const opts = { rootSelector: '.preview', resolveImage: image => `assets/${image.image}.png` };
const rule = (id, color, states = []) => ({ id, states, styles: { color } });
function setup(t) {
  const dir = fs.mkdtempSync(join(process.env.PI_SCRATCH_DIR || tmpdir(), 'theme-core-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { dir, store: createProjects(dir) };
}

test('v1 preset and local image migration is additive, idempotent and byte-compatible', t => {
  const { store, dir } = setup(t);
  const originals = structuredClone([legacy, ...PRESETS]);
  for (const theme of [legacy, ...PRESETS]) {
    const v2 = store.seed(theme).saved;
    assert.deepEqual(v2, migrateTheme(theme));
    assert.deepEqual(migrateTheme(v2), v2);
    assert.equal(compile(v2, opts).css, serialize(theme.base, theme, opts));
    assert.deepEqual(createProjects(dir).read(theme.id).draft, v2);
  }
  assert.deepEqual([legacy, ...PRESETS], originals);
  assert.match(compile(legacy, opts).css, /assets\/slot-1\.png/);
  assert.match(compile(legacy, opts).css, /assets\/slot-2\.png/);
  assert.throws(() => migrateTheme({ schemaVersion: 3 }));
});

test('shared styles inherit, override, reset and detach without changing the original', () => {
  const theme = { ...legacy, variables: { '--ink-main': '#124', '--ink-muted': 'var(--ink-main)' },
    shared: { tag: { color: 'var(--ink-main)', 'border-radius': '5px' } },
    components: [{ ...rule('sidebar.session', 'pink', ['hover', 'selected']), shared: 'tag', important: ['color'] }],
    files: { 'x.css': 'a {color:var( --ink-main, red);outline:var(--ink-main-2)}' } };
  assert.deepEqual(variableGroups(theme).find(g => g.label === 'ink').keys, ['--ink-main', '--ink-muted']);
  assert.deepEqual(references(theme, '--ink-main').map(r => r.path[0]), ['variables', 'shared', 'files']);
  const { css } = compile(theme, opts);
  assert.match(css, /\.preview \.thread-item:is\(\.active, \.selected, .*\):hover \{/);
  assert.match(css, /color: pink !important;\n  border-radius: 5px;/);
  const detached = detachShared(theme, 0);
  delete detached.shared.tag;
  assert.equal(compile(detached, opts).css, css);
  assert.equal(theme.components[0].shared, 'tag');
  delete theme.components[0].styles.color;
  assert.match(compile(theme).css, /color: var\(--ink-main\) !important/);
});

test('tool lifecycle is on the real row, hover on its child; catalog targets compile', () => {
  const states = ['running', 'error', 'denied', 'success'];
  const components = states.map(state => rule('chat.tool.header', 'red', ['hover', state, 'expanded']));
  components.push({ ...rule('chat.tool.content', 'green', ['collapsed']), kind: 'bash' });
  const { css, diagnostics } = compile({ ...legacy, components }, opts);
  assert.deepEqual(diagnostics, []);
  for (const state of states) assert.ok(css.includes(`.preview .tool-row.open.status-${state} .tool-row-header:hover`));
  assert.match(css, /data-theme-kind="bash".*:not\(\.open\) \.tool-row-body/);
  assert.equal(new Set(catalog.map(x => x.id)).size, catalog.length);
  for (const { id, selector } of catalog) assert.ok(compile({ ...legacy, components: [rule(id, 'red')] }).css.includes(selector));
});

test('uncertain targets never broaden scope; collisions reference the previous rule', () => {
  const components = [rule('chat.tool', 'red', ['success', 'expanded']), rule('chat.tool', 'green', ['expanded', 'success']),
    rule('chat.tool', 'bad', ['error', 'success']), rule('missing', 'bad'), rule('composer', 'bad', ['weird']),
    { id: 'composer', styles: { backgroundColor: 'bad' }, shared: 'lost' }];
  const { diagnostics, css } = compile({ ...legacy, components });
  assert.deepEqual(diagnostics.map(d => d.code), ['conflict', 'incompatible-states', 'unknown-component', 'unknown-state', 'missing-shared', 'invalid-declaration']);
  assert.equal(diagnostics[0].previous.index, 0);
  assert.doesNotMatch(css, /bad/);
});

test('native files round trip unchanged, with offsets through CRLF, unicode and at-rules', t => {
  const { store, dir } = setup(t);
  const files = { 'animation.css': '@keyframes pulse { 50% { opacity: .2 } }\r\n',
    'imported.css': '\uFEFF/* 🎨 */\r\n@layer base { a { --future: "{}" } }\r\n', 'last.css': '@unknown x { y: z }  ' };
  store.seed({ ...legacy, files, variables: { '--delay': '1s' }, components: [
    { id: 'composer', styles: { animation: 'pulse var(--delay) infinite' } },
  ] });
  const draft = createProjects(dir).read('blue').draft;
  assert.deepEqual(draft.files, files);
  const { css, sources } = compile(draft);
  assert.ok(css.startsWith(files['imported.css']) && css.endsWith(files['last.css']));
  assert.deepEqual(sources.map(s => s.type), ['file', 'core', 'variables', 'component', 'file', 'file']);
  for (const s of sources) {
    assert.equal(s.startLine, css.slice(0, s.start).split('\n').length);
    assert.equal(s.endLine, css.slice(0, s.end).split('\n').length);
    if (s.file) assert.equal(css.slice(s.start, s.end), files[s.file]);
  }
  assert.match(css, /animation: pulse var\(--delay\) infinite;/);
});

test('bundled preset refresh keeps the accepted revision, copies and manually created projects intact', t => {
  const { store, dir } = setup(t);
  const first = { ...legacy, builtin: true };
  store.seed(first);
  store.markApplied(first.id);
  const copy = store.fork(first.id, 'blue-copy');
  const updated = { ...first, files: { 'menu.css': '.composer-model-menu { border-radius: 0; }' } };
  const next = createProjects(dir).syncBuiltin(updated);
  assert.deepEqual(next.saved, migrateTheme(updated));
  assert.deepEqual(next.applied, migrateTheme(first));
  assert.equal(next.revision, 2);
  assert.equal(next.canUndo, false);
  assert.deepEqual(store.syncBuiltin(updated), next);
  assert.deepEqual(store.syncBuiltin({ ...updated, id: copy.id }), copy);
  assert.deepEqual(store.read(copy.id), copy);
  const local = store.seed({ ...legacy, id: 'local' });
  assert.deepEqual(store.syncBuiltin({ ...updated, id: local.id }), local);
  const draft = store.patch(first.id, next.revision, { label: 'local edit' });
  assert.deepEqual(store.syncBuiltin(first), draft);
  const saved = store.save(first.id);
  assert.deepEqual(store.syncBuiltin(first), saved);
  assert.throws(() => store.syncBuiltin(legacy), /预设/);
});

test('draft, save, apply and seed are independent across clients', t => {
  const { store, dir } = setup(t);
  const initial = store.seed(legacy);
  initial.draft.tokens.accent = 'mutated';
  assert.notEqual(initial.saved.tokens.accent, 'mutated');
  store.markApplied('blue');
  const edit = store.patch('blue', initial.revision, { label: 'b' }, 'ai');
  assert.ok(edit.dirty);
  assert.equal(edit.saved.label, legacy.label);
  assert.equal(store.save('blue').dirty, false);
  store.patch('blue', edit.revision, { label: 'c' });
  const { draft, saved, applied } = createProjects(dir).seed(legacy);
  assert.deepEqual([draft.label, saved.label, applied.label], ['c', 'b', legacy.label]);
  assert.equal(store.markApplied('blue').applied.label, 'b');
  assert.equal(store.history('blue')[1].actor, 'ai');
});

test('three-way merge of nested edits, reset, stale conflicts and atomic rejection', t => {
  const { store, dir } = setup(t);
  const second = createProjects(dir);
  const { revision } = store.seed(legacy);
  store.patch('blue', revision, { regions: { composer: { radius: '8px' } }, files: { 'x.css': 'a' } });
  const merged = second.patch('blue', revision, { regions: { composer: { fill: null } }, files: { 'y.css': 'b' } });
  assert.deepEqual(merged.draft.regions.composer, { image: legacy.regions.composer.image, radius: '8px' });
  assert.deepEqual(merged.draft.files, { 'x.css': 'a', 'y.css': 'b' });
  assert.throws(() => store.patch('blue', revision, { label: 'lost', files: { 'x.css': 'conflict' } }),
    { code: 'CONFLICT', paths: [['files', 'x.css']] });
  assert.throws(() => store.patch('blue', revision, { regions: { composer: null } }), { code: 'CONFLICT' });
  assert.throws(() => store.patch('blue', 999, { label: 'lost' }), { code: 'CONFLICT' });
  assert.deepEqual(store.read('blue'), merged);
});

test('parallel component edits reconcile by selector identity, not array position', t => {
  const { store } = setup(t);
  const a = rule('composer', 'red'), b = rule('chat.tool', 'white');
  store.seed({ ...legacy, components: [a, b] });
  const aa = rule('composer', 'pink'), bb = rule('chat.tool', 'black');
  store.patch('blue', 1, { components: [aa, b] });
  assert.deepEqual(store.patch('blue', 1, { components: [a, bb] }).draft.components, [aa, bb]);
  assert.throws(() => store.patch('blue', 1, { components: [b] }), { code: 'CONFLICT' });
  assert.throws(() => store.patch('blue', 1, { components: [{ ...a, important: ['color'] }, b] }), { code: 'CONFLICT' });
  const cleared = store.patch('blue', 3, { components: [] });
  store.patch('blue', cleared.revision, { components: [a] });
  assert.deepEqual(store.patch('blue', cleared.revision, { components: [b] }).draft.components, [a, b]);
});

test('grouped undo, redo, diff, selective and complete restore, branch isolation', t => {
  const { store, dir } = setup(t);
  const actor = { name: 'ui', group: 'slider' };
  const initial = store.seed(legacy);
  store.patch('blue', 1, { variables: { '--x': '1' } }, actor);
  const edited = store.patch('blue', 2, { variables: { '--x': '2' }, files: { 'a.css': 'abc' } }, actor);
  assert.deepEqual(store.undo('blue').draft, initial.draft);
  assert.deepEqual(createProjects(dir).redo('blue').draft, edited.draft);
  assert.deepEqual(store.diff('blue', 2, 3).map(d => d.path), [['variables', '--x'], ['files', 'a.css']]);
  const partial = store.restore('blue', 1, [['files', 'a.css']]);
  assert.deepEqual(partial.draft.files, {});
  assert.equal(partial.draft.variables['--x'], '2');
  assert.equal(store.fork('blue', 'Blue').draft.variables['--x'], '2');
  assert.notEqual(store.read('Blue').draft.label, store.read('blue').draft.label);
  assert.throws(() => store.fork('blue', 'Blue'), { code: 'CONFLICT' });
  assert.deepEqual(store.restore('blue', 1).draft, initial.draft);
  assert.equal(store.read('Blue').draft.variables['--x'], '2');
  assert.equal(store.list().length, 2);
  const undone = store.undo('blue');
  assert.equal(store.patch('blue', undone.revision, { label: 'new' }).canRedo, false);
});

test('failed atomic rename leaves prior project intact and no temporary file', t => {
  const { store, dir } = setup(t);
  const initial = store.seed(legacy);
  const original = fs.renameSync;
  try {
    fs.renameSync = () => { throw new Error('simulated I/O failure'); };
    syncBuiltinESMExports();
    assert.throws(() => store.patch('blue', 1, { label: 'failed' }), /simulated I\/O failure/);
  } finally {
    fs.renameSync = original;
    syncBuiltinESMExports();
  }
  assert.deepEqual(store.read('blue'), initial);
  assert.equal(fs.readdirSync(join(dir, 'projects-v2')).length, 1);
  assert.throws(() => store.seed({ ...legacy, id: '../bad' }));
  assert.throws(() => store.patch('blue', 1, { id: 'other' }));
  assert.throws(() => store.patch('blue', 1, { files: { 'x.css': 23 } }));
  assert.deepEqual(store.read('blue'), initial);
});
