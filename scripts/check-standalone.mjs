// Usage: node scripts/check-standalone.mjs <built PI-Desktop worktree> [--theme=market] [--visual]
import { compile } from '../lib/v2/compiler.mjs';
import { createExchange } from '../lib/v2/exchange.mjs';
import { builtins } from '../lib/v2/builtins.mjs';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const source = path => import(pathToFileURL(resolve(process.argv[2], path)).href);
const { Host, resolveHostBinary } = await source('scripts/e2e/host.mjs');
const { sanitizeThemeCss } = await source('packages/plugin-sdk/dist/index.js');
const id = process.argv.find(arg => arg.startsWith('--theme='))?.slice(8) ?? (process.argv.includes('--mossblock') ? 'mossblock' : 'tidal');
const theme = builtins.find(item => item.id === id);
assert.ok(theme, `Unknown built-in theme: ${id}`);
const dir = mkdtempSync(join(process.env.PI_SCRATCH_DIR || tmpdir(), `${theme.id}-`));
const host = new Host(resolveHostBinary(), dir, { quiet: true });
try {
  const { css, diagnostics } = compile(theme);
  assert.deepEqual(diagnostics, []);
  const check = sanitizeThemeCss(css);
  assert.ok(check.ok, check.error);
  const pkg = createExchange(dir).exportPackage({ theme, css, format: 'plugin' });
  const path = join(dir, pkg.name);
  writeFileSync(path, pkg.bytes);
  await host.start();
  await host.call('plugins.installFromPackage', { path, enable: true, grantedPermissions: ['ui.theme'] });
  const entry = (await host.call('plugins.list')).plugins.find(p => p.id === `local.theme.${theme.id}`);
  assert.equal(entry.source, 'installed');
  assert.equal(readFileSync(join(entry.path, 'theme.css'), 'utf8'), css);
  console.log(`Installed standalone ${theme.label} CSS matches compiler output:`, Buffer.byteLength(css), 'bytes');
  if (process.argv.includes('--visual')) {
    const { execFileSync } = await import('node:child_process');
    const { resolveElectronBinary } = await source('scripts/e2e/boot.mjs');
    const { electronBinary, appDir } = resolveElectronBinary(resolve(process.argv[2]));
    const env = { ...process.env, STUDIO_COMPARE_BASE: theme.base };
    delete env.ELECTRON_RUN_AS_NODE;
    writeFileSync(join(dir, 'source.css'), css);
    execFileSync(electronBinary, [`--user-data-dir=${join(dir, 'profile')}`, resolve('scripts/compare-standalone.cjs'),
      join(appDir, 'out/renderer/index.html'), join(dir, 'source.css'), join(entry.path, 'theme.css')],
      { env, stdio: 'inherit', timeout: 60000 });
  }
} finally {
  await host.stop();
  rmSync(dir, { recursive: true, force: true });
}
