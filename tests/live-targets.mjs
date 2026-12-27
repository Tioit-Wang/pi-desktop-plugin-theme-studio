import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../lib/v2/compiler.mjs';

test('live targets compile portable selectors and reject simulation-specific or malformed IDs', () => {
  const styles = { color: 'red' };
  const { css, diagnostics } = compile({ base: 'dark', tokens: {}, regions: {}, components: [
    { id: 'dom:.composer-icon::before', styles }, { id: 'chat.tool.header', kind: 'bash', styles },
    { id: 'dom:[data-preview-hover]', styles }, { id: 'dom:div{} body', styles },
  ] });
  assert.match(css, /\.composer-icon::before/);
  assert.match(css, /data-tool-kind="bash".*\.tool-row-header/);
  assert.doesNotMatch(css, /data-preview|div\{\}/);
  assert.equal(diagnostics.filter(d => d.code === 'unknown-component').length, 2);
});
