import test from 'node:test';
import assert from 'node:assert/strict';
import { composeComponents } from '../lib/v2/compose.mjs';
import { compile } from '../lib/v2/compiler.mjs';
import { scanCssResources } from '../lib/v2/offline.mjs';

const asset = 'a'.repeat(64);
const tool = { id: 'chat.tool', styles: {} };
const compose = (source, target = {}) => composeComponents({ base: 'dark', ...target },
  { base: 'dark', components: [tool], ...source }, [tool.id]);

test('replace all states; follow shared → variables → token, CSS → frames → assets and fonts', () => {
  const source = {
    components: [{ ...tool, shared: 'face' }, { ...tool, states: ['hover'], styles: { color: 'var(--a)' } }],
    tokens: { 'text-primary': '#123456', unused: 'no' },
    variables: { '--a': 'var(--b)', '--b': 'var(--ds-text-primary)', '--bg': `url("theme-asset://${asset}")`, unused: 'no' },
    shared: { face: { font: '12px "Test Sans", sans-serif' }, other: {} },
    files: { 'rules.css': `/* } */ .tool-row:hover { animation: pulse 2s; content: "};" }
      .tool-row-header { color:red } @keyframes pulse { to { background: var(--bg) } }
      @font-face { font-family:'Test Sans'; src:url(theme-asset://${asset}) }
      @keyframes unused { from { opacity:0 } }` },
  };
  const target = { id: 'mine', components: [tool, { id: 'sidebar', styles: {} }], files: { 'mine.css': '.sidebar{}' } };
  const before = structuredClone({ target, source });
  const result = compose(source, target);
  assert.equal(result.id, 'mine');
  assert.equal(result.schemaVersion, 2);
  assert.deepEqual(result.components, [target.components[1], ...source.components]);
  assert.deepEqual(result.shared, { face: source.shared.face });
  assert.deepEqual(result.tokens, { 'text-primary': '#123456' });
  assert.deepEqual(Object.keys(result.variables).sort(), ['--a', '--b', '--bg']);
  assert.equal(result.files['mine.css'], '.sidebar{}');
  const { css } = compile(result);
  assert.match(css, /@keyframes pulse/);
  assert.match(css, /@font-face/);
  assert.doesNotMatch(css, /unused|tool-row-header/);
  assert.deepEqual(scanCssResources(css).references.map(r => r.id), [asset, asset]);
  assert.deepEqual(compose(source, result), result);
  result.components[1].styles.color = 'changed';
  assert.deepEqual({ target, source }, before);
});

test('shared name conflict reports the studio path, never overwrites', () => {
  const source = { shared: { text: { color: 'red' } }, components: [{ ...tool, shared: 'text' }] };
  assert.throws(() => compose(source, { shared: { text: { color: 'blue' } } }), {
    code: 'CONFLICT', paths: [['shared', 'text']],
  });
});

test('preserve media conditions, CSS variables and fallback dependencies', () => {
  const result = compose({ variables: { '--fallback': 'red' }, files: {
    'motion.css': ':root { --ink: var(--missing, var(--fallback)) } @media (width > 400px) { .tool-row {color:var(--ink)} .sidebar{} }',
  } });
  assert.equal(result.variables['--fallback'], 'red');
  assert.match(result.files['motion.css'], /@media .*\.tool-row/);
  assert.doesNotMatch(result.files['motion.css'], /sidebar/);
});

test('reject missing dependencies, ambiguous selectors, incompatible files and unsafe resources', () => {
  const file = css => ({ files: { 'a.css': css } });
  for (const [source, target] of [
    [{ components: [] }], [{ components: [{ ...tool, shared: 'absent' }] }],
    [file('.tool-row{color:var(--missing)}')], [file('.tool-row, .sidebar{color:red}')],
    [file('.tool-row{&:hover{opacity:0}}')], [file('.tool-row{color:red}'), file('.sidebar{}')],
    [file('.tool-row{animation:lost 1s ease infinite}')],
    [file('.tool-row{animation-name:"missing"}')],
    [file('.tool-row{background:url(theme-asset://broken)}')],
    [file('.tool-row{background:url(https://example.org/x)}')],
    [file('.tool-row{animation:pulse 1s}@keyframes pulse{to{opacity:1}}'), { files: { 'b.css': '@keyframes pulse{to{opacity:0}}' } }],
  ]) assert.throws(() => compose(source, target), e => e.code === 'CONFLICT' && !!e.paths[0].length);
});
