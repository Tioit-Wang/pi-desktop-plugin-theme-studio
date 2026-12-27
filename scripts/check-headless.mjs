// node scripts/check-headless.mjs ../host-theme-studio
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve(process.argv[2]);
const require = createRequire(join(root, 'package.json'));
const { resolveElectronBinary } = await import(pathToFileURL(join(root, 'scripts/e2e/boot.mjs')));
const { appDir, electronBinary } = resolveElectronBinary(root);
const dir = mkdtempSync(join(process.env.PI_SCRATCH_DIR || tmpdir(), 'headless-'));
try {
  const main = join(appDir, 'electron/main');
  const outfile = join(dir, 'services.cjs');
  require('esbuild').buildSync({ stdin: { contents: `export { runtimeThemes } from './plugin-runtime-themes'; export { previewTheme } from './plugin-theme-preview'; export { CANVAS_SCHEME } from './theme-canvas-protocol';`, resolveDir: main },
    platform: 'node', format: 'cjs', bundle: true, outfile, external: ['electron'],
    define: { 'import.meta.url': JSON.stringify(pathToFileURL(join(appDir, 'out/main/index.js')).href) } });
  const env = { ...process.env, ELECTRON_RENDERER_URL: '' };
  delete env.ELECTRON_RUN_AS_NODE;
  execFileSync(electronBinary, ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', `--user-data-dir=${join(dir, 'profile')}`, resolve('scripts/headless-electron.cjs'), outfile],
    { env, stdio: 'inherit', timeout: env.STUDIO_CHECK_EDITOR === '1' ? 300000 : 70000 });
} finally { rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }); }
