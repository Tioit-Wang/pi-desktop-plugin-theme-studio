import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStudio } from '../lib/v2/studio.mjs';

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url)));
function setup(t) {
  const dataDir = mkdtempSync(join(process.env.PI_SCRATCH_DIR || tmpdir(), 'studio-ai-'));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));
  const themes = { preview: () => ({ ok: true }) };
  const studio = createStudio({ pi: { themes }, dataDir, readState: () => ({}), imagePath: () => null });
  const tools = Object.fromEntries(studio.toolDescriptors(manifest).map(tool => [tool.name.slice('theme_studio_'.length), tool]));
  const call = (name, action, args = {}, ctx = {}) => tools[name].execute({ id: 'demo', action, ...args }, { sessionId: 'a', ...ctx });
  const panel = (action, args) => studio.request({ id: 'demo', action, ...args });
  return { themes, tools, call, panel };
}

test('runtime-only schema and headless create → screenshot → inspect → patch → save; honest fallback', async t => {
  const { tools, themes, call } = setup(t);
  assert.ok(tools.inspect.planSafeActions.includes('analyze'));
  assert.ok(tools.edit.schema.properties.action.enum.includes('rollback'));
  assert.equal(tools.manage.schema.properties.baseRevision.type, 'integer');
  assert.equal(tools.edit.planSafeActions, undefined);
  assert.equal((await call('edit', 'create', {}, { mode: 'plan' })).ok, false);
  assert.equal((await call('edit', 'create')).revision, 1);
  themes.preview = input => input.action === 'render' ? { image: 'data:image/png;base64,YWJj', scene: input.scene }
    : { id: input.component, computed: { color: 'red' } };
  assert.equal((await call('preview', 'preview', { scene: 'chat' })).content[1].data, 'YWJj');
  assert.equal((await call('preview', 'inspect', { component: 'chat.tool' })).id, 'chat.tool');
  assert.equal((await call('edit', 'patch', { baseRevision: 1, changes: { label: 'edited' } })).revision, 2);
  assert.equal((await call('manage', 'save', { baseRevision: 2 })).savedRevision, 2);
  themes.preview = () => ({});
  assert.equal((await call('preview', 'preview')).visual, false);
  delete themes.preview;
  assert.equal((await call('preview', 'preview')).code, 'PREVIEW_UNAVAILABLE');
  assert.equal((await call('inspect', 'capabilities')).visual, false);
  assert.equal((await call('inspect', 'analyze')).host.ok, false);
});

test('AI asset imports require provenance and keep it on the stored offline asset', async t => {
  const { call, panel } = setup(t);
  const input = { name: 'tile.png', license: 'CC0', base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=' };
  for (const source of [undefined, ' ', 'x'.repeat(513)]) {
    assert.equal((await call('assets', 'importAsset', { ...input, source })).ok, false);
  }
  assert.deepEqual(await panel('assets'), []);
  const item = await call('assets', 'importAsset', { ...input, source: 'ai:imagegen' });
  assert.match(item.url, /^theme-asset:\/\/[a-f0-9]{64}$/);
  const [stored] = await panel('assets');
  assert.equal(stored.source, 'ai:imagegen');
  assert.equal(stored.license, 'CC0');
  assert.equal(stored.id, item.id);
});

test('compare and combine candidates without losing shared dependencies or overwriting stale heads', async t => {
  const { call, panel } = setup(t);
  await call('edit', 'create');
  const ids = ['first', 'second'];
  for (const id of ids) {
    await call('edit', 'fork', { newId: id });
    await call('edit', 'patch', { id, baseRevision: 1, changes: { shared: { text: { color: id === 'first' ? 'red' : 'blue' } },
      components: [{ id: 'chat.tool', shared: 'text', styles: {} }] } });
  }
  const { candidates } = await call('inspect', 'compare', { ids });
  assert.deepEqual(candidates.map(row => row.revision), [2, 2]);
  const select = { components: ['chat.tool'], newId: 'first', baseRevision: 1, sourceRevision: 2 };
  assert.equal((await call('edit', 'merge', { ...select, sourceRevision: 1 })).code, 'CONFLICT');
  assert.equal((await call('edit', 'merge', select)).draft.shared.text.color, 'red');
  assert.equal((await call('edit', 'merge', { ...select, newId: 'second', baseRevision: 2 })).code, 'CONFLICT');
  await assert.rejects(panel('save', { baseRevision: 1 }), { code: 'CONFLICT' });
  await panel('patch', { baseRevision: 2, changes: { label: 'user' } });
  for (const baseRevision of [undefined, 2]) assert.equal((await call('manage', 'save', { baseRevision })).code, 'CONFLICT');
  assert.equal((await panel('read')).savedRevision, 1);
  assert.equal((await call('edit', 'merge', { ...select, baseRevision: 2 })).code, 'CONFLICT');
});

test('read-only analysis, session-scoped feedback, stop and rollback of multiple revisions', async t => {
  const { call, panel } = setup(t);
  const start = await call('edit', 'create');
  await call('inspect', 'analyze', { changes: { label: 'ignored' } });
  assert.deepEqual(await panel('read'), start);
  const { transactionId } = await call('edit', 'begin', { baseRevision: 1 });
  const step = await call('edit', 'optimize', { transactionId, baseRevision: 1, changes: { label: 'optimized' } });
  assert.ok(step.before.host.ok && step.after.host.ok);
  assert.equal(step.transaction.steps, 1);
  await call('edit', 'patch', { transactionId, baseRevision: 2, changes: { label: 'more' } });
  assert.equal((await call('inspect', 'status', { transactionId })).steps, 2);
  assert.equal((await call('edit', 'stop', { transactionId }, { sessionId: 'other' })).ok, false);
  assert.equal((await call('edit', 'stop', { transactionId })).status, 'stopped');
  assert.equal((await call('edit', 'patch', { transactionId, baseRevision: 3, changes: { label: 'late' } })).ok, false);
  assert.equal((await call('edit', 'rollback', { transactionId, baseRevision: 3 })).revision, 4);
  assert.deepEqual((await panel('read')).draft, start.draft);
});

test('stop or abort during validation prevents writes; panel changes block transaction rollback', async t => {
  const { themes, call, panel } = setup(t);
  await call('edit', 'create');
  const { transactionId } = await call('edit', 'begin', { baseRevision: 1 });
  await call('edit', 'patch', { transactionId, baseRevision: 1, changes: { label: 'step' } });
  const changes = { label: 'late' };
  themes.preview = async () => { await call('edit', 'stop', { transactionId }); return { ok: true }; };
  assert.equal((await call('edit', 'optimize', { transactionId, baseRevision: 2, changes })).ok, false);
  const controller = new AbortController();
  themes.preview = () => { controller.abort(); return { ok: true }; };
  assert.equal((await call('edit', 'optimize', { baseRevision: 2, changes }, { signal: controller.signal })).code, 'TOOL_ABORTED');
  themes.preview = () => ({ ok: false });
  assert.equal((await call('edit', 'optimize', { baseRevision: 2, changes })).ok, false);
  assert.equal((await panel('read')).revision, 2);
  await panel('patch', { baseRevision: 2, changes: { label: 'panel' } });
  assert.equal((await call('edit', 'rollback', { transactionId, baseRevision: 3 })).code, 'CONFLICT');
  assert.equal((await panel('read')).draft.label, 'panel');
});
