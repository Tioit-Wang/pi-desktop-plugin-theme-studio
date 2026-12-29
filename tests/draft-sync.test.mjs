import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import ts from 'typescript';
import { createStudio } from '../lib/v2/studio.mjs';

// Load the actual renderer store, keeping the bridge as the only IPC seam.
const src = new URL('../src/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url)));
registerHooks({
  resolve(name, context, next) {
    if (name.startsWith('@/') || (name.startsWith('.') && context.parentURL?.startsWith(src.href))) {
      const url = name.startsWith('@/') ? new URL(name.slice(2), src) : new URL(name, context.parentURL);
      for (const ext of ['.ts', '.tsx']) {
        const file = new URL(url.href + ext);
        if (existsSync(file)) return { url: file.href, shortCircuit: true };
      }
    }
    return next(name, context);
  },
  load(url, context, next) {
    if (!url.startsWith(src.href) || !/\.tsx?$/.test(new URL(url).pathname)) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    });
    return { format: 'module', source: outputText, shortCircuit: true };
  },
});

globalThis.window = { setTimeout: () => 0, clearTimeout() {}, confirm: () => true };
globalThis.pluginBridge = {};
const rules = (tool = 'red', sidebar = 'blue') => [
  { id: 'chat.tool', styles: { color: tool } }, { id: 'sidebar', styles: { color: sidebar } },
];
let instance = 0;
async function fixture(t, components = rules()) {
  const dataDir = mkdtempSync(join(process.env.PI_SCRATCH_DIR || tmpdir(), 'draft-sync-'));
  const studio = createStudio({ dataDir, pi: { events: new EventEmitter(), themes: { preview: () => ({ ok: true }) } },
    readState: () => ({}), imagePath: () => null });
  t.after(() => { studio.dispose(); rmSync(dataDir, { recursive: true, force: true }); });
  const panel = (action, data = {}) => studio.request({ action, id: 'a', ...data });
  const themes = ['a', 'b', 'c'].map(id => ({ id, label: id, base: 'light', components }));
  for (const theme of themes) await panel('create', { id: theme.id, theme });
  const tool = studio.toolDescriptors(manifest).find(tool => tool.name === 'theme_studio_edit');
  const ai = changes => tool.execute({ id: 'a', action: 'patch', changes, baseRevision: 1 }, { sessionId: 's', turnId: 'one' });
  const calls = [];
  const control = { library: { active: 'a', themes }, intercept: () => undefined };
  globalThis.pluginBridge.invoke = async (channel, payload) => {
    const input = structuredClone(payload);
    calls.push({ channel, ...input });
    const outcome = control.intercept(input, channel);
    if (outcome !== undefined) return outcome;
    if (channel === 'studio.library') return structuredClone(control.library);
    if (channel === 'studio.v2') return studio.request(input);
    return { ok: true };
  };
  const { useStudio } = await import(`../src/store/studio-store.ts?instance=${++instance}`);
  const state = useStudio.getState;
  const edit = components => state().applyDraft({ ...state().draft, components });
  const read = async () => (await panel('read')).draft.components.map(rule => rule.styles);
  return { state, panel, ai, edit, read, control, calls };
}

function pause() {
  const started = Promise.withResolvers(), reply = Promise.withResolvers();
  return { started: started.promise, release: reply.resolve, wait() { started.resolve(); return reply.promise; } };
}

for (const failure of ['conflict', 'write error']) test(`${failure} blocks all draft replacement paths until recovery`, async t => {
  const { state, edit, ai, calls, control } = await fixture(t);
  await state().load();
  edit(rules('green'));
  if (failure === 'conflict') await ai({ components: rules('orange') });
  else control.intercept = ({ action }) => { if (action === 'patch') throw Error('offline'); };
  await state().flushPatch();
  const local = state().draft, history = state().undoStack;
  assert.equal(state().syncing, failure === 'conflict' ? 'conflict' : 'error');
  for (const action of [() => state().selectTheme('b'), () => state().selectTheme('a'), () => state().readV2('b'),
    () => state().duplicateTheme('b'), () => state().newTheme(), () => state().importTheme(),
    () => state().importProjectFile(new File(['.x{}'], 'x.css')), () => state().deleteTheme('a')]) {
    await action();
    assert.equal(state().active, 'a');
    assert.equal(state().draft, local);
    assert.equal(state().undoStack, history);
  }
  assert.ok(!calls.some(x => ['create', 'import', 'fork'].includes(x.action) ||
    ['studio.theme.import', 'studio.theme.remove', 'studio.state.put'].includes(x.channel)));
  control.intercept = () => undefined;
  if (failure === 'conflict') await state().resolveConflictReload();
  await state().selectTheme('b');
  assert.equal(state().active, 'b');
  await state().selectTheme('a');
  assert.equal(state().draft.components[0].styles.color, failure === 'conflict' ? 'orange' : 'green');
});

test('selection commits only after successful read, latest request wins and edits invalidate pending reads', async t => {
  const { state, panel, control, edit, calls } = await fixture(t);
  await state().load();
  const gate = pause();
  control.intercept = ({ action, id }) => action === 'read' && id === 'b' ? gate.wait() : undefined;
  const first = state().selectTheme('b');
  await gate.started;
  assert.equal(state().active, 'a');
  await state().selectTheme('c');
  gate.release(await panel('read', { id: 'b' }));
  await first;
  assert.equal(state().draft.id, 'c');
  const late = pause();
  control.intercept = ({ action, id }) => action === 'read' && id === 'b' ? late.wait() : undefined;
  const next = state().selectTheme('b');
  await late.started;
  edit(rules('purple'));
  late.release(await panel('read', { id: 'b' }));
  await next;
  control.intercept = ({ action, id }) => { if (action === 'read' && id === 'b') throw Error('unreadable'); };
  await state().selectTheme('b');
  assert.equal(state().active, 'c');
  assert.equal(state().draft.components[0].styles.color, 'purple');
  assert.equal(state().undoStack.length, 1);
  assert.deepEqual(calls.filter(x => x.channel === 'studio.state.put').map(x => x.state.active), ['c']);
});

test('a synchronized AI refresh while opening another project does not cancel the switch', async t => {
  const { state, control, panel, ai, read } = await fixture(t);
  await state().load();
  const gate = pause();
  control.intercept = ({ action, id }) => action === 'read' && id === 'b' ? gate.wait() : undefined;
  const switching = state().selectTheme('b');
  await gate.started;
  await ai({ components: rules('orange') });
  await state().refreshV2('AI');
  assert.equal(state().draft.components[0].styles.color, 'orange');
  assert.equal(state().active, 'a');
  gate.release(await panel('read', { id: 'b' }));
  assert.equal(await switching, true);
  assert.equal(state().active, 'b');
  assert.equal(await state().selectTheme('a'), true);
  assert.deepEqual(await read(), rules('orange').map(r => r.styles));
  assert.equal(state().draft.components[0].styles.color, 'orange');
});

test('late import cannot replace new edits or a newer navigation', async t => {
  const { state, control, panel, edit } = await fixture(t);
  await state().load();
  const gate = pause();
  control.intercept = ({ action }) => action === 'import' ? gate.wait() : undefined;
  const importing = state().importProjectFile(new File(['.x{}'], 'x.css'));
  await gate.started;
  await state().selectTheme('c');
  edit(rules('green'));
  gate.release(await panel('read', { id: 'b' }));
  await importing;
  assert.equal(state().active, 'c');
  assert.equal(state().draft.components[0].styles.color, 'green');
  assert.equal(state().undoStack.length, 1);
});

for (const sameRule of [false, true]) test(`server merges ${sameRule ? 'same selector, different declarations' : 'different selectors'}; local and AI undo stay selective`, async t => {
  const { state, ai, panel, edit, read, calls } = await fixture(t);
  await state().load();
  edit(rules('green'));
  const remote = rules('red', sameRule ? 'blue' : 'orange');
  if (sameRule) remote[0].styles.opacity = '0.5';
  const result = await ai({ components: remote });
  await state().refreshV2();
  assert.ok(state().remoteUpdate);
  await state().syncRemoteUpdate();
  await state().flushPatch();
  const merged = remote.map(r => ({ ...r.styles }));
  merged[0].color = 'green';
  assert.deepEqual(await read(), merged);
  assert.equal(calls.find(x => x.action === 'patch').baseRevision, 1);
  state().undo();
  await state().flushPatch();
  assert.deepEqual(await read(), remote.map(r => r.styles));
  state().redo();
  await state().flushPatch();
  assert.deepEqual(await read(), merged);
  await panel('undo', { group: result.transaction.transactionId, baseRevision: state().revision });
  assert.deepEqual(await read(), rules('green').map(r => r.styles));
});

for (const duplicate of [false, true]) test(`${duplicate ? 'duplicate selector' : 'same property'} stays in conflict through retry without erasing remote edits`, async t => {
  const base = rules();
  if (duplicate) base.push({ id: 'chat.tool', styles: { opacity: '1' } });
  const { state, edit, ai, read } = await fixture(t, base);
  await state().load();
  const local = structuredClone(base), remote = structuredClone(base);
  local[0].styles.color = 'green';
  remote[1].styles.color = 'orange';
  if (duplicate) remote[2].styles.opacity = '0.5';
  else remote[0].styles.color = 'purple';
  edit(local);
  await ai({ components: remote });
  await state().refreshV2();
  await state().syncRemoteUpdate();
  await state().flushPatch();
  assert.match(state().conflict?.message ?? '', /chat\.tool/);
  await state().resolveConflictOverwrite();
  await state().flushPatch();
  assert.ok(state().conflict);
  assert.equal(state().draft.components[0].styles.color, 'green');
  assert.equal(state().undoStack.length, 1);
  assert.deepEqual(await read(), remote.map(r => r.styles));
});

test('edits during a patch do not undo the concurrent remote declaration', async t => {
  const { state, edit, ai, control, panel, read } = await fixture(t);
  await state().load();
  edit(rules('green'));
  await ai({ components: rules('red', 'orange') });
  const gate = pause();
  let sent;
  control.intercept = input => {
    if (input.action === 'patch' && !sent) { sent = input; return gate.wait(); }
  };
  const patch = state().flushPatch();
  await gate.started;
  edit(rules('purple'));
  gate.release(await panel('patch', sent));
  await patch;
  assert.deepEqual(await read(), rules('purple', 'orange').map(r => r.styles));
  state().undo();
  await state().flushPatch();
  assert.deepEqual(await read(), rules('green', 'orange').map(r => r.styles));
});

test('an unavailable theme API explains the host upgrade even when no projects are listed', async t => {
  const { state, control } = await fixture(t);
  control.library = { active: '', themes: [], runtimeApi: { available: false, reason: 'missing runtime' } };
  await state().load();
  assert.equal(state().startupIssue.kind, 'runtime');
  assert.match(state().startupIssue.hint, /升级/);
});

for (const kind of ['read', 'empty', 'channel', 'library']) test(`startup: ${kind} has a specific recovery and can retry in place`, async t => {
  const { state, control } = await fixture(t);
  const library = control.library;
  if (kind === 'empty') control.library = { active: 'a', themes: [] };
  control.intercept = ({ action }, channel) => {
    if (kind === 'library' && channel === 'studio.library') throw Error('offline');
    if (action === 'read' && kind === 'read') throw Error('studio.v2: unsupported file format');
    if (action === 'read' && kind === 'channel') throw Error('unsupported panel channel: studio.v2');
  };
  await state().load();
  assert.equal(state().startupIssue?.kind, kind);
  assert.match(state().startupIssue.title, { read: /草稿/, empty: /主题库为空/, channel: /通道/, library: /主题库失败/ }[kind]);
  assert.match(state().startupIssue.retry, /重试|重新/);
  control.intercept = () => undefined;
  control.library = library;
  if (kind === 'read') await state().selectTheme('b');
  else await state().load();
  assert.equal(state().startupIssue, null);
  assert.equal(state().v2Available, true);
  assert.equal(state().draft.id, kind === 'read' ? 'b' : 'a');
});

test('unavailable live preview is distinct from a working project channel; retry keeps edits', async t => {
  const { state, control, edit } = await fixture(t);
  await state().load();
  assert.equal(state().v2Available, true);
  assert.equal(state().startupIssue, null);
  assert.match(state().preview.error, /实时画布/);
  edit(rules('purple'));
  control.intercept = ({ action }) => action === 'capabilities' ? { liveCanvas: { version: 1, url: 'pi-theme-canvas://studio/index.html?themeCanvas=1' } } : undefined;
  await state().checkPreview();
  assert.equal(state().preview.error, '');
  assert.equal(state().draft.components[0].styles.color, 'purple');
  assert.equal(state().undoStack.length, 1);
});

for (const choice of ['local', 'remote']) test(`explicit ${choice} decision only affects overlapping declarations`, async t => {
  const { state, edit, ai, read, panel } = await fixture(t);
  await state().load();
  const local = rules('green');
  local[0].styles.opacity = '0.5';
  edit(local);
  await ai({ components: rules('purple', 'orange') });
  await state().flushPatch();
  assert.ok(state().conflict);
  const before = state().draft;
  const confirm = window.confirm;
  try {
    window.confirm = () => false;
    await state().chooseConflict(choice);
    assert.equal(state().draft, before);
    assert.ok(state().conflict);
  } finally { window.confirm = confirm; }
  await panel('patch', { baseRevision: 2, changes: { label: 'changed since conflict' } });
  await state().chooseConflict(choice);
  assert.equal(state().conflict, null);
  assert.deepEqual(await read(), [{ color: choice === 'local' ? 'green' : 'purple', opacity: '0.5' }, { color: 'orange' }]);
  assert.equal((await panel('read')).draft.label, 'changed since conflict');
  state().undo();
  await state().flushPatch();
  assert.deepEqual(await read(), rules('purple', 'orange').map(r => r.styles));
});

test('a later read or discard response cannot roll back a fresh revision or edit', async t => {
  const { state, control, edit, panel, ai } = await fixture(t);
  await state().load();
  const old = await panel('read');
  const first = pause();
  control.intercept = input => input.action === 'read' ? first.wait() : undefined;
  const poll = state().refreshV2();
  await first.started;
  control.intercept = () => undefined;
  await ai({ components: rules('orange') });
  await state().refreshV2();
  first.release(old);
  await poll;
  assert.equal(state().revision, 2);
  edit(rules('green'));
  await panel('patch', { baseRevision: 2, changes: { components: rules('pink') } });
  await state().flushPatch();
  assert.ok(state().conflict);
  const gate = pause();
  control.intercept = input => input.action === 'read' ? gate.wait() : undefined;
  const discard = state().resolveConflictReload();
  await gate.started;
  edit(rules('purple'));
  gate.release(await panel('read'));
  await discard;
  assert.equal(state().draft.components[0].styles.color, 'purple');
  assert.equal(state().undoStack.length, 2);
  assert.ok(state().conflict);
});

test('parallel switches share a failed write and do not automatically retry it', async t => {
  const { state, control, edit, calls } = await fixture(t);
  await state().load();
  edit(rules('green'));
  const gate = pause();
  control.intercept = input => input.action === 'patch' ? gate.wait() : undefined;
  const patch = state().flushPatch();
  await gate.started;
  const b = state().selectTheme('b'), c = state().selectTheme('c');
  gate.release({ ok: false, error: 'offline' });
  await Promise.all([patch, b, c]);
  assert.equal(state().draft.id, 'a');
  assert.equal(state().undoStack.length, 1);
  assert.equal(calls.filter(x => x.action === 'patch').length, 1);
});

test('successful copy, new project and import all switch to readable projects after synchronizing', async t => {
  const { state, edit, read } = await fixture(t);
  await state().load();
  edit(rules('green'));
  await state().duplicateTheme('a');
  assert.equal(state().draft.id, 'a-copy');
  assert.equal(state().draft.components[0].styles.color, 'green');
  await state().newTheme();
  assert.equal(state().active, 'custom-1');
  await state().importProjectFile(new File(['.x { color: red; }'], 'example.css'));
  assert.notEqual(state().active, 'custom-1');
  assert.equal(state().active, state().draft.id);
  assert.deepEqual(await read(), rules('green').map(r => r.styles));
});

test('save failure keeps undo and blocks a switch until the user retries save', async t => {
  const { state, edit, control } = await fixture(t);
  await state().load();
  edit(rules('green'));
  control.intercept = ({ action }) => { if (action === 'save') throw Error('offline'); };
  assert.equal(await state().saveV2(), false);
  await state().selectTheme('b');
  assert.equal(state().active, 'a');
  assert.equal(state().undoStack.length, 1);
  control.intercept = () => undefined;
  assert.equal(await state().saveV2(), true);
  await state().selectTheme('b');
  assert.equal(state().active, 'b');
});

test('editing during a navigation flush cancels the switch even when both writes succeed', async t => {
  const { state, control, edit, panel } = await fixture(t);
  await state().load();
  edit(rules('green'));
  const gate = pause();
  let sent;
  control.intercept = input => {
    if (input.action === 'patch' && !sent) { sent = input; return gate.wait(); }
  };
  const switching = state().selectTheme('b');
  await gate.started;
  edit(rules('purple'));
  gate.release(await panel('patch', sent));
  await switching;
  assert.equal(state().active, 'a');
  assert.equal(state().draft.components[0].styles.color, 'purple');
  assert.equal(state().undoStack.length, 2);
});

test('overlap first seen in the patch acknowledgement never auto-applies or disappears on retry', async t => {
  const { state, control, edit, ai, panel, read } = await fixture(t);
  await state().load();
  edit(rules('green'));
  await ai({ components: rules('red', 'orange') });
  const gate = pause();
  let sent;
  control.intercept = input => {
    if (input.action === 'patch' && !sent) { sent = input; return gate.wait(); }
  };
  const patch = state().flushPatch();
  await gate.started;
  edit(rules('green', 'purple'));
  gate.release(await panel('patch', sent));
  await patch;
  assert.ok(state().conflict);
  await state().resolveConflictOverwrite();
  assert.ok(state().conflict);
  assert.deepEqual(await read(), rules('green', 'orange').map(r => r.styles));
  assert.equal(state().draft.components[1].styles.color, 'purple');
});
