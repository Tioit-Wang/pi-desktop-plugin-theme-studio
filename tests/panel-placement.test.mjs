import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  PANEL_SHAPE_ATTRIBUTE,
  isLayoutUnsupportedMessage,
  isPanelPlacement,
  layoutErrorMessage,
  placementErrorMessage,
  placementFromEvent,
  placementToggleForSurface,
  surfaceFromShape,
} from '../src/features/v2/panel-placement.ts';

const read = rel => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('panel surface and placement events: ui.panel cold start is detached and toggle targets docked', () => {
  assert.equal(PANEL_SHAPE_ATTRIBUTE, 'data-pi-plugin-panel-shape');
  assert.equal(surfaceFromShape('panel'), 'detached');
  assert.equal(surfaceFromShape('view'), 'docked');
  assert.equal(surfaceFromShape('widget'), 'widget');
  assert.equal(surfaceFromShape(null), 'docked');
  assert.equal(surfaceFromShape(undefined), 'docked');

  assert.equal(isPanelPlacement('detached'), true);
  assert.equal(isPanelPlacement('docked'), true);
  assert.equal(isPanelPlacement('panel'), false);
  assert.equal(placementFromEvent({ placement: 'detached' }), 'detached');
  assert.equal(placementFromEvent({ placement: 'docked' }), 'docked');
  // 旧 view:layout 的 { detached } 载荷不再被当作新契约接受。
  assert.equal(placementFromEvent({ detached: true }), null);
  assert.equal(placementFromEvent(null), null);
  assert.equal(placementFromEvent('detached'), null);

  assert.equal(placementToggleForSurface('detached'), 'docked');
  assert.equal(placementToggleForSurface('docked'), 'detached');
  assert.equal(placementToggleForSurface('widget'), 'detached');
});

test('placement and layout errors stay scoped to their own channels', () => {
  assert.equal(isLayoutUnsupportedMessage('unsupported panel channel: view.setPlacement'), true);
  assert.equal(isLayoutUnsupportedMessage('PERMISSION_DENIED: view placement'), false);
  assert.equal(isLayoutUnsupportedMessage('INVALID_ARGUMENT: placement'), true);
  assert.equal(isLayoutUnsupportedMessage('generic failure'), false);
  assert.equal(
    placementErrorMessage('detached', 'unsupported panel channel: view.setPlacement'),
    '当前宿主不支持移出为独立窗口，请更新 PI-Desktop',
  );
  assert.equal(
    placementErrorMessage('docked', 'unsupported panel channel: view.setPlacement'),
    '当前宿主不支持停靠回工作面板，请更新 PI-Desktop',
  );
  assert.equal(placementErrorMessage('docked', 'boom'), '窗口切换失败：boom');
  assert.equal(layoutErrorMessage('focus', 'unsupported panel channel: view.setLayout'), '当前宿主不支持该工作面板布局');
  assert.equal(layoutErrorMessage('split', 'boom'), '布局切换失败：boom');
});

test('client, mocks and manifest keep placement separate from layout and share the ui.panel entry', () => {
  const manifest = JSON.parse(read('manifest.json'));
  const view = manifest.contributes.views.find(item => item.id === 'studio');
  assert.equal(manifest.ui.panel, 'renderer/index.html');
  assert.equal(view.entry, manifest.ui.panel);
  assert.ok(manifest.permissions.includes('ui.panel'));
  assert.ok(manifest.permissions.includes('ui.view'));

  const bridge = read('src/lib/bridge.ts');
  const layoutBlock = bridge.match(/"view\.setLayout":\s*\{[\s\S]*?\};/)?.[0] ?? '';
  assert.match(layoutBlock, /"focus" \| "split" \| "exit" \| "edit" \| "trial"/);
  assert.doesNotMatch(layoutBlock, /detach|redock/);
  assert.match(bridge, /"view\.setPlacement":\s*\{[\s\S]*?placement:\s*"detached" \| "docked"/);

  const v2Bridge = read('src/lib/v2-bridge.ts');
  assert.match(v2Bridge, /setPanelLayout\(mode:\s*"focus" \| "split" \| "exit" \| "edit" \| "trial"\)/);
  assert.match(v2Bridge, /invoke\("view\.setLayout",\s*\{\s*mode\s*\}\)/);

  const topbar = read('src/features/v2/V2Topbar.tsx');
  assert.match(topbar, /window\.pluginBridge\.invoke\("view\.setPlacement",\s*\{\s*placement\s*\}\)/);
  assert.equal(/requestLiveLayout\([^)]*(detach|redock)/.test(topbar), false);

  const liveLayout = read('src/features/v2/live-layout.ts');
  assert.match(liveLayout, /bridge\?\.on\("view:placement"/);
  assert.equal(liveLayout.includes('"view:layout"'), false);

  const demoBridge = read('src/lib/demo-bridge.ts');
  assert.match(demoBridge, /case "view\.setPlacement":/);
  assert.match(demoBridge, /emitEvent\("view:placement",\s*\{\s*placement\s*\}\)/);
  assert.match(demoBridge, /INVALID_ARGUMENT: use view\.setPlacement/);

  const editor = read('scripts/editor-electron.cjs');
  assert.match(editor, /name === 'view\.setPlacement'/);
  assert.match(editor, /wc\.send\('test:event:view:placement',\s*\{\s*placement\s*\}\)/);
  assert.match(editor, /name === 'view\.setLayout'/);
  assert.match(editor, /INVALID_ARGUMENT: use view\.setPlacement/);
});

test('tracked renderer bundle contains the placement contract', () => {
  const bundle = read('renderer/assets/index.js');
  assert.ok(bundle.includes('window.pluginBridge.invoke(`view.setPlacement`,{placement:'));
  assert.ok(bundle.includes('view:placement'));
  assert.ok(bundle.includes('view.setLayout'));
  assert.equal(bundle.includes('view:layout'), false);
});
