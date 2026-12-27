import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createStudio } from '../lib/v2/studio.mjs';

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url)));
const rule = styles => ({ components: [{ id: 'chat.tool', states: ['hover'], styles }] });

test('subscribers wake on real tool activity and receive ordered targets without user content', async t => {
  const { panel, ai } = await setup(t);
  await panel('canvas.get');
  const { cursor } = await panel('canvas.events');
  const waiting = panel('canvas.events', { after: cursor, wait: true });
  await ai('patch', { baseRevision: 1, changes: rule({ color: 'red' }) }, { agentId: 'child', toolCallId: 'call' });
  const first = await waiting;
  const rest = await panel('canvas.events', { after: first.cursor });
  const steps = [...first.events, ...rest.events].filter(e => e.callId);
  assert.deepEqual(steps.map(e => e.type), ['tool.start', 'design.changed', 'tool.end']);
  assert.ok(steps.every(e => e.agentId === 'child' && e.callId === 'call' && e.component === 'chat.tool' && !('changes' in e)));
});
test('simulation receipts cannot cross canvases, replay, survive abort or silently succeed without a panel', async t => {
  const { panel, ai, studio } = await setup(t);
  const { canvasId } = await panel('canvas.get');
  const { cursor } = await panel('canvas.events');
  const controller = new AbortController();
  const pending = ai('simulate', { command: 'dialog' }, { signal: controller.signal });
  const event = (await panel('canvas.events', { after: cursor })).events.find(e => e.type === 'simulation.request');
  const token = event.token;
  assert.equal(await panel('simulation.claim', { token, canvasId: 'wrong' }), null);
  assert.equal(await panel('simulation.claim', { token, canvasId }), 'dialog');
  assert.equal(await panel('simulation.claim', { token, canvasId }), null);
  await panel('simulation.done', { token, canvasId, command: 'menu' });
  controller.abort();
  assert.equal((await pending).code, 'TOOL_ABORTED');
  assert.equal((await ai('simulate', { command: 'home' }, { turnId: 'absent' })).code, 'CANVAS_UNAVAILABLE');
  const closing = ai('simulate', { command: 'menu' }, { turnId: 'closing' });
  studio.dispose();
  assert.equal((await closing).code, 'TOOL_ABORTED');
});

test('selection limits, plan mode and human-only trial/activation/deletion', async t => {
  const { panel, ai, studio } = await setup(t);
  for (const attachment of [{ type: 'unknown' }, { type: 'theme-selection/v1', text: '字'.repeat(25000) }]) {
    await assert.rejects(panel('context', { text: 'x', attachment }), /附件/);
  }
  assert.equal((await ai('simulate', { command: 'dialog' }, { mode: 'plan' })).ok, false);
  const manage = studio.toolDescriptors(manifest).find(tool => tool.name === 'theme_studio_manage');
  for (const action of ['activate','delete','trial']) {
    const result = await manage.execute({ action, id: 'a', baseRevision: 1, confirmed: true });
    if (action === 'trial') assert.equal(result.code, 'CONFIRMATION_REQUIRED');
    else assert.equal(result.ok, false);
  }
});

async function setup(t) {
  const dataDir = mkdtempSync(join(process.env.PI_SCRATCH_DIR || tmpdir(), 'live-canvas-'));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));
  const events = new EventEmitter(), themes = { preview: () => ({ ok: true }) };
  const open = () => createStudio({ dataDir, pi: { events, themes }, readState: () => ({}), imagePath: () => null });
  const studio = open();
  const panel = (action, p = {}) => studio.request({ id: 'a', action, ...p });
  await panel('create');
  const tools = studio.toolDescriptors(manifest);
  const ctx = { sessionId: 's', turnId: 'one' };
  const ai = (action, args = {}, extra = {}) => tools.find(tool => tool.name === 'theme_studio_edit').execute({ action, ...args }, { ...ctx, ...extra });
  return { panel, ai, events, themes, ctx, open, studio };
}

test('canvas state survives restart independently of style history; copy, rename, activate and close', async t => {
  const { panel, open, studio } = await setup(t);
  const a = await panel('canvas.get');
  const state = { simulation: { messages: ['mock'] }, viewport: { zoom: 2 }, selection: ['tool'], code: { cursor: 42 }, input: 'draft' };
  await panel('canvas.save', { canvasId: a.canvasId, state });
  await assert.rejects(panel('canvas.save', { stateRevision: 1, state }), { code: 'CONFLICT' });
  await assert.rejects(panel('canvas.save', { state: { transcript: [] } }));
  const b = await panel('canvas.copy', { canvasId: a.canvasId, name: 'B' });
  assert.deepEqual(b.state, state);
  await panel('canvas.save', { canvasId: b.canvasId, state: { input: 'second' }, name: 'renamed' });
  await panel('canvas.close', { canvasId: b.canvasId });
  assert.equal((await panel('read')).revision, 1);
  await panel('patch', { baseRevision: 1, changes: { label: 'shared' } });
  studio.dispose();
  const reopened = open();
  assert.deepEqual((await reopened.request({ action: 'canvas.get' })).state, state);
  const activated = await reopened.request({ action: 'canvas.activate', id: 'a', canvasId: b.canvasId });
  assert.equal(activated.name, 'renamed');
  assert.equal(activated.state.input, 'second');
  assert.equal(activated.revision, 2);
});

test('real event keys freeze A across switches, same-turn tools inherit, next turn resolves B; redesign forks', async t => {
  const { panel, ai, events, ctx } = await setup(t);
  const a = await panel('canvas.get');
  events.emit('session:turnStarted', ctx);
  await panel('create', { id: 'b' });
  const b = await panel('canvas.create', { id: 'b' });
  const first = await ai('patch', { baseRevision: 1, changes: { label: 'A' } });
  assert.equal(first.transaction.canvasId, a.canvasId);
  assert.equal((await ai('patch', { id: 'b', baseRevision: 1, changes: { label: 'wrong' } })).ok, false);
  const step = await ai('patch', { baseRevision: 2, changes: { label: 'A2' } });
  assert.equal(step.transaction.transactionId, first.transaction.transactionId);
  events.emit('session:turnEnded', { ...ctx, reason: 'completed' });
  assert.deepEqual((await panel('canvas.get')).transactions, []);
  assert.equal((await ai('begin', { baseRevision: 1 }, { turnId: 'two' })).canvasId, b.canvasId);
  const fork = await ai('redesign', { baseRevision: 1, newId: 'other' }, { turnId: 'three' });
  assert.equal(fork.projectId, 'b');
  assert.equal(fork.id, 'other');
  assert.notEqual(fork.canvasId, b.canvasId);
  assert.equal((await ai('redesign', { baseRevision: 1, inPlace: true }, { turnId: 'four' })).id, 'b');
});

for (const actor of ['panel','AI']) test(`interleaved ${actor} group undo preserves user declarations and rejects overlapping changes`, async t => {
  const { panel, ai } = await setup(t);
  const first = await ai('patch', { id: 'a', baseRevision: 1, changes: rule({ color: 'red' }) });
  await panel('patch', { baseRevision: 1, changes: rule({ opacity: '0.5' }) });
  assert.equal((await ai('patch', { baseRevision: 3, changes: rule({ color: 'red', opacity: '1' }) })).code, 'CONFLICT');
  const step = await ai('patch', { baseRevision: 2, changes: rule({ color: 'blue' }) });
  assert.deepEqual(step.draft.components, rule({ color: 'blue', opacity: '0.5' }).components);
  assert.equal((await ai('undo', { baseRevision: 2 })).code, 'CONFLICT');
  assert.equal((await ai('undo', { baseRevision: 4, transactionId: first.transaction.transactionId }, { turnId: 'other' })).ok, false);
  const result = await (actor === 'panel' ? panel : ai)('undo', { baseRevision: 4 });
  assert.deepEqual(result.draft.components, rule({ opacity: '0.5' }).components);
  assert.equal((await ai('redo', { baseRevision: 5 })).ok, false);
  assert.deepEqual((await panel('redo')).draft, step.draft);
});

test('hide continues; stop during async validation rejects pending writes and keeps completed revisions', async t => {
  const { panel, ai, themes, open } = await setup(t);
  const { canvasId } = await panel('canvas.get');
  await ai('patch', { baseRevision: 1, changes: { label: 'valid' } });
  assert.equal((await panel('canvas.close', { canvasId })).transactions.length, 1);
  await ai('patch', { baseRevision: 2, changes: { label: 'kept' } });
  await panel('canvas.activate', { canvasId });
  themes.preview = async () => { await panel('canvas.close', { canvasId, stop: true }); return { ok: true }; };
  assert.equal((await ai('optimize', { baseRevision: 3, changes: { label: 'pending' } })).ok, false);
  assert.equal((await ai('patch', { baseRevision: 3, changes: { label: 'late' } })).ok, false);
  assert.equal(open().db.read('a').draft.label, 'kept');
  const { events } = await panel('canvas.events');
  assert.ok(events.some(e => e.type === 'transaction.stopped'));
  assert.ok(events.findIndex(e => e.type === 'tool.start') < events.findIndex(e => e.type === 'tool.end'));
});

test('panel-only canvasStyle validates unsaved CSS and forwards host-resolved assets', async t => {
  const { panel, studio, themes } = await setup(t);
  const theme = (await panel('read')).draft;
  theme.files['draft.css'] = '.draft { color: gold; }';
  const resolved = { ok: true, css: 'resolved', assets: [{ id: 'image' }] };
  themes.preview = ({ action, css }) => {
    assert.equal(action, 'validate');
    assert.match(css, /\.draft/);
    return resolved;
  };
  assert.deepEqual(await panel('canvasStyle', { theme }), resolved);
  assert.equal((await panel('read')).revision, 1);
  await assert.rejects(studio.request({ action: 'canvasStyle', id: 'a', theme }, 'AI'), /未知设计操作/);
});

test('group history and Q84: selective panel undo closes a live group, protects later user edits and rejects late writes', async t => {
  const { panel, ai } = await setup(t);
  await panel('canvas.get');
  await panel('patch', { baseRevision: 1, changes: { label: 'human' } });
  assert.equal((await ai('undo', { baseRevision: 2 })).ok, false);
  const first = await ai('patch', { baseRevision: 2, changes: rule({ color: 'red' }) });
  const group = first.transaction.transactionId;
  await ai('patch', { baseRevision: 3, changes: rule({ color: 'blue' }) });
  await panel('patch', { baseRevision: 4, changes: { label: 'later human' } });
  assert.deepEqual((await panel('history')).filter(e => e.canUndoGroup).map(e => e.revision), [4, 3]);
  for (const action of ['undo', 'redo', 'restore', 'rollback']) {
    const denied = await ai(action, { baseRevision: 5, revision: 1, transactionId: group }, { turnId: 'unrelated' });
    assert.equal(denied.ok, false);
    assert.equal((await panel('read')).revision, 5);
  }
  await assert.rejects(panel('undo', { group, baseRevision: 4 }), { code: 'CONFLICT' });
  const result = await panel('undo', { group, baseRevision: 5 });
  assert.equal(result.draft.label, 'later human');
  assert.deepEqual(result.draft.components, []);
  assert.ok(!(await panel('history')).some(e => e.canUndoGroup));
  assert.equal((await ai('patch', { baseRevision: 6, changes: { label: 'late' } })).ok, false);
});

test('native background Tasks keep the original target after root completion, never after abort', async t => {
  const { panel, ai, events, ctx } = await setup(t);
  assert.ok(manifest.permissions.includes('session.observe'));
  const a = await panel('canvas.get');
  events.emit('session:turnStarted', ctx);
  const b = await panel('canvas.create');
  events.emit('session:turnEnded', { ...ctx, reason: 'completed' });
  const one = await ai('patch', { baseRevision: 1, changes: { label: 'child one' } }, { agentId: 'one' });
  const two = await ai('patch', { baseRevision: 2, changes: { label: 'child two' } }, { agentId: 'two' });
  assert.equal(one.transaction.canvasId, a.canvasId);
  assert.equal(one.transaction.transactionId, two.transaction.transactionId);
  assert.deepEqual((await panel('canvas.get', { canvasId: a.canvasId })).transactions, []);
  const next = { ...ctx, turnId: 'next' };
  events.emit('session:turnStarted', next);
  assert.equal((await ai('begin', { baseRevision: 3 }, next)).canvasId, b.canvasId);
  events.emit('session:turnEnded', { ...next, reason: 'aborted' });
  assert.equal((await ai('patch', { baseRevision: 3, changes: { label: 'late' } }, { ...next, agentId: 'three' })).ok, false);
  assert.equal((await panel('read')).draft.label, 'child two');
});

test('locked imports reject direct panel and AI mutations until a human unlocks; original remains immutable', async t => {
  const { panel, ai } = await setup(t);
  const originalCss = '.sidebar {color:gold}';
  await panel('patch', { baseRevision: 1, changes: { originalCss, source: { file: 'imported.css', locked: true }, files: { 'imported.css': originalCss } } });
  const changes = { files: { 'imported.css': 'body{}' } };
  await assert.rejects(panel('patch', { baseRevision: 2, changes }), /只读/);
  assert.equal((await ai('patch', { baseRevision: 2, changes: { ...changes, source: { locked: false } } })).ok, false);
  await panel('patch', { baseRevision: 2, changes: { source: { locked: false } } });
  const edited = await panel('patch', { baseRevision: 3, changes });
  assert.equal(edited.draft.originalCss, originalCss);
  await assert.rejects(panel('patch', { baseRevision: 4, changes: { originalCss: 'other' } }), /原稿/);
});

test('panel export forwards paired and single variants to the offline packager', async t => {
  const { readZip } = await import('../lib/v2/exchange-zip.mjs');
  const { mirrorAsCounterpart, attachPair } = await import('../lib/v2/pairing.mjs');
  for (const variant of ['pair', 'light', 'dark']) {
    const dataDir = mkdtempSync(join(process.env.PI_SCRATCH_DIR || tmpdir(), 'pair-panel-'));
    t.after(() => rmSync(dataDir, { recursive: true, force: true }));
    const studio = createStudio({ dataDir, pi: {}, readState: () => ({}), pickDirectory: () => dataDir });
    const { draft } = await studio.request({ action: 'create', id: 'sample' });
    const theme = attachPair(draft, mirrorAsCounterpart(draft));
    const result = await studio.request({ action: 'export', id: 'sample', format: 'plugin', variant, theme });
    const output = JSON.parse(readZip(readFileSync(result.path)).get('manifest.json'));
    assert.deepEqual(output.contributes.themes.map(theme => theme.base).sort(), variant === 'pair' ? ['dark','light'] : [variant]);
    studio.dispose();
  }
});

test('confirmation saves and activates the frozen revision, not the newer draft', async t => {
  const dataDir = mkdtempSync(join(process.env.PI_SCRATCH_DIR || tmpdir(), 'trial-frozen-'));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));
  const themes = { preview: () => ({ ok: true }), upsert() {}, remove() {}, async trial() {
    await panel('patch', { baseRevision: 2, changes: { label: 'later' } });
    return { confirmed: true };
  } };
  let state = {};
  const studio = createStudio({ dataDir, pi: { themes }, readState: () => state, persist: next => { state = next; } });
  const panel = (action, args = {}) => studio.request({ action, id: 'sample', ...args });
  await panel('create');
  await panel('patch', { baseRevision: 1, changes: { label: 'frozen' } });
  await panel('trial', { baseRevision: 2 });
  const project = await panel('read');
  assert.deepEqual([project.savedRevision, project.appliedRevision, project.revision], [2, 2, 3]);
  assert.equal(project.saved.label, 'frozen');
  assert.equal(project.draft.label, 'later');
  assert.equal(project.dirty, true);
  studio.dispose();
});
