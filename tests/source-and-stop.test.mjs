import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createStudio } from '../lib/v2/studio.mjs';
import { compile } from '../lib/v2/compiler.mjs';
import { markImportedSource, isImportedFileLocked } from '../lib/v2/source.mjs';

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url)));
const ctx = { sessionId: 's', turnId: 'one' };
const child = { ...ctx, agentId: 'child' };
const originalCss = '.sidebar {color:gold}';
const edited = '.sidebar {color:green}';
const asset = { name: 'tile.png', source: 'fixture', base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=' };
async function setup(t, files = { 'imported.css': originalCss }) {
  const dataDir = mkdtempSync(join(process.env.PI_SCRATCH_DIR || tmpdir(), 'studio-stop-'));
  const events = new EventEmitter();
  const studio = createStudio({ dataDir, pi: { events }, readState: () => ({}) });
  t.after(() => { studio.dispose(); rmSync(dataDir, { recursive: true, force: true }); });
  const panel = (action, args = {}) => studio.request({ action, id: 'a', ...args });
  const tools = studio.toolDescriptors(manifest);
  const ai = (action, args = {}, context = ctx) => tools.find(tool => tool.name ===
    `theme_studio_${action === 'importAsset' ? 'assets' : 'edit'}`).execute({ action, id: 'a', ...args }, context);
  const theme = markImportedSource({ id: 'a', files, components: [{ id: 'sidebar', styles: { color: 'blue' } }] }, { originalCss });
  await panel('create', { theme });
  return { panel, ai, events, studio };
}

for (const action of ['fork', 'create', 'importAsset']) test(`stop blocks root and child ${action} but hiding and new turns can continue`, async t => {
  const { panel, ai, studio } = await setup(t);
  const { canvasId } = await panel('canvas.get');
  await ai('patch', { baseRevision: 1, changes: { label: 'kept' } });
  await panel('canvas.close', { canvasId });
  assert.equal((await ai('fork', { newId: 'hidden' }, child)).id, 'hidden');
  await panel('canvas.activate', { canvasId });
  await panel('canvas.close', { canvasId, stop: true });
  for (const context of [ctx, child]) {
    const args = action === 'fork' ? { newId: 'late' } : action === 'create' ? { id: 'late' } : asset;
    assert.match((await ai(action, args, context)).error ?? '', /停止|结束/);
  }
  assert.equal(studio.exists('late'), false);
  assert.deepEqual(await panel('assets'), []);
  assert.equal((await panel('read')).draft.label, 'kept');
  assert.equal((await ai('fork', { newId: 'fresh' }, { ...ctx, turnId: 'two' })).id, 'fresh');
});

for (const reason of ['completed', 'aborted', 'cancelled', 'error']) test(`end before binding: ${reason}`, async t => {
  const { ai, events } = await setup(t);
  events.emit('session:turnEnded', { ...ctx, reason });
  assert.match((await ai('create', { id: 'late' })).error ?? '', /结束|停止/);
  const result = await ai('fork', { newId: 'background' }, child);
  if (reason === 'completed') assert.equal(result.id, 'background');
  else assert.match(result.error ?? '', /结束|停止/);
});

test('pre-aborted invocation also closes the turn to later child writes', async t => {
  const { ai } = await setup(t);
  assert.equal((await ai('create', { id: 'late' }, { ...ctx, signal: AbortSignal.abort() })).code, 'TOOL_ABORTED');
  assert.match((await ai('fork', { newId: 'late' }, child)).error ?? '', /停止|结束/);
});

test('stop covers pending turn snapshots and survives transaction recycling', async t => {
  const { panel, ai, events } = await setup(t);
  const { canvasId } = await panel('canvas.get');
  events.emit('session:turnStarted', ctx);
  await panel('canvas.close', { canvasId, stop: true });
  await panel('canvas.activate', { canvasId });
  for (let i = 0; i < 70; i++) {
    const next = { ...ctx, turnId: String(i) };
    await ai('begin', { baseRevision: 1 }, next);
    events.emit('session:turnEnded', { ...next, reason: 'completed' });
  }
  assert.match((await ai('fork', { newId: 'late' }, child)).error ?? '', /停止|结束/);
});

test('unlock permits edits, not rename or deletion; relocking protects current text and cascade', async t => {
  const { panel, ai } = await setup(t);
  await panel('patch', { baseRevision: 1, changes: { source: { locked: false } } });
  const rename = { baseRevision: 2, changes: { files: { 'imported.css': null, 'base.css': originalCss } } };
  await assert.rejects(panel('patch', rename), /底稿/);
  assert.match((await ai('patch', rename)).error ?? '', /底稿/);
  await assert.rejects(panel('patch', { baseRevision: 2, changes: { files: { 'imported.css': null } } }), /底稿/);
  await panel('patch', { baseRevision: 2, changes: { files: { 'imported.css': edited } } });
  const { draft } = await panel('patch', { baseRevision: 3, changes: { source: { locked: true } } });
  assert.ok(compile(draft).css.startsWith(edited));
  assert.equal(draft.originalCss, originalCss);
  assert.match((await ai('patch', { baseRevision: 4, changes: { files: { 'imported.css': 'x{}' } } })).error, /只读/);
});

test('legacy rename requires explicit lossless human recovery, preserving overlays and edits', async t => {
  const { panel, ai } = await setup(t, { 'overlay.css': '.sidebar{color:red}', 'base.css': edited });
  const before = (await panel('read')).draft;
  assert.ok(isImportedFileLocked(before, 'base.css'));
  const recover = { baseRevision: 1, changes: { files: { 'base.css': null, 'imported.css': edited } } };
  assert.match((await ai('patch', recover)).error ?? '', /底稿/);
  await assert.rejects(panel('patch', { baseRevision: 1, changes: { files: { 'base.css': 'x{}' } } }), /底稿/);
  const { draft } = await panel('patch', recover);
  assert.equal(draft.originalCss, originalCss);
  assert.equal(draft.files['overlay.css'], before.files['overlay.css']);
  assert.ok(compile(draft).css.startsWith(edited));
  assert.ok(isImportedFileLocked(draft, 'imported.css'));
});

test('AI undo cannot mutate a source after the user has relocked it', async t => {
  const { panel, ai } = await setup(t);
  await panel('patch', { baseRevision: 1, changes: { source: { locked: false } } });
  await ai('patch', { baseRevision: 2, changes: { files: { 'imported.css': edited } } });
  await panel('patch', { baseRevision: 3, changes: { source: { locked: true } } });
  assert.match((await ai('undo', { baseRevision: 4 })).error ?? '', /只读/);
  assert.equal((await panel('read')).draft.files['imported.css'], edited);
});

test('recovery from the original is additive; a custom source identity still compiles first', async t => {
  const { panel } = await setup(t, { 'base.css': edited });
  const { draft } = await panel('patch', { baseRevision: 1, changes: { files: { 'imported.css': originalCss } } });
  assert.equal(draft.files['base.css'], edited);
  const custom = markImportedSource(draft, { file: 'base.css', originalCss });
  assert.equal(compile(custom).sources[0].file, 'base.css');
  assert.ok(compile(custom).css.endsWith(originalCss));
});
