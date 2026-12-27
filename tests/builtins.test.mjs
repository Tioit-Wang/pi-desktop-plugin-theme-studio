import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { builtins } from '../lib/v2/builtins.mjs';
import { createStudio } from '../lib/v2/studio.mjs';
import { createExchange } from '../lib/v2/exchange.mjs';
import { compile } from '../lib/v2/compiler.mjs';
import { scanCssResources } from '../lib/v2/offline.mjs';

function temp(t) {
  const dir = mkdtempSync(join(process.env.PI_SCRATCH_DIR || tmpdir(), 'presets-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('all shipped themes are standalone; illustrations survive export without a local path', t => {
  const exchange = createExchange(temp(t));
  for (const theme of builtins) {
    const { css, diagnostics } = compile(theme);
    assert.deepEqual(diagnostics, [], theme.id);
    assert.ok(theme.components.some(c => c.id === 'composer'), theme.id);
    const { references, issues } = scanCssResources(css);
    assert.deepEqual(issues, [], theme.id);
    assert.ok(references.length && references.every(ref => ref.kind === 'data'), theme.id);
    if (theme.id === 'grassland') {
      assert.equal(references.filter(ref => ref.mime === 'image/webp').length, 4);
      assert.ok(theme.variables['--pasture-sheep'] && theme.variables['--pasture-wolf']);
      assert.match(css, /--pasture-room/);
    }
    if (theme.id === 'cream-puppy') assert.equal(references.filter(ref => ref.mime === 'image/webp').length, 3);
    if (theme.id === 'market') assert.match(css, /股市无情/);
    for (const format of ['project', 'plugin']) {
      const pkg = exchange.exportPackage({ theme, css, format });
      assert.ok(pkg.bytes.length > 0, `${theme.id}/${format}`);
    }
  }
});

test('upgrade retires only unused presets, keeps copies, applied revisions and same-ID user projects', async t => {
  const studio = createStudio({ pi: {}, dataDir: temp(t) });
  t.after(() => studio.dispose());
  const old = id => ({ id, label: id, builtin: true, base: 'dark', tokens: {}, regions: {} });
  const state = { applied: 'contrast', themes: [old('contrast'), old('mint-dark'),
    { ...old('market'), builtin: false, label: '用户的行情' }, { ...old('china-red'), builtin: false }] };
  studio.db.seed(old('qq-2008'));
  studio.db.markApplied('qq-2008', 1);
  await studio.load(state);
  studio.db.fork('grassland', 'mine');
  const visible = studio.list().map(row => row.id);
  assert.ok(visible.includes('contrast') && visible.includes('china-red'));
  assert.ok(!visible.includes('mint-dark'));
  assert.equal(studio.db.read('mint-dark').draft.label, 'mint-dark');
  assert.equal(studio.db.read('market').draft.label, '用户的行情');
  const qq = studio.db.read('qq-2008');
  assert.equal(qq.applied.label, 'qq-2008');
  assert.match(qq.draft.label, /经典水蓝/);
  const before = studio.list();
  await studio.load(state);
  assert.deepEqual(studio.list(), before);
  assert.equal(studio.db.read('mine').draft.builtin, false);
});
