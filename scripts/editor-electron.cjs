// STUDIO_CHECK_EDITOR=1 node scripts/check-headless.mjs ../host-theme-studio
// Test-only preload and main process. The plugin snapshot never includes scripts/.
if (process.type === 'renderer') {
  const { contextBridge, ipcRenderer } = require('electron');
  contextBridge.exposeInMainWorld('pluginBridge', {
    invoke: (name, args) => ipcRenderer.invoke('test:studio', name, args),
    on: (event, handler) => {
      const channel = 'test:event:' + event;
      const listener = (_event, payload) => handler(payload);
      ipcRenderer.on(channel, listener);
      return () => ipcRenderer.removeListener(channel, listener);
    },
    send: () => {},
  });
} else module.exports = async ({ studio, id }) => {
  const { BrowserWindow, ipcMain } = require('electron');
  const assert = require('node:assert/strict');
  const path = require('node:path');
  const { pathToFileURL } = require('node:url');
  const manifest = require('../manifest.json');
  const { compile } = await import(pathToFileURL(path.resolve(__dirname, '../lib/v2/compiler.mjs')).href);
  const PARTITION = 'persist:pi-plugin-pi.theme.studio';
  const OTHER = 'lagoon';
  const read = () => studio.db.read(id);
  const baseDraft = read().draft;
  const other = await studio.request({ action: 'create', theme: {
    ...structuredClone(baseDraft), id: OTHER, label: '第二方案', builtin: false,
  } });
  assert.equal(other.id, OTHER);

  const win = new BrowserWindow({ show: false, width: 1440, height: 900, useContentSize: true,
    webPreferences: { preload: __filename, partition: PARTITION, backgroundThrottling: false,
      contextIsolation: true, sandbox: true } });
  const wc = win.webContents;
  let clipboard = '';
  const calls = {};
  const layoutCalls = [];
  const placementCalls = [];
  let legacyHost = false;
  const suggestions = [];
  let libraryActive = id;
  ipcMain.handle('test:studio', async (event, name, args = {}) => {
    assert.equal(event.sender, wc);
    calls[name] = (calls[name] || 0) + 1;
    if (name === 'app.getAppearance') return { base: 'dark', theme: 'dark', locale: 'zh-CN' };
    if (name === 'studio.library') return {
      pluginId: 'pi.theme.studio', active: libraryActive, applied: '',
      themes: studio.db.list().map(row => studio.db.read(row.id).draft),
      registered: [], images: [], orphans: [], defaults: { dark: {}, light: {} },
      runtimeApi: { available: true, reason: '' },
    };
    if (name === 'studio.state.put') {
      if (args.state && typeof args.state.active === 'string' && args.state.active) libraryActive = args.state.active;
      return { ok: true };
    }
    if (name === 'clipboard.writeText') { clipboard = String(args.text || ''); return { ok: true }; }
    if (name === 'view.designContext') {
      assert.ok(args.text && args.text.length <= 200 && !/[\r\n]/.test(args.text));
      suggestions.push(args.text);
      return { ok: true };
    }
    if (name === 'studio.image.read') return {};
    if (name === 'view.setLayout') {
      if (args.mode === 'detach' || args.mode === 'redock') throw Error('INVALID_ARGUMENT: use view.setPlacement');
      layoutCalls.push(args.mode);
      return { ok: true };
    }
    if (name === 'view.setPlacement') {
      const placement = args.placement;
      if (placement !== 'detached' && placement !== 'docked') throw Error('INVALID_ARGUMENT: placement');
      placementCalls.push(placement);
      wc.send('test:event:view:placement', { placement });
      return { ok: true, placement };
    }
    if (legacyHost && name === 'studio.v2' && args.action === 'capabilities') return { visual: true };
    if (name === 'studio.v2') return studio.request(args);
    if (name === 'studio.theme.remove') return studio.remove(args.id, args.baseRevision);
    throw Error('unsupported panel channel: ' + name);
  });

  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const paint = (ms = 55) => pause(ms);
  const bounded = (promise, description, timeout = 15000) => Promise.race([promise,
    new Promise((_, reject) => setTimeout(() => reject(Error('Timeout: ' + description)), timeout))]);
  const js = code => bounded(wc.executeJavaScript(code, true), code.slice(0, 100));
  const jsFn = async (fn, ...args) => js(`(${fn})(...${JSON.stringify(args)})`);
  const label = name => `[aria-label=${JSON.stringify(name)}]`;
  const getFrame = () => wc.mainFrame.frames.find(frame => frame.url.startsWith('pi-theme-canvas://studio/'));
  const inside = (code, timeout = 12000) => {
    const frame = getFrame();
    if (!frame) throw Error('Canvas frame is not connected');
    return bounded(frame.executeJavaScript(code, true), 'frame: ' + code.slice(0, 100), timeout);
  };
  const insideFn = (fn, ...args) => inside(`(${fn})(...${JSON.stringify(args)})`);
  const until = async (description, check, timeout = 12000, interval = 55) => {
    const end = Date.now() + timeout;
    let last = '';
    while (Date.now() < end) {
      try { const value = await check(); if (value) return value; }
      catch (error) { last = String(error?.message || error); }
      await pause(interval);
    }
    throw Error(`Timed out waiting for ${description}${last ? ` (${last})` : ''}`);
  };

  const failures = [];
  async function check(name, run) {
    if (process.env.STUDIO_EDITOR_ONLY && !new RegExp(process.env.STUDIO_EDITOR_ONLY).test(name)) return;
    try { await run(); console.log('PASS · ' + name); }
    catch (error) {
      const message = String(error?.message || error);
      failures.push({ name, message });
      console.error('FAIL · ' + name + ' — ' + message);
    }
  }

  let cdp = false;
  async function attachCdp() {
    if (!cdp) { wc.debugger.attach('1.3'); cdp = true; }
  }
  async function cdpInput(method, params) {
    await attachCdp();
    return bounded(wc.debugger.sendCommand(method, params), 'CDP ' + method, 5000);
  }
  async function cdpClick(x, y, options = {}) {
    const modifiers = options.modifiers ?? 0;
    await cdpInput('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, modifiers });
    await cdpInput('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1, modifiers });
    await pause(20);
    await cdpInput('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1, modifiers });
  }

  const pageResolve = `(sel) => {
    if (sel.startsWith('=')) return [...document.querySelectorAll('button')].find(b => b.textContent.trim() === sel.slice(1));
    if (sel.startsWith('@')) return [...document.querySelectorAll('[aria-label]')].find(e => e.getAttribute('aria-label') === sel.slice(1));
    return document.querySelector(sel);
  }`;
  async function clickTop(sel, options = {}) {
    await js(`((sel, options) => {
      const find = ${pageResolve};
      const el = find(sel);
      if (!el) throw Error('Missing top element: ' + sel);
      if (el.disabled) throw Error('Disabled top element: ' + sel);
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...options }));
      return true;
    })(${JSON.stringify(sel)}, ${JSON.stringify(options)})`);
    await paint();
  }
  const press = name => clickTop('@' + name);
  async function clickRealTop(sel) {
    const point = await js(`((sel) => {
      const find = ${pageResolve};
      const el = find(sel);
      if (!el) throw Error('Missing top element: ' + sel);
      if (el.disabled) throw Error('Disabled top element: ' + sel);
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) throw Error('Hidden top element: ' + sel);
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })(${JSON.stringify(sel)})`);
    await cdpClick(point.x, point.y);
    await paint(140);
  }
  async function setInputValue(sel, value) {
    await js(`((sel, value) => {
      const el = document.querySelector(sel);
      if (!el) throw Error('Missing input: ' + sel);
      if (el instanceof HTMLSelectElement) {
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, value);
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      }
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      el.focus();
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })(${JSON.stringify(sel)}, ${JSON.stringify(String(value))})`);
    await paint(30);
  }
  async function fillCommit(sel, value) {
    await setInputValue(sel, value);
    await js(`(sel => {
      const el = document.querySelector(sel);
      if (!el) return false;
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
      el.blur();
      el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      return true;
    })(${JSON.stringify(sel)})`);
    await paint(60);
  }
  async function fillLabel(name, value) { await fillCommit(label(name), value); }
  async function selectTop(sel, value) {
    await setInputValue(sel, String(value));
    await paint(60);
  }
  async function keyTop(key, options = {}) {
    await js(`((key, options) => {
      const target = document.querySelector(options.target || 'body') || document.body;
      target.dispatchEvent(new KeyboardEvent('keydown', { key, code: options.code || (key.length === 1 ? 'Key' + key.toUpperCase() : key),
        ctrlKey: Boolean(options.ctrlKey), shiftKey: Boolean(options.shiftKey), altKey: Boolean(options.altKey),
        bubbles: true, cancelable: true }));
      return true;
    })(${JSON.stringify(key)}, ${JSON.stringify(options)})`);
    await paint();
  }
  async function waitTop(description, expression, timeout = 8000) {
    await until(description, () => js(`Boolean(${expression})`), timeout);
  }
  async function waitHost(description, expression, timeout = 8000) {
    await until(description, () => getFrame() && inside(`Boolean(${expression})`), timeout);
  }
  async function waitDraft(description, predicate, timeout = 5000) {
    return until(description, async () => { const current = read().draft; return predicate(current) ? current : null; }, timeout);
  }

  async function iframeGeo() {
    return js(`(() => {
      const frame = document.querySelector('iframe[title="PadDesk 模拟应用"]');
      if (!frame) throw Error('No canvas iframe');
      const rect = frame.getBoundingClientRect();
      const viewport = document.querySelector('.live-viewport').getBoundingClientRect();
      const stage = document.querySelector('.v2-dot-grid').getBoundingClientRect();
      return { width: Number(frame.width), height: Number(frame.height), left: rect.left, top: rect.top,
        rectWidth: rect.width, rectHeight: rect.height, scale: rect.width / Number(frame.width),
        viewport: { left: viewport.left, top: viewport.top, width: viewport.width, height: viewport.height },
        stage: { left: stage.left, top: stage.top, width: stage.width, height: stage.height } };
    })()`);
  }
  async function framePoint(selector, fraction = { x: 0.5, y: 0.5 }) {
    const local = await inside(`(async (selector, fraction) => {
      const el = document.querySelector(selector);
      if (!el) throw Error('Frame missing: ' + selector);
      let scroller = el.parentElement;
      while (scroller && scroller !== document.documentElement) {
        const cs = getComputedStyle(scroller);
        if (/(auto|scroll)/.test(cs.overflowY) && scroller.scrollHeight > scroller.clientHeight + 2) break;
        scroller = scroller.parentElement;
      }
      if (scroller && scroller !== document.documentElement) {
        const previousBehavior = scroller.style.scrollBehavior;
        scroller.style.scrollBehavior = 'auto';
        for (let attempt = 0; attempt < 6; attempt += 1) {
          const box = el.getBoundingClientRect();
          const view = scroller.getBoundingClientRect();
          const desired = view.top + Math.max(56, view.height * 0.4);
          const delta = box.top - desired;
          if (Math.abs(delta) < 4) break;
          scroller.scrollTop += delta;
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
        scroller.style.scrollBehavior = previousBehavior;
      }
      let last = '';
      for (let index = 0; index < 20; index += 1) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        const box = el.getBoundingClientRect();
        const key = [box.left, box.top, box.width, box.height].map(value => value.toFixed(2)).join(',');
        if (key === last) break;
        last = key;
        await new Promise(resolve => setTimeout(resolve, 30));
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) throw Error('Frame element has no box: ' + selector);
      const x = rect.left + rect.width * fraction.x;
      const y = rect.top + rect.height * fraction.y;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) throw Error('Frame target outside viewport: ' + selector + ' at ' + x + ',' + y + ' rect ' + JSON.stringify(rect) + ' scroll ' + scroller?.scrollTop);
      const hit = document.elementFromPoint(x, y);
      if (hit && hit !== el && !el.contains(hit)) throw Error('Frame target covered: ' + selector + ' by ' + hit.tagName + '.' + hit.className + ' at ' + x + ',' + y);
      return { x, y, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } };
    })(${JSON.stringify(selector)}, ${JSON.stringify(fraction)})`, 6000);
    const geo = await iframeGeo();
    return { ...local, screenX: geo.left + local.x * geo.scale, screenY: geo.top + local.y * geo.scale, geo };
  }
  async function frameClickVisible(selector, marker) {
    const local = await inside(`((selector, marker) => {
      const elements = [...document.querySelectorAll(selector)];
      const el = elements.find(node => {
        const rect = node.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) return false;
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        return hit && (hit === node || node.contains(hit));
      });
      if (!el) throw Error('No visible frame element: ' + selector);
      if (marker) window[marker] = el;
      const rect = el.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, rect: rect.toJSON() };
    })(${JSON.stringify(selector)}, ${JSON.stringify(marker || '')})`);
    const geo = await iframeGeo();
    await cdpClick(geo.left + local.x * geo.scale, geo.top + local.y * geo.scale);
    await pause(280);
    return local;
  }
  async function frameClickMarker(marker) {
    const local = await inside(`((marker) => {
      const el = window[marker];
      if (!el || !el.isConnected) throw Error('Missing frame marker: ' + marker);
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) throw Error('Hidden frame marker: ' + marker);
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, rect: rect.toJSON() };
    })(${JSON.stringify(marker)})`);
    const geo = await iframeGeo();
    await cdpClick(geo.left + local.x * geo.scale, geo.top + local.y * geo.scale);
    await pause(280);
    return local;
  }
  async function frameHover(selector, fraction) {
    const point = await framePoint(selector, fraction);
    await cdpInput('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.screenX, y: point.screenY });
    await pause(140);
    return point;
  }
  async function frameClick(selector, options = {}) {
    const point = await framePoint(selector, options.fraction);
    await cdpClick(point.screenX, point.screenY, { modifiers: options.modifiers ?? 0 });
    await pause(options.wait ?? 260);
    return point;
  }
  async function frameKey(key, options = {}, type = 'keydown') {
    await inside(`((key, options, type) => {
      window.dispatchEvent(new KeyboardEvent(type, { key, code: options.code || key, ctrlKey: Boolean(options.ctrlKey),
        shiftKey: Boolean(options.shiftKey), altKey: Boolean(options.altKey), bubbles: true, cancelable: true }));
      return true;
    })(${JSON.stringify(key)}, ${JSON.stringify(options)}, ${JSON.stringify(type)})`);
    await pause(80);
  }
  async function appCommand(action) {
    await selectTop('select[aria-label="模拟应用操作"]', action);
    await pause(380);
  }
  async function waitChatReady(timeout = 15000) {
    await until('host chat app ready', async () => getFrame() && await inside(
      `!!document.querySelector('.app-shell') && !!document.querySelector('.thread-item') && !!document.querySelector('.composer-input')`
    ), timeout);
    await paint(120);
  }
  async function resetApp() {
    await appCommand('reset');
    await waitChatReady();
  }
  async function installMetrics() {
    await js(`(() => {
      window.__canvasMetrics = [];
      if (!window.__metricsInstalled) {
        window.__metricsInstalled = true;
        window.addEventListener('message', event => {
          if (event.data?.channel !== 'theme.canvas.v1') return;
          if (event.data.event === 'metric') window.__canvasMetrics.push(event.data.data);
          if (event.data.event === 'tree' && Array.isArray(event.data.data))
            window.__canvasTreeCount = Math.max(window.__canvasTreeCount || 0, event.data.data.length);
        });
      }
      return true;
    })()`);
  }
  async function clearMetrics() { await js(`(window.__canvasMetrics = [], true)`); }
  async function metrics() { return js(`window.__canvasMetrics || []`); }
  function summarize(values) {
    const list = values.filter(Number.isFinite).sort((a, b) => a - b);
    if (!list.length) return { count: 0, min: null, p50: null, p95: null, max: null };
    const at = p => Math.round(list[Math.min(list.length - 1, Math.max(0, Math.round((list.length - 1) * p)))] * 100) / 100;
    return { count: list.length, min: at(0), p50: at(0.5), p95: at(0.95), max: at(1) };
  }
  async function inspectorCode() {
    return js(`(() => { const root = document.querySelector('[aria-label="检查器"]'); if (!root) return ''; const code = [...root.querySelectorAll('code')].find(el => el.textContent.trim() && !el.textContent.includes(' ')); return code ? code.textContent.trim() : ''; })()`);
  }
  async function clickAllComponent(componentId) {
    await clickTop('=全部组件');
    await until('catalog row ' + componentId, async () => await js(`[...document.querySelectorAll('aside button[title]')].some(el => String(el.getAttribute('title')).split(' · ').includes(${JSON.stringify(componentId)}))`), 5000);
    await js(`(id => {
      const button = [...document.querySelectorAll('aside button[title]')].find(el => {
        const parts = String(el.getAttribute('title') || '').split(' · ');
        return parts.includes(id);
      });
      if (!button) throw Error('Missing catalog component: ' + id);
      button.click();
      return true;
    })(${JSON.stringify(componentId)})`);
    await paint(260);
  }
  async function selectBashTool() {
    await clickTop('=当前界面');
    await until('current tree Bash row', async () => await js(`[...document.querySelectorAll('aside button[title="chat.tool"]')].some(el => /bash/i.test(el.textContent))`), 6000);
    await js(`(() => {
      const button = [...document.querySelectorAll('aside button[title="chat.tool"]')].find(el => /bash/i.test(el.textContent));
      if (!button) throw Error('No Bash row in current tree');
      button.click();
      return true;
    })()`);
    await pause(300);
    await until('chat.tool selected', async () => (await inspectorCode()) === 'chat.tool', 4000);
  }
  async function ensureSection(title) {
    const state = await js(`(title => {
      const button = [...document.querySelectorAll('[aria-label="检查器"] button')].find(el => el.textContent.includes(title));
      if (!button) return 'missing';
      if (button.getAttribute('aria-expanded') === 'false') { button.click(); return 'opened'; }
      return 'open';
    })(${JSON.stringify(title)})`);
    if (state === 'missing') throw Error('Missing inspector section: ' + title);
    if (state === 'opened') await paint(80);
  }
  async function dragScrub(ariaLabel, dx, steps = 1) {
    await js(`(async (label, dx, steps) => {
      const el = [...document.querySelectorAll('[aria-label]')].find(node => node.getAttribute('aria-label') === label);
      if (!el) throw Error('Missing scrub control: ' + label);
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
      for (const [name, value] of [['setPointerCapture', () => {}], ['releasePointerCapture', () => {}], ['hasPointerCapture', () => false]]) {
        try { Object.defineProperty(el, name, { value, configurable: true }); } catch {}
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) throw Error('Hidden scrub control: ' + label);
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
      const fire = (type, clientX) => el.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', isPrimary: true,
        button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX, clientY: y
      }));
      fire('pointerdown', x);
      await new Promise(resolve => requestAnimationFrame(resolve));
      fire('pointermove', x + Math.sign(dx) * 3);
      await new Promise(resolve => requestAnimationFrame(resolve));
      for (let i = 1; i <= steps; i++) {
        fire('pointermove', x + dx * i / steps);
        if (steps > 1) await new Promise(resolve => requestAnimationFrame(resolve));
      }
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      fire('pointerup', x + dx);
      await new Promise(resolve => setTimeout(resolve, 160));
      return true;
    })(${JSON.stringify(ariaLabel)}, ${dx}, ${steps})`);
    await paint(90);
  }
  async function hostComputed(selector, properties) {
    return inside(`((selector, properties) => {
      const el = document.querySelector(selector);
      if (!el) throw Error('Missing host element: ' + selector);
      const style = getComputedStyle(el);
      return Object.fromEntries(properties.map(name => [name, style.getPropertyValue(name)]));
    })(${JSON.stringify(selector)}, ${JSON.stringify(properties)})`);
  }
  async function activeCanvasId(themeId = id) {
    const list = await studio.request({ action: 'canvas.list', id: themeId });
    if (!list.activeCanvasId) return null;
    return studio.request({ action: 'canvas.get', id: themeId, canvasId: list.activeCanvasId });
  }

  let tools = null;
  const aiContext = turnId => ({ mode: 'agent', sessionId: 'editor-session', turnId });
  async function ai(action, args = {}, ctx = aiContext('turn-a')) {
    tools ||= studio.toolDescriptors(manifest);
    return tools.find(tool => tool.name === 'theme_studio_edit').execute({ action, ...args }, ctx);
  }

  try {
    await win.loadFile(path.resolve(__dirname, '../renderer/index.html'));
    await js(`new Promise((resolve, reject) => {
      if (document.querySelector('.v2-workbench')) return resolve(true);
      const timer = setTimeout(() => { observer.disconnect(); reject(Error('No workbench')); }, 12000);
      const observer = new MutationObserver(() => {
        if (document.querySelector('.v2-workbench')) { clearTimeout(timer); observer.disconnect(); resolve(true); }
      });
      observer.observe(document, { childList: true, subtree: true });
    })`);
    await js(`window.confirm = () => true; true`);
    await waitChatReady();
    win.show(); win.focus(); wc.focus();
    await pause(250);
    await attachCdp();
    await installMetrics();
    const initialFrame = getFrame();
    assert.ok(initialFrame, 'host canvas iframe must be mounted');

    /* ---------------------------------------------------------------- E04 */
    await check('E04 host iframe is the actual sandboxed PadDesk build and theme styles apply', async () => {
      assert.equal(initialFrame.url, 'pi-theme-canvas://studio/index.html?themeCanvas=1');
      assert.equal(await js(`document.querySelector('iframe[title="PadDesk 模拟应用"]').contentDocument === null`), true,
        'plugin page must not access canvas document');
      assert.equal(await inside(`Boolean(window.pluginBridge || window.require || window.process)`), false,
        'canvas iframe must have no preload/node bridge');
      assert.equal(await js(`document.querySelector('iframe[title="PadDesk 模拟应用"]').contentWindow === null`), false);
      await waitHost('E04 shell controls mounted after startup', `!document.querySelector('.startup-splash') &&
        ['.composer-input', '.composer-shell', '.composer-toolbar', '.send-btn', '.window-controls'].every(selector => {
          const rect = document.querySelector(selector)?.getBoundingClientRect();
          return rect?.width > 1 && rect.height > 1;
        })`);
      const initial = await inside(`(() => {
        const q = s => document.querySelector(s);
        const visible = s => { const el = q(s); if (!el) return false; const r = el.getBoundingClientRect(); const c = getComputedStyle(el);
          return r.width > 1 && r.height > 1 && c.display !== 'none' && c.visibility !== 'hidden'; };
        const sidebar = q('.sidebar'); const styles = sidebar ? getComputedStyle(sidebar) : null;
        return {
          shell: q('.app-shell')?.className || '', sidebar: visible('.sidebar'), sidebarItems: document.querySelectorAll('.thread-item').length,
          topbar: visible('.conversation-topbar'), thread: visible('.thread-content'), scroll: visible('.thread-scroll'),
          user: document.querySelectorAll('.message-row.user').length, assistant: document.querySelectorAll('.message-row.assistant').length,
          tool: document.querySelectorAll('.tool-row').length, bash: document.querySelectorAll('[data-tool-kind="bash"]').length,
          thinking: document.querySelectorAll('.tool-row.thinking').length, markdown: document.querySelectorAll('.prose-chat').length,
          code: document.querySelectorAll('.code-block').length, composer: visible('.composer-input'), shellBox: visible('.composer-shell'),
          toolbar: visible('.composer-toolbar'), send: visible('.send-btn'), controls: visible('.window-controls'),
          stylesheets: document.styleSheets.length, editable: q('.composer-input')?.getAttribute('contenteditable'),
          sidebar: sidebar ? { display: styles.display, width: styles.width, position: styles.position, bg: styles.backgroundColor } : null,
          topbarHeight: q('.conversation-topbar')?.getBoundingClientRect().height || 0,
        };
      })()`);
      assert.match(initial.shell, /app-shell/);
      assert.ok(initial.sidebar && initial.sidebarItems >= 4 && initial.topbar && initial.thread && initial.scroll);
      assert.ok(initial.user >= 2 && initial.assistant >= 2 && initial.tool >= 4 && initial.bash >= 2);
      assert.ok(initial.thinking >= 1 && initial.markdown >= 2 && initial.code >= 1);
      assert.ok(initial.composer && initial.shellBox && initial.toolbar && initial.send && initial.controls);
      assert.equal(initial.editable, 'true');
      assert.ok(initial.stylesheets >= 2);
      assert.equal(initial.sidebar.display, 'flex');
      const preset = baseDraft.tokens['bg-sidebar'];
      assert.match(preset, /^#[0-9a-f]{6}$/i);
      const presetRgb = `rgb(${preset.slice(1).match(/../g).map(hex => parseInt(hex, 16)).join(', ')})`;
      assert.equal(initial.sidebar.bg, presetRgb, 'Tidal sidebar must match its declared palette');
      // Send the fixture through the project and live canvas, never through iframe DOM injection.
      const fixtureRgb = 'rgb(19, 87, 163)';
      assert.notEqual(presetRgb, fixtureRgb);
      const fixtureTurn = aiContext('e04-fixture');
      const fixture = await ai('patch', { id, baseRevision: read().revision, changes: {
        tokens: { 'bg-sidebar': '#1357a3' },
        files: { 'e04.css': '.sidebar { background-color: var(--ds-bg-sidebar) !important; }' },
      } }, fixtureTurn);
      assert.notEqual(fixture.ok, false, fixture.error);
      const sidebarColor = `getComputedStyle(document.querySelector('.sidebar')).backgroundColor`;
      try {
        await waitHost('E04 compiled fixture token reaches sidebar', `${sidebarColor} === '${fixtureRgb}'`);
        assert.equal(await inside(sidebarColor), fixtureRgb);
      } finally {
        const restored = await ai('undo', { id, baseRevision: fixture.revision }, fixtureTurn);
        assert.notEqual(restored.ok, false, restored.error);
        await waitHost('E04 preset restored', `${sidebarColor} === '${presetRgb}'`);
      }
      assert.ok(initial.topbarHeight > 20);
      console.log('EVIDENCE E04 frame', { url: initialFrame.url, sidebarWidth: initial.sidebar.width, shell: initial.shell });
    });

    await check('E04 real host settings, home, work panel, dialog, menu and settings toggle interaction', async () => {
      await resetApp();
      const baseSession = await inside(`document.querySelector('.thread-item.active .thread-item-title')?.textContent?.trim() || ''`);
      await appCommand('home');
      await waitHost('home hero', `!!document.querySelector('.empty-hero') && !!document.querySelector('.sidebar') && document.querySelector('.empty-hero').getBoundingClientRect().width > 10`);
      await resetApp();
      await appCommand('settings');
      await waitHost('settings card', `!!document.querySelector('.settings-card-block') && !!document.querySelector('.overlay') && !!document.querySelector('.settings-toggle')`);
      const toggleBefore = await inside(`(() => { const el = document.querySelector('.settings-toggle'); return {
        checked: Boolean(el.checked), aria: el.getAttribute('aria-checked'), state: el.getAttribute('data-state'), pressed: el.getAttribute('aria-pressed') }; })()`);
      await inside(`(() => { const el = document.querySelector('.settings-toggle'); el.click(); return true; })()`);
      await pause(220);
      const toggleAfter = await inside(`(() => { const el = document.querySelector('.settings-toggle'); return {
        checked: Boolean(el.checked), aria: el.getAttribute('aria-checked'), state: el.getAttribute('data-state'), pressed: el.getAttribute('aria-pressed') }; })()`);
      assert.notDeepEqual(toggleAfter, toggleBefore, 'settings toggle must react to real click');
      await resetApp();
      await appCommand('workspace');
      await waitHost('work panel', `!!document.querySelector('.work-panel') && document.querySelector('.work-panel').getBoundingClientRect().width > 10 && !!document.querySelector('.thread-content')`);
      await resetApp();
      await appCommand('dialog');
      await waitHost('dialog overlay', `!!document.querySelector('.overlay') && !!document.querySelector('.dialog') && document.querySelector('.dialog').getBoundingClientRect().width > 10`);
      await resetApp();
      await appCommand('menu');
      await waitHost('context menu', `document.querySelectorAll('.context-menu .context-menu-item').length >= 2`);
      await inside(`(() => { const item = document.querySelectorAll('.context-menu .context-menu-item')[1]; item.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return true; })()`);
      await pause(280);
      const menuClosed = await inside(`!document.querySelector('.context-menu') || !!document.querySelector('.settings-card-block')`);
      assert.equal(menuClosed, true, 'menu item interaction should dispatch host action');
      await resetApp();
      const activeAfter = await inside(`document.querySelector('.thread-item.active .thread-item-title')?.textContent?.trim() || ''`);
      assert.equal(activeAfter, baseSession, 'surface checks must not switch active session');
    });

    /* ---------------------------------------------------------------- E07 */
    await check('E07 primary continuous path: full app, Bash expand, draft, scroll, design Bash background, tree locate session, interact retain', async () => {
      await resetApp();
      await clickTop('=设计').catch(() => {});
      await installMetrics();
      const markerSet = await inside(`(() => {
        window.__e07 = { sidebar: document.querySelector('.sidebar'), root: document.querySelector('#root') };
        return Boolean(window.__e07.sidebar && window.__e07.root);
      })()`);
      assert.equal(markerSet, true);
      const topMarker = await js(`(() => { window.__e07Frame = document.querySelector('iframe[title="PadDesk 模拟应用"]'); return Boolean(window.__e07Frame); })()`);
      assert.equal(topMarker, true);
      const sameApp = async label => {
        assert.equal(await js(`window.__e07Frame === document.querySelector('iframe[title="PadDesk 模拟应用"]')`), true, label + ': iframe replaced');
        assert.equal(await inside(`window.__e07 && window.__e07.sidebar === document.querySelector('.sidebar') && window.__e07.sidebar.isConnected && window.__e07.root === document.querySelector('#root')`), true, label + ': app rebuilt');
        assert.equal(await inside(`!!document.querySelector('.app-shell') && !!document.querySelector('.sidebar') && !!document.querySelector('.thread-content') && !!document.querySelector('.composer-input')`), true, label + ': full app missing');
      };
      await clickTop('=交互');
      await until('interact mode enabled', async () => await js(`[...document.querySelectorAll('[aria-label="画布模式"] button')].some(b => b.textContent.includes('交互') && b.getAttribute('data-state') === 'on')`), 4000);
      await pause(220);
      const headerExpanded = await inside(`window.__e07Target?.getAttribute('aria-expanded')`);
      if (headerExpanded !== 'true') {
        await frameClickVisible('.tool-row[data-tool-kind="bash"] .tool-row-header', '__e07Target');
      }
      await waitHost('Bash row expanded', `(() => { const header = window.__e07Target; const row = header?.closest('.tool-row'); const body = row?.querySelector('.tool-row-body'); return header?.getAttribute('aria-expanded') === 'true' && body && !body.hidden && body.getBoundingClientRect().height > 1; })()`);
      await frameClick('.composer-input');
      const draftText = 'E07 unsent draft — 保持';
      const inserted = await inside(`document.execCommand('insertText', false, ${JSON.stringify(draftText)})`);
      assert.equal(inserted, true);
      await waitHost('composer draft present', `document.querySelector('.composer-input').textContent.includes('E07 unsent draft')`);
      const scrollSet = await inside(`(() => {
        const el = [...document.querySelectorAll('.thread-scroll,.thread-content')].find(node => node.scrollHeight > node.clientHeight + 20);
        if (!el) throw Error('No scrollable transcript');
        const previous = el.style.scrollBehavior;
        el.style.scrollBehavior = 'auto';
        el.scrollTop = Math.min(220, el.scrollHeight - el.clientHeight);
        const top = el.scrollTop;
        el.style.scrollBehavior = previous;
        el.dispatchEvent(new Event('scroll', { bubbles: true }));
        return { top, max: el.scrollHeight - el.clientHeight, cls: el.className };
      })()`);
      assert.ok(scrollSet.top > 10, 'conversation must scroll before switching design');
      const userRowsBefore = await inside(`document.querySelectorAll('.message-row.user').length`);
      const activeSession = await inside(`document.querySelector('.thread-item.active .thread-item-title')?.textContent?.trim() || ''`);
      await clickTop('=设计');
      await until('design mode enabled', async () => await js(`[...document.querySelectorAll('[aria-label="画布模式"] button')].some(b => b.textContent.includes('设计') && b.getAttribute('data-state') === 'on')`), 4000);
      await sameApp('after switching to design');
      await selectBashTool();
      assert.equal(await js(`document.querySelectorAll('.live-target').length > 0`), true, 'selected Bash must have in-app highlight');
      assert.equal(await inside(`(() => { const body = window.__e07Target?.closest('.tool-row')?.querySelector('.tool-row-body'); return Boolean(body && !body.hidden && body.getBoundingClientRect().height > 1); })()`), true, 'tool stays expanded in design mode');
      assert.equal(await inside(`document.querySelector('.composer-input').textContent.includes('E07 unsent draft')`), true, 'composer draft survives design switch');
      // Modify Bash background through inspector.
      await ensureSection('填充、背景与圆角');
      await fillCommit(label('background-color'), '#123456');
      await waitDraft('draft contains bash background edit #123456', draft => {
        const rules = draft.components || [];
        return rules.some(rule => rule.id === 'chat.tool' && rule.styles?.['background-color'] === '#123456');
      }, 6000);
      const draftNow = read().draft;
      const rule = draftNow.components.find(item => item.id === 'chat.tool' && item.styles?.['background-color'] === '#123456');
      await check('E07 all same-kind Bash rows turn the edited background colour in the live host', async () => {
        await until('all Bash rows updated in live host canvas', async () => {
          const values = await inside(`([...document.querySelectorAll('.tool-row[data-tool-kind="bash"]')].map(el => getComputedStyle(el).backgroundColor))`);
          return values.length >= 2 && values.every(color => color === 'rgb(18, 52, 86)');
        }, 6000);
      });
      await check('E07 Bash edit is scoped to kind bash and does not leak to other tool kinds', async () => {
        assert.equal(rule?.kind, 'bash', 'selecting a Bash row must save a Bash-scoped rule (kind bash), got ' + JSON.stringify(rule));
        const compiled = compile(draftNow).css;
        assert.match(compiled, /data-tool-kind="bash"[\s\S]*background-color:\s*#123456/, 'compiled CSS must target Bash kind');
        const colors = await inside(`({ bash: [...document.querySelectorAll('.tool-row[data-tool-kind="bash"]')].map(el => getComputedStyle(el).backgroundColor),
          other: [...document.querySelectorAll('.tool-row:not([data-tool-kind="bash"])')].map(el => getComputedStyle(el).backgroundColor) })`);
        assert.ok(colors.other.length >= 1, 'fixture must contain non-Bash tool rows');
        assert.ok(colors.other.every(color => color !== 'rgb(18, 52, 86)'), 'Bash-scoped edit leaked to non-Bash tool rows: ' + JSON.stringify(colors));
      });
      await sameApp('after CSS change');
      // Locate sidebar session from the component tree (full app stays mounted).
      await clickAllComponent('sidebar.session');
      await until('sidebar.session selected from tree', async () => (await inspectorCode()) === 'sidebar.session', 4000);
      assert.equal(await inside(`!!document.querySelector('.sidebar .thread-item') && !!document.querySelector('.thread-content') && !!document.querySelector('.composer-input')`), true);
      assert.equal(await inside(`document.querySelector('.thread-item.active .thread-item-title')?.textContent?.trim() || ''`), activeSession, 'locating a session must not switch active session');
      await clickTop('=交互');
      await until('back in interact mode', async () => await js(`[...document.querySelectorAll('[aria-label="画布模式"] button')].some(b => b.textContent.includes('交互') && b.getAttribute('data-state') === 'on')`), 4000);
      await sameApp('after returning to interact');
      const retained = await inside(`(() => {
        const header = window.__e07Target;
        const body = header?.closest('.tool-row')?.querySelector('.tool-row-body');
        const scroll = [...document.querySelectorAll('.thread-scroll,.thread-content')].find(node => node.scrollHeight > node.clientHeight + 20);
        return { expanded: header?.isConnected && header.getAttribute('aria-expanded') === 'true' && body && !body.hidden && body.getBoundingClientRect().height > 1,
          draft: document.querySelector('.composer-input').textContent.includes('E07 unsent draft'), scrollTop: scroll.scrollTop,
          user: document.querySelectorAll('.message-row.user').length, session: document.querySelector('.thread-item.active .thread-item-title')?.textContent?.trim() || '' };
      })()`);
      assert.equal(retained.expanded, true, 'Bash tool must stay expanded');
      assert.equal(retained.draft, true, 'unsent composer draft must survive');
      assert.ok(Math.abs(retained.scrollTop - scrollSet.top) <= 2, `conversation scroll must survive (${retained.scrollTop} vs ${scrollSet.top})`);
      assert.equal(retained.user, userRowsBefore, 'no real chat message may be sent');
      assert.ok(activeSession.length > 0, 'active session label must be observable');
      assert.equal(retained.session, activeSession);
      // Editing shortcuts undo/redo keep the final state.
      await keyTop('z', { ctrlKey: true });
      await waitDraft('undo removes background edit', draft => !draft.components.some(item => item.id === 'chat.tool' && item.styles?.['background-color'] === '#123456'), 4000);
      await clickTop('=协作');
      await clickTop('=存为候选');
      await keyTop('y', { ctrlKey: true });
      await waitDraft('redo restores background edit', draft => draft.components.some(item => item.id === 'chat.tool' && item.styles?.['background-color'] === '#123456'), 4000);
      await until('Bash background restored after redo', async () => (await inside(`[...document.querySelectorAll('.tool-row[data-tool-kind="bash"]')].every(el => getComputedStyle(el).backgroundColor === 'rgb(18, 52, 86)')`)), 5000);
      await sameApp('after undo/redo');
      await check('E18 candidate styles switch in place without rewriting draft or simulated state', async () => {
        await clickTop('=存为候选');
        const before = read();
        const snapshot = () => inside(`({ width:innerWidth, height:innerHeight, expanded:window.__e07Target.getAttribute('aria-expanded'),
          input:document.querySelector('.composer-input').textContent, session:document.querySelector('.thread-item.active').textContent,
          top:[...document.querySelectorAll('.thread-scroll,.thread-content')].find(node => node.scrollHeight > node.clientHeight + 20).scrollTop })`);
        const initial = await snapshot();
        const edited = () => inside(`getComputedStyle(document.querySelector('.tool-row[data-tool-kind="bash"]')).backgroundColor === 'rgb(18, 52, 86)'`);
        await press('对比 候选 A');
        await until('candidate A rendered', async () => !(await edited()));
        assert.deepEqual(await snapshot(), initial);
        await press('对比 候选 B');
        await until('candidate B rendered', edited);
        assert.deepEqual(await snapshot(), initial);
        await inside(`window.__e07Target.click(); true`);
        await until('interactive candidate folds tool', async () => (await snapshot()).expanded === 'false');
        await press('返回草稿');
        assert.equal((await snapshot()).expanded, 'false');
        await sameApp('after candidate comparison');
        assert.deepEqual(read().draft, before.draft);
        assert.equal(read().revision, before.revision);
        await clickTop('=属性');
      });
      console.log('EVIDENCE E07 retained', retained, 'scroll', scrollSet);
    });

    await check('E07 temporary Shift switch and repeated mode toggles do not rebuild app', async () => {
      await resetApp();
      await clickTop('=设计').catch(() => {});
      await until('temporary-switch base mode design', async () => await js(`[...document.querySelectorAll('[aria-label="画布模式"] button')].some(b => b.textContent.includes('设计') && b.getAttribute('data-state') === 'on')`), 4000);
      await pause(200);
      await inside(`window.__modeMarker = document.querySelector('.sidebar'); true`);
      const topBefore = await js(`window.__modeFrame = document.querySelector('iframe'); Boolean(window.__modeFrame)`);
      assert.equal(topBefore, true);
      await inside(`(() => { const elements = [...document.querySelectorAll('.tool-row[data-tool-kind="bash"] .tool-row-header')];
        window.__shiftTarget = elements.find(node => { const rect = node.getBoundingClientRect(); if (rect.width < 1 || rect.height < 1) return false;
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2); return hit && (hit === node || node.contains(hit)); });
        if (!window.__shiftTarget) throw Error('No visible Bash header'); return true; })()`);
      const before = await inside(`window.__shiftTarget.getAttribute('aria-expanded')`);
      await frameKey('Shift', { code: 'ShiftLeft' });
      await frameClickMarker('__shiftTarget');
      const during = await inside(`window.__shiftTarget.getAttribute('aria-expanded')`);
      await frameKey('Shift', { code: 'ShiftLeft' }, 'keyup');
      assert.notEqual(during, before, 'holding Shift in design mode must temporarily allow normal interaction');
      assert.equal(await js(`[...document.querySelectorAll('[aria-label="画布模式"] button')].some(b => b.textContent.includes('设计') && b.getAttribute('data-state') === 'on')`), true,
        'temporary Shift switch must not change persistent mode');
      for (let index = 0; index < 4; index += 1) {
        await clickTop(index % 2 === 0 ? '=交互' : '=设计');
        await pause(180);
        assert.equal(await js(`window.__modeFrame === document.querySelector('iframe')`), true, 'iframe must stay mounted across mode toggles');
        assert.equal(await inside(`window.__modeMarker === document.querySelector('.sidebar') && window.__modeMarker.isConnected`), true, 'host app must not rebuild across mode toggles');
      }
      await clickTop('=设计');
      assert.equal(await inside(`!!document.querySelector('.app-shell') && !!document.querySelector('.composer-input')`), true);
    });

    await check('E07 sustained input stress data', async () => {
      await resetApp();
      await clickTop('=交互');
      await frameClick('.composer-input');
      await clearMetrics();
      const suffix = ' continuous-input-0123456789'.repeat(3);
      const chunks = Array.from({ length: 70 }, (_, index) => suffix.slice(index % 10, (index % 10) + 6));
      const expected = chunks.join('');
      const started = Date.now();
      const result = await inside(`(async (chunks) => {
        const input = document.querySelector('.composer-input');
        input.focus();
        let ok = 0, first = performance.now();
        for (let i = 0; i < chunks.length; i += 1) {
          if (document.execCommand('insertText', false, chunks[i])) ok += 1;
          await new Promise(resolve => setTimeout(resolve, 12));
        }
        return { ok, elapsed: performance.now() - first, text: input.textContent };
      })(${JSON.stringify(chunks)})`, 15000);
      const wall = Date.now() - started;
      assert.equal(result.ok, chunks.length, 'every sustained input chunk must be accepted');
      assert.equal(result.text.endsWith(expected), true, 'sustained input must be retained without dropping characters');
      await pause(420);
      const captured = (await metrics()).filter(item => item && item.name === 'input');
      const stats = summarize(captured.map(item => item.ms));
      console.log('EVIDENCE sustained input', { chunks: chunks.length, chars: expected.length, wallMs: wall, compositorMs: Math.round(result.elapsed), metrics: stats });
      assert.ok(captured.length > 0, 'host iframe must report input frame metrics');
    });

    await check('E07 CSS stress data: repeated style writes keep app instance and final computed style', async () => {
      await resetApp();
      await clickTop('=设计');
      await selectBashTool();
      await ensureSection('填充、背景与圆角');
      await inside(`window.__cssMarker = document.querySelector('.sidebar'); true`);
      await clearMetrics();
      const values = Array.from({ length: 32 }, (_, index) => `#${(0x112233 + index * 0x010203).toString(16).padStart(6, '0').slice(-6)}`);
      values[values.length - 1] = '#123456';
      const started = Date.now();
      const elapsed = await js(`(async (values) => {
        const input = document.querySelector('[aria-label="background-color"]');
        if (!input) throw Error('Missing background-color input');
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        const first = performance.now();
        for (const value of values) {
          input.focus();
          set.call(input, value);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          await new Promise(resolve => setTimeout(resolve, 0));
          input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
          await new Promise(resolve => setTimeout(resolve, 32));
        }
        return performance.now() - first;
      })(${JSON.stringify(values)})`, 15000);
      const wall = Date.now() - started;
      await waitDraft('last CSS stress value stored', draft => draft.components?.some(item => item.id === 'chat.tool' && item.styles?.['background-color'] === '#123456'), 6000);
      await until('final CSS stress value rendered in live host', async () => await inside(`[...document.querySelectorAll('.tool-row[data-tool-kind="bash"]')].some(el => getComputedStyle(el).backgroundColor === 'rgb(18, 52, 86)')`), 6000);
      await pause(180);
      const all = await metrics();
      const cssMetrics = all.filter(item => item && item.name === 'css');
      const treeMetrics = all.filter(item => item && item.name === 'tree');
      const cssStats = summarize(cssMetrics.map(item => item.ms));
      const treeStats = summarize(treeMetrics.map(item => item.ms));
      const domNodes = await inside(`document.querySelectorAll('*').length`);
      const nodes = Math.max(domNodes, await js(`window.__canvasTreeCount || 0`));
      assert.equal(await inside(`window.__cssMarker === document.querySelector('.sidebar') && window.__cssMarker.isConnected`), true, 'CSS stress must not rebuild app');
      assert.equal(await inside(`document.querySelector('.app-shell') && document.querySelector('.composer-input') ? true : false`), true);
      assert.ok(cssMetrics.length > 0, 'host canvas must report CSS frame metrics during stress');
      assert.ok(domNodes > 100, 'host canvas tree must stay live during CSS stress');
      console.log('EVIDENCE CSS stress', { updates: values.length, wallMs: wall, scriptMs: Math.round(elapsed), css: cssStats, domNodes, treeRows: await js(`window.__canvasTreeCount || 0`) });
    });

    /* ---------------------------------------------------------------- E08 */
    await check('E08 preset sizes reflow, zoom does not reflow, custom size and drag edge resize', async () => {
      await resetApp();
      await clickTop('=设计');
      const options = await js(`[...document.querySelector('select[aria-label="虚拟视口"]').options].map(option => ({ value: option.value, text: option.textContent }))`);
      for (const [value, text] of [['standard', '1280'], ['wide', '1440'], ['large', '1920'], ['qhd', '2560']]) {
        assert.ok(options.some(option => option.value === value), 'missing required size preset ' + value);
        await selectTop('select[aria-label="虚拟视口"]', value);
        const expected = value === 'standard' ? [1280, 800] : value === 'wide' ? [1440, 900] : value === 'large' ? [1920, 1080] : [2560, 1440];
        await until('preset ' + value + ' applied', async () => {
          const geo = await iframeGeo();
          const inner = await inside(`({ w: innerWidth, h: innerHeight })`);
          return geo.width === expected[0] && geo.height === expected[1] && inner.w === expected[0] && inner.h === expected[1];
        }, 5000);
        const pane = await inside(`document.querySelector('.main-pane')?.getBoundingClientRect().width || 0`);
        if (value === 'standard') globalThis.__standardPane = pane;
        if (value === 'large') assert.ok(pane > globalThis.__standardPane + 50, 'changing viewport size must reflow host layout');
      }
      await selectTop('select[aria-label="虚拟视口"]', 'standard');
      await until('standard preset restored', async () => (await iframeGeo()).width === 1280);
      const layoutBeforeZoom = await inside(`(() => {
        const pick = ['.sidebar', '.main-pane', '.thread-content', '.composer-shell'];
        const out = { innerWidth, innerHeight };
        for (const selector of pick) { const el = document.querySelector(selector); out[selector] = el ? el.getBoundingClientRect().toJSON() : null; }
        return out;
      })()`);
      const beforeZoom = await iframeGeo();
      await press('放大');
      await until('zoom factor increased', async () => (await iframeGeo()).scale > beforeZoom.scale + 0.01, 3000);
      const afterZoom = await iframeGeo();
      const layoutAfterZoom = await inside(`(() => {
        const pick = ['.sidebar', '.main-pane', '.thread-content', '.composer-shell'];
        const out = { innerWidth, innerHeight };
        for (const selector of pick) { const el = document.querySelector(selector); out[selector] = el ? el.getBoundingClientRect().toJSON() : null; }
        return out;
      })()`);
      assert.deepEqual(layoutAfterZoom, layoutBeforeZoom, 'zoom must not reflow host DOM layout');
      assert.equal(afterZoom.width, 1280);
      assert.equal(afterZoom.scale > beforeZoom.scale, true);
      await press('缩小');
      await until('zoom factor decreased', async () => (await iframeGeo()).scale <= beforeZoom.scale + 0.001, 3000);
      await clickTop('button[title^="原始尺寸"]');
      await until('original size zoom 1', async () => Math.abs((await iframeGeo()).scale - 1) < 0.002, 3000);
      // custom size
      await fillCommit(label('视口宽'), '1000');
      await fillCommit(label('视口高'), '700');
      await until('custom viewport 1000x700', async () => {
        const geo = await iframeGeo(); const inner = await inside(`({ w: innerWidth, h: innerHeight })`);
        return geo.width === 1000 && geo.height === 700 && inner.w === 1000 && inner.h === 700;
      }, 4000);
      // drag edge resize at zoom 1 with a viewport small enough to expose the handle in the stage
      await fillCommit(label('视口宽'), '700');
      await fillCommit(label('视口高'), '500');
      await until('drag base viewport 700x500', async () => (await iframeGeo()).width === 700 && (await iframeGeo()).height === 500, 4000);
      const beforeDrag = await iframeGeo();
      const beforePane = await inside(`document.querySelector('.main-pane').getBoundingClientRect().width`);
      const handle = await js(`(() => { const el = document.querySelector('.live-resize'); if (!el) throw Error('Missing resize handle'); const rect = el.getBoundingClientRect(); return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }; })()`);
      await cdpInput('Input.dispatchMouseEvent', { type: 'mouseMoved', x: handle.x, y: handle.y });
      await cdpInput('Input.dispatchMouseEvent', { type: 'mousePressed', x: handle.x, y: handle.y, button: 'left', buttons: 1, clickCount: 1 });
      for (const step of [0.35, 0.7, 1]) {
        await cdpInput('Input.dispatchMouseEvent', { type: 'mouseMoved', x: handle.x + 40 * step, y: handle.y + 30 * step, button: 'left', buttons: 1 });
        await pause(35);
      }
      await cdpInput('Input.dispatchMouseEvent', { type: 'mouseReleased', x: handle.x + 40, y: handle.y + 30, button: 'left', buttons: 0, clickCount: 1 });
      await pause(180);
      await until('edge drag resizes viewport', async () => {
        const geo = await iframeGeo(); const inner = await inside(`({ w: innerWidth, h: innerHeight })`);
        return geo.width === 780 && geo.height === 560 && inner.w === geo.width && inner.h === geo.height;
      }, 4000);
      const afterDrag = await iframeGeo();
      const afterPane = await inside(`document.querySelector('.main-pane').getBoundingClientRect().width`);
      assert.ok(afterPane > beforePane + 20, 'size change by edge drag must reflow host layout');
      assert.equal(afterDrag.width, beforeDrag.width + 80);
      assert.equal(afterDrag.height, beforeDrag.height + 60);
      await selectTop('select[aria-label="虚拟视口"]', 'standard');
      await until('standard restored after drag', async () => (await iframeGeo()).width === 1280);
    });

    await check('E08 anchor zoom, pan (middle/space), fit/original keys and edge overlay hit accuracy', async () => {
      await resetApp();
      await clickTop('=设计');
      await selectTop('select[aria-label="虚拟视口"]', 'standard');
      await until('standard ready', async () => (await iframeGeo()).width === 1280);
      await clickTop('button[title^="适配"]');
      await pause(180);
      const before = await iframeGeo();
      const anchor = { x: 420, y: 300 };
      const anchorBefore = { x: before.left + anchor.x * before.scale, y: before.top + anchor.y * before.scale };
      await inside(`window.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -120, clientX: ${anchor.x}, clientY: ${anchor.y} }))`);
      await until('ctrl wheel zooms in', async () => (await iframeGeo()).scale > before.scale + 0.01, 3000);
      const after = await iframeGeo();
      const anchorAfter = { x: after.left + anchor.x * after.scale, y: after.top + anchor.y * after.scale };
      assert.ok(Math.abs(anchorAfter.x - anchorBefore.x) <= 1.5 && Math.abs(anchorAfter.y - anchorBefore.y) <= 1.5,
        `zoom must keep pointer anchor (${anchorBefore.x.toFixed(2)},${anchorBefore.y.toFixed(2)}) -> (${anchorAfter.x.toFixed(2)},${anchorAfter.y.toFixed(2)})`);
      await frameKey('1', { ctrlKey: true });
      await until('Ctrl+1 sets original size', async () => Math.abs((await iframeGeo()).scale - 1) < 0.003, 3000);
      await frameKey('0', { ctrlKey: true });
      await until('Ctrl+0 fits viewport', async () => Math.abs((await iframeGeo()).scale - before.scale) < 0.01, 3000);
      // Pan at 1:1 original size so movement is unambiguous.
      await frameKey('1', { ctrlKey: true });
      await until('zoom 1 before pan', async () => Math.abs((await iframeGeo()).scale - 1) < 0.003);
      const panStart = await iframeGeo();
      const cxp = panStart.left + 500, cyp = panStart.top + 500;
      await cdpInput('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cxp, y: cyp });
      await cdpInput('Input.dispatchMouseEvent', { type: 'mousePressed', x: cxp, y: cyp, button: 'middle', buttons: 4, clickCount: 1 });
      await cdpInput('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cxp + 40, y: cyp + 25, button: 'middle', buttons: 4 });
      await cdpInput('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cxp + 40, y: cyp + 25, button: 'middle', buttons: 0, clickCount: 1 });
      await until('middle-button pan moves viewport', async () => {
        const geo = await iframeGeo(); return Math.abs((geo.left - panStart.left) - 40) <= 2 && Math.abs((geo.top - panStart.top) - 25) <= 2;
      }, 3000);
      // Space drag pan.
      await frameKey(' ', { code: 'Space' });
      const spaceStart = await iframeGeo();
      const sx = spaceStart.left + 480, sy = spaceStart.top + 420;
      await cdpInput('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sx, y: sy });
      await cdpInput('Input.dispatchMouseEvent', { type: 'mousePressed', x: sx, y: sy, button: 'left', buttons: 1, clickCount: 1 });
      await cdpInput('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sx - 30, y: sy + 20, button: 'left', buttons: 1 });
      await cdpInput('Input.dispatchMouseEvent', { type: 'mouseReleased', x: sx - 30, y: sy + 20, button: 'left', buttons: 0, clickCount: 1 });
      await frameKey(' ', { code: 'Space' }, 'keyup');
      await until('space drag pans viewport', async () => {
        const geo = await iframeGeo(); return Math.abs((geo.left - spaceStart.left) + 30) <= 2 && Math.abs((geo.top - spaceStart.top) - 20) <= 2;
      }, 3000);
      await frameKey('0', { ctrlKey: true });
      await until('fit before edge hit checks', async () => Math.abs((await iframeGeo()).scale - before.scale) < 0.01);
      await clickTop('=交互');
      await frameClick('.composer-input');
      await inside(`document.execCommand('insertText', false, 'edge hit test')`);
      await waitHost('draft enables send control', `document.querySelector('.composer-input').textContent.includes('edge hit test') && !document.querySelector('.send-btn').disabled`);
      await clickTop('=设计');
      await pause(160);
      // Edge element hover + selection hit accuracy.
      const edge = await inside(`(() => { const el = document.querySelector('.send-btn'); if (!el) throw Error('No send button'); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, rect: r.toJSON() }; })()`);
      await frameHover('.send-btn');
      await waitTop('hover target appears', `!!document.querySelector('.live-target.hover')`);
      const expected = await js(`(() => { const f = document.querySelector('iframe[title="PadDesk 模拟应用"]'); const r = f.getBoundingClientRect(); const scale = r.width / f.width; return { left: r.left + ${edge.rect.left} * scale, top: r.top + ${edge.rect.top} * scale, width: ${edge.rect.width} * scale, height: ${edge.rect.height} * scale }; })()`);
      const hoverRect = await js(`document.querySelector('.live-target.hover').getBoundingClientRect().toJSON()`);
      assert.ok(Math.abs(hoverRect.left - expected.left) <= 2 && Math.abs(hoverRect.top - expected.top) <= 2 &&
        Math.abs(hoverRect.width - expected.width) <= 2 && Math.abs(hoverRect.height - expected.height) <= 2, 'hover overlay must match edge element geometry');
      await frameClick('.send-btn');
      await until('edge element selected', async () => (await inspectorCode()) === 'composer.send', 4000);
      const picked = await js(`document.querySelector('.live-stage > div:last-child')?.innerText || ''`);
      assert.match(picked, /\.send-btn/);
      const targetRect = await js(`document.querySelector('.live-target:not(.hover)')?.getBoundingClientRect().toJSON()`);
      const stage = await js(`document.querySelector('.v2-dot-grid').getBoundingClientRect().toJSON()`);
      assert.ok(targetRect && targetRect.width > 4 && targetRect.height > 4);
      assert.ok(targetRect.left >= stage.left - 1 && targetRect.right <= stage.right + 1 && targetRect.top >= stage.top - 1 && targetRect.bottom <= stage.bottom + 1,
        'edge selection overlay must stay visible inside canvas stage');
      await frameKey('Escape', { code: 'Escape' });
      await until('Esc clears selection', async () => (await inspectorCode()) === '', 4000);
      console.log('EVIDENCE E08', { fitScale: before.scale, anchorDelta: [anchorAfter.x - anchorBefore.x, anchorAfter.y - anchorBefore.y], edgeRect: targetRect });
    });

    /* ---------------------------------------------------------------- E09 */
    await check('E09 dual trees locate visible, offscreen, collapsed and missing targets with real expansion', async () => {
      await resetApp();
      await clickTop('=设计');
      await clickTop('=当前界面');
      // visible target in current tree
      await js(`(() => { const button = document.querySelector('aside button[title="composer.input"]'); if (!button) throw Error('Current tree missing composer.input'); button.click(); return true; })()`);
      await until('visible tree target selected', async () => (await inspectorCode()) === 'composer.input', 4000);
      await clickAllComponent('code');
      await until('offscreen code target scrolled into view', async () => {
        const state = await inside(`(() => {
          const code = document.querySelector('.code-block'); const scroll = [...document.querySelectorAll('.thread-scroll,.thread-content')].find(node => node.scrollHeight > node.clientHeight + 20);
          if (!code || !scroll) return null; const a = code.getBoundingClientRect(), b = scroll.getBoundingClientRect();
          return { visible: a.top < b.bottom && a.bottom > b.top, scrollTop: scroll.scrollTop };
        })()`);
        return state && state.visible && state.scrollTop > 5 && (await inspectorCode()) === 'code';
      }, 5000);
      assert.equal(await inside(`!!document.querySelector('.sidebar') && !!document.querySelector('.thread-content') && !!document.querySelector('.composer-input')`), true,
        'locating a component must never swap the full app for an isolated view');
      // Collapse first tool row, then locate collapsed chat.tool.content.
      await resetApp();
      await clickTop('=设计');
      const bodyCount = await inside(`document.querySelectorAll('.tool-row-body').length`);
      if (bodyCount > 0) {
        await clickTop('=交互');
        await inside(`(() => { const header = document.querySelector('.tool-row-header'); if (header?.getAttribute('aria-expanded') === 'true') header.click(); return true; })()`);
        await pause(250);
        await clickTop('=设计');
      }
      const beforeExpand = await inside(`document.querySelectorAll('.tool-row-body').length`);
      await clickAllComponent('chat.tool.content');
      await until('collapsed tool body actually expanded and selected', async () => {
        const state = await inside(`(() => { const body = document.querySelector('.tool-row-body'); if (!body) return null;
          return { visible: !body.hidden && body.getBoundingClientRect().height > 1, count: document.querySelectorAll('.tool-row-body').length }; })()`);
        return state && state.count > beforeExpand && state.visible && (await inspectorCode()) === 'chat.tool.content';
      }, 5000);
      assert.equal(await inside(`!!document.querySelector('.app-shell') && !!document.querySelector('.sidebar') && !!document.querySelector('.thread-content')`), true);
      // Missing target: reject navigation keeps session, accept switches page then locates.
      await resetApp();
      await clickTop('=设计');
      const sessionBefore = await inside(`document.querySelector('.thread-item.active .thread-item-title')?.textContent?.trim() || ''`);
      await clickAllComponent('workspace');
      await until('missing prompt appears', async () => await js(`!!document.querySelector('.live-prompt[role=dialog]') && document.querySelector('.live-prompt').textContent.includes('当前页面没有该组件')`), 4000);
      await clickTop('=留在这里');
      await until('reject hides prompt', async () => await js(`!document.querySelector('.live-prompt[role=dialog]')`), 3000);
      assert.equal(await inside(`!!document.querySelector('.work-panel')`), false, 'rejecting navigation keeps page');
      assert.equal(await inside(`document.querySelector('.thread-item.active .thread-item-title')?.textContent?.trim() || ''`), sessionBefore);
      await clickAllComponent('workspace');
      await until('missing prompt appears again', async () => await js(`!!document.querySelector('.live-prompt[role=dialog]')`), 4000);
      await clickTop('=切换');
      await until('accepted navigation locates workspace', async () => {
        return await inside(`!!document.querySelector('.work-panel') && document.querySelector('.work-panel').getBoundingClientRect().width > 10`) &&
          (await inspectorCode()) === 'workspace';
      }, 6000);
      assert.equal(await inside(`document.querySelector('.thread-item.active .thread-item-title')?.textContent?.trim() || ''`), sessionBefore, 'accepting page switch keeps active session');
      console.log('EVIDENCE E09', { beforeExpand, sessionBefore });
      await resetApp();
    });

    await check('E10 kind scope, locked states, pseudo-element and portable CSS', async () => {
      await resetApp(); await clickTop('=设计'); await selectBashTool();
      const fill = async value => { await ensureSection('填充、背景与圆角'); await fillCommit(label('background-color'), value); };
      await fill('#123456');
      await clickTop('=全部类型'); await fill('#234567');
      await waitDraft('independent generic and Bash scopes', d => ['bash', undefined].every((kind, i) => d.components.some(r =>
        r.id === 'chat.tool' && r.kind === kind && r.styles['background-color'] === ['#123456','#234567'][i])));
      await until('generic reaches Read but not Bash', () => inside(`['bash','read'].every((kind,i)=>getComputedStyle(document.querySelector('.tool-row[data-tool-kind='+kind+']')).backgroundColor===['rgb(18, 52, 86)','rgb(35, 69, 103)'][i])`));
      await clickTop('=仅 bash');
      assert.equal(await js(`document.querySelector('[aria-label="background-color"]').value`), '#123456');
      for (const state of ['hover','focus']) await clickTop(`button[title="叠加状态 ${state}"]`);
      await until('hover + focus locked', () => inside(`!!document.querySelector('.tool-row[data-tool-kind=bash][data-preview-hover][data-preview-focus]')`));
      await clickTop('=::before'); await fill('#456789');
      const draft = await waitDraft('Bash pseudo style saved', d => d.components.some(r => r.id === 'chat.tool::before' && r.kind === 'bash' && r.states.length === 2));
      const css = compile(draft).css;
      assert.match(css, /data-tool-kind="bash"[^{}]*:hover:focus-within::before/);
      assert.doesNotMatch(css, /data-preview-|data-message-id|data-simulation-|pi-theme-canvas:/);
      await clickTop('=元素'); await clickTop('button[title="取消 hover"]'); await clickTop('button[title="取消 focus"]');
      await until('lock removed', () => inside(`!document.querySelector('[data-preview-hover],[data-preview-focus]')`));
    });
    await check('E10 Alt parent, Ctrl multiselect, deep DOM selection and fragility hint', async () => {
      await resetApp(); await clickTop('=设计'); await clickTop('button[title="适配 Ctrl+0"]');
      await frameClick('.thread-item-title');
      const child = await inspectorCode();
      assert.equal(child, 'sidebar.session.title');
      await frameClick('.thread-item-title', { modifiers: 1 });
      assert.notEqual(await inspectorCode(), child);
      await frameClick('.composer-input', { modifiers: 2 });
      await until('Ctrl adds a second selection', () => js(`document.querySelector('[aria-label="检查器"]').innerText.includes('2 个选中')`));
      const local = await frameClickVisible('.message-row.assistant .prose-chat p, .message-row.assistant .prose-chat li, .message-row.user .message-user-text');
      const geo = await iframeGeo();
      const x = geo.left + local.x * geo.scale, y = geo.top + local.y * geo.scale;
      for (const type of ['mousePressed','mouseReleased']) {
        await cdpInput('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 2 });
      }
      await until('deep child has a portable selector and warning', async () => (await inspectorCode()).startsWith('dom:') && await js(`document.querySelector('[aria-label="检查器"]').innerText.includes('脆弱')`), 3000);
    });

    /* ---------------------------------------------------------------- E11 */
    await check('E11 drag spacing, border, radius, effects and inspect conflict/override/source jump', async () => {
      await resetApp();
      await clickTop('=设计');
      await selectBashTool();
      await ensureSection('间距');
      // spacing: padding top drag
      const padBefore = await js(`document.querySelector('[aria-label="padding top"]')?.value`);
      await dragScrub('padding top 拖动调整', 8);
      const padAfter = await js(`document.querySelector('[aria-label="padding top"]')?.value`);
      assert.notEqual(padAfter, padBefore, 'dragging padding must change value');
      assert.match(padAfter, /px$/);
      await waitDraft('padding changed in draft', draft => draft.components?.some(rule => rule.id === 'chat.tool' && String(rule.styles?.padding || '').includes(padAfter)), 5000);
      await until('padding computed value reached host', async () => {
        const computed = await hostComputed('.tool-row[data-tool-kind="bash"]', ['padding-top']);
        return computed['padding-top'] === padAfter;
      }, 5000);
      // border: set border-style solid then drag border-width
      await ensureSection('填充、背景与圆角');
      await fillCommit(label('border-style'), 'solid');
      await dragScrub('border-width 拖动调整', 3);
      const borderAfter = await js(`document.querySelector('[aria-label="border-width"]')?.value`);
      assert.equal(borderAfter, '3px');
      await waitDraft('border-width stored', draft => draft.components?.some(rule => rule.id === 'chat.tool' && rule.styles?.['border-width'] === '3px'), 5000);
      await until('border computed style reached host', async () => {
        const style = await hostComputed('.tool-row[data-tool-kind="bash"]', ['border-top-width', 'border-top-style']);
        return style['border-top-width'] === '3px' && style['border-top-style'] === 'solid';
      }, 5000);
      // border-radius drag (overrides shared inset)
      await dragScrub('border-radius 拖动调整', 6);
      const radiusAfter = await js(`document.querySelector('[aria-label="border-radius"]')?.value`);
      assert.match(radiusAfter, /^\d+px$/);
      await waitDraft('border-radius local declaration stored', draft => draft.components?.some(rule => rule.id === 'chat.tool' && /^\d+px/.test(rule.styles?.['border-radius'] || '')), 5000);
      await until('border-radius computed style reached host', async () => {
        const style = await hostComputed('.tool-row[data-tool-kind="bash"]', ['border-top-left-radius']);
        return style['border-top-left-radius'] === radiusAfter;
      }, 5000);
      // effects: box-shadow add + drag blur
      await ensureSection('阴影与效果');
      const shadowToggle = await js(`(() => { const button = document.querySelector('[aria-label="编辑 box-shadow 参数"]'); if (!button) return false; if (button.getAttribute('aria-expanded') !== 'true') button.click(); return true; })()`);
      assert.equal(shadowToggle, true, 'box-shadow parameter editor must be reachable');
      await pause(120);
      await clickTop('=添加阴影');
      await waitDraft('box-shadow declaration stored', draft => draft.components?.some(rule => rule.id === 'chat.tool' && /8px|12px/.test(rule.styles?.['box-shadow'] || '')), 5000);
      await dragScrub('阴影 1 模糊 拖动调整', 4);
      const shadowValue = read().draft.components.find(rule => rule.id === 'chat.tool' && rule.kind === 'bash' && !rule.states?.length)?.styles?.['box-shadow'] || '';
      assert.match(shadowValue, /12px/, 'dragging shadow blur should update to 12px: ' + shadowValue);
      await until('box-shadow computed style reached host', async () => {
        const computed = await hostComputed('.tool-row[data-tool-kind="bash"]', ['box-shadow']);
        return computed['box-shadow'].includes('12px');
      }, 5000);
      // create a higher-priority conflicting rule through the source editor
      await press('代码');
      await until('code editor mounted', async () => await js(`!!document.querySelector('.cm-content')`), 5000);
      await press('新建 CSS 文件');
      await setInputValue(label('新文件名'), 'probe.css');
      await press('确认新建');
      await until('new file active and editor focused', async () => await js(`!!document.querySelector('.cm-content')`), 4000);
      await js(`document.querySelector('.cm-content').focus(); true`);
      await pause(120);
      await wc.insertText('.tool-row{background-color:#654321 !important}');
      await waitDraft('probe.css saved in draft', draft => String(draft.files?.['probe.css'] || '').includes('#654321'), 5000);
      await until('conflicting computed color reached host', async () => await inside(`[...document.querySelectorAll('.tool-row[data-tool-kind="bash"]')].some(el => getComputedStyle(el).backgroundColor === 'rgb(101, 67, 33)')`), 5000);
      await press('属性');
      await pause(200);
      await until('inspector shows declaration/computed mismatch', async () => {
        const text = await js(`document.querySelector('[data-property="background-color"]')?.innerText || ''`);
        return text.includes('#123456') && text.includes('rgb(101, 67, 33)') && text.includes('未保存') === false;
      }, 6000);
      const rowText = await js(`document.querySelector('[data-property="background-color"]')?.innerText || ''`);
      assert.match(rowText, /声明/);
      assert.match(rowText, /计算值/);
      await clickTop('[aria-label="background-color 声明来源与优先级"]');
      await until('declaration sources detail visible', async () => await js(`!!document.querySelector('[aria-label="background-color 声明来源"]')`), 3000);
      const detailText = await js(`document.querySelector('[aria-label="background-color 声明来源"]').innerText`);
      assert.match(detailText, /组件自身/);
      assert.match(detailText, /#123456/);
      assert.match(detailText, /rgb\(101, 67, 33\)/);
      await clickTop('=在源码中打开');
      await until('source jump opens code tab', async () => await js(`document.querySelector('[role=tab][aria-label="代码"]')?.getAttribute('aria-selected') === 'true' && !!document.querySelector('.cm-content')`), 4000);
      const codeState = await js(`({ activeFile: [...document.querySelectorAll('[aria-label="检查器"] button')].find(b => b.textContent.includes('probe.css'))?.className || '', footer: document.querySelector('footer')?.innerText || '' })`);
      assert.ok(await js(`[...document.querySelectorAll('[aria-label="检查器"] button')].some(b => b.textContent.includes('probe.css'))`), 'source jump should open the file containing selector');
      await press('属性');
      await pause(180);
      await waitTop('override button visible', `!!document.querySelector('[data-property="background-color"]') && document.querySelector('[data-property="background-color"]').textContent.includes('新建覆盖')`);
      const override = await js(`(() => { const row = document.querySelector('[data-property="background-color"]'); const button = [...row.querySelectorAll('button')].find(b => b.textContent.trim() === '新建覆盖'); if (!button) return false; button.click(); return true; })()`);
      assert.equal(override, true);
      await waitDraft('override writes computed color with !important', draft => draft.components?.some(rule => rule.id === 'chat.tool' && rule.styles?.['background-color'] === 'rgb(101, 67, 33)' && (rule.important || []).includes('background-color')), 5000);
      await until('mismatch cleared after override', async () => !(await js(`document.querySelector('[data-property="background-color"]')?.textContent.includes('与计算值')`)), 4000);
      console.log('EVIDENCE E11', { padding: padAfter, border: borderAfter, radius: radiusAfter, shadow: shadowValue, detail: detailText.slice(0, 220), codeState });
    });

    /* ---------------------------------------------------------------- E23 */
    await require('./editor-values.cjs')({ check, js, inside, clickTop, press, fillCommit, label, waitDraft, read,
      resetApp, selectBashTool, ensureSection, paint, pause, until, keyTop, assert });

    await check('E23 responsive layout buckets across 599/600, 899/900, 1199/1200 in both directions; controls/CSS reachable and state preserved', async () => {
      await resetApp();
      await clickTop('=设计');
      await selectBashTool();
      await ensureSection('填充、背景与圆角');
      await fillCommit(label('background-color'), '#123456');
      await waitDraft('E23 starting style stored', draft => draft.components?.some(rule => rule.id === 'chat.tool' && rule.styles?.['background-color'] === '#123456'), 5000);
      const sequence = [599, 600, 599, 899, 900, 899, 1199, 1200, 1199, 900, 600, 599, 1200];
      const expectedBucket = width => width >= 1200 ? 'wide' : width >= 900 ? 'left-float' : width >= 600 ? 'both-float' : 'compact';
      const observed = [];
      await clickTop('button[title="适配 Ctrl+0"]');
      for (const width of sequence) {
        win.setContentSize(width, 800);
        await until('layout bucket at ' + width, async () => await js(`document.querySelector('.v2-workbench')?.getAttribute('data-v2-layout') === ${JSON.stringify(expectedBucket(width))} &&
          Math.abs(document.querySelector('.v2-workbench').getBoundingClientRect().width - ${width}) < 3`), 4000);
        await pause(140);
        const snapshot = await js(`(() => {
          const workbench = document.querySelector('.v2-workbench');
          const left = document.querySelector('.v2-workspace > aside:not([aria-label="检查器"])');
          const right = document.querySelector('.v2-workspace > aside[aria-label="检查器"]');
          const pos = el => { if (!el) return null; const cs = getComputedStyle(el); return { position: cs.position, display: cs.display, width: el.getBoundingClientRect().width }; };
          const vis = sel => { const el = [...document.querySelectorAll('[aria-label]')].find(e => e.getAttribute('aria-label') === sel); if (!el) return false;
            const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 1 && r.height > 1 && cs.display !== 'none' && cs.visibility !== 'hidden' && r.left >= -1 && r.right <= innerWidth + 1; };
          return { layout: workbench.getAttribute('data-v2-layout'), panel: workbench.getAttribute('data-v2-panel'),
            left: pos(left), right: pos(right),
            controls: Object.fromEntries(['撤销', '重做', '保存主题', '移出为独立窗口', '更多操作'].map(name => [name, vis(name)])),
            selected: [...document.querySelectorAll('[aria-label="检查器"] code')].some(el => el.textContent.trim() === 'chat.tool') };
        })()`);
        assert.equal(snapshot.layout, expectedBucket(width), 'bucket at ' + width);
        await until('fit stays reachable and unobscured at ' + width, () => js(`(() => {
          const fit = document.querySelector('button[aria-label="适配可见画布"]');
          if (!fit || fit.tabIndex < 0) return false;
          const r = fit.getBoundingClientRect();
          const viewport = document.querySelector('.live-viewport').getBoundingClientRect();
          const [left, right] = [...document.querySelectorAll('.v2-workspace > aside')].map(el => el.getBoundingClientRect());
          return fit.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) &&
            viewport.width > 0 && viewport.left >= left.right - 1 && viewport.right <= (right.width ? right.left : innerWidth) + 1;
        })()`), 3000);
        if (width >= 1200) {
          assert.ok(snapshot.left && snapshot.left.display !== 'none' && !['absolute', 'fixed'].includes(snapshot.left.position), 'wide: left must be stationary');
          assert.ok(snapshot.right && snapshot.right.display !== 'none' && !['absolute', 'fixed'].includes(snapshot.right.position), 'wide: right must be stationary');
        } else if (width >= 900) {
          assert.ok(snapshot.left && snapshot.left.display !== 'none' && ['absolute', 'fixed'].includes(snapshot.left.position), 'left-float: left must float');
          assert.ok(snapshot.right && snapshot.right.display !== 'none' && !['absolute', 'fixed'].includes(snapshot.right.position), 'left-float: right must stay stationary');
        } else if (width >= 600) {
          assert.ok(snapshot.left && snapshot.left.display !== 'none' && ['absolute', 'fixed'].includes(snapshot.left.position), 'both-float: left must float');
          assert.ok(snapshot.right && snapshot.right.display !== 'none' && ['absolute', 'fixed'].includes(snapshot.right.position), 'both-float: right must float');
        } else {
          assert.equal(snapshot.layout, 'compact');
          assert.equal(snapshot.left?.display, 'none', 'compact: left drawer closed until requested');
          assert.equal(snapshot.right?.display, 'none', 'compact: right drawer closed until requested');
          // verify mutually exclusive drawers and Esc close in compact mode
          const openLeft = await js(`(() => { const btn = [...document.querySelectorAll('[aria-label]')].find(e => e.getAttribute('aria-label') === '展开左栏' || e.getAttribute('aria-label') === '折叠左栏'); if (!btn) return null; btn.click(); return btn.getAttribute('aria-label'); })()`);
          assert.ok(openLeft, 'compact: left toggle control must exist');
          await until('compact left drawer visible', async () => await js(`document.querySelector('.v2-workbench').getAttribute('data-v2-panel') === 'left' && getComputedStyle(document.querySelector('.v2-workspace > aside:not([aria-label="检查器"])')).display !== 'none'`), 3000);
          await js(`(() => { const btn = [...document.querySelectorAll('[aria-label]')].find(e => e.getAttribute('aria-label') === '展开右栏' || e.getAttribute('aria-label') === '折叠右栏'); if (btn) btn.click(); return true; })()`);
          await until('compact right drawer replaces left', async () => await js(`document.querySelector('.v2-workbench').getAttribute('data-v2-panel') === 'right' && getComputedStyle(document.querySelector('.v2-workspace > aside:not([aria-label="检查器"])')).display === 'none' && getComputedStyle(document.querySelector('.v2-workspace > aside[aria-label="检查器"]')).display !== 'none'`), 3000);
          await keyTop('Escape', { code: 'Escape' });
          await until('compact drawer closes on Esc', async () => await js(`document.querySelector('.v2-workbench').getAttribute('data-v2-panel') === 'none'`), 3000);
        }
        for (const [name, visible] of Object.entries(snapshot.controls)) assert.equal(visible, true, `${name} must stay visible at ${width}px`);
        // advanced menu + native CSS reachable at every width
        await clickRealTop('@更多操作');
        await until('advanced menu open at ' + width, async () => await js(`[...document.querySelectorAll('[role=menuitem]')].some(item => item.textContent.includes('编辑原生 CSS'))`), 4000);
        const menuItems = await js(`[...document.querySelectorAll('[role=menuitem]')].map(item => item.textContent.trim())`);
        assert.ok(menuItems.some(text => text.includes('编辑原生 CSS')), 'advanced CSS entry missing at ' + width);
        const menuText = await js(`document.querySelector('[role=menu]')?.textContent || ''`);
        assert.match(menuText, /高级选项/);
        await js(`(() => { const item = [...document.querySelectorAll('[role=menuitem]')].find(item => item.textContent.includes('编辑原生 CSS')); if (!item) throw Error('native CSS action missing'); item.click(); return true; })()`);
        await until('native CSS editor reachable at ' + width, async () => await js(`!!document.querySelector('.cm-content')`), 4000);
        const codeVisible = await js(`(() => { const el = document.querySelector('.cm-content'); const r = el.getBoundingClientRect(); return r.width > 20 && r.height > 20; })()`);
        assert.equal(codeVisible, true, 'native CSS editor must be visible at ' + width);
        await press('属性').catch(async () => { await js(`(() => { const tab = [...document.querySelectorAll('[role=tab]')].find(el => el.getAttribute('aria-label') === '属性'); if (tab) tab.click(); return true; })()`); await paint(); });
        await until('returned to properties with selection intact', async () => (await inspectorCode()) === 'chat.tool' || await js(`!!document.querySelector('[data-property="background-color"]')`), 4000);
        observed.push({ width, layout: snapshot.layout, left: snapshot.left?.position, right: snapshot.right?.position });
      }
      const preserved = await js(`(() => {
        const code = [...document.querySelectorAll('[aria-label="检查器"] code')].some(el => el.textContent.trim() === 'chat.tool');
        const input = document.querySelector('[data-property="background-color"]');
        const row = document.querySelector('[aria-label="检查器"]');
        return { code, row: row?.textContent || '', project: true };
      })()`);
      assert.equal(preserved.code, true, 'selection must survive width round trips');
      assert.ok(read().draft.components?.some(rule => rule.id === 'chat.tool' && rule.styles?.['background-color'] === '#123456'), 'draft edit must survive width round trips');
      console.log('EVIDENCE E23', observed);
    });
    await check('E02 placement detach/redock uses view.setPlacement trusted clicks and view:placement events', async () => {
      placementCalls.length = 0;
      layoutCalls.length = 0;
      await resetApp();
      await clickRealTop('@移出为独立窗口');
      await until('detached placement applied', async () => await js(`!!document.querySelector('[aria-label="停靠回工作面板"]')`), 4000);
      assert.deepEqual(placementCalls, ['detached']);
      await clickRealTop('@停靠回工作面板');
      await until('docked placement applied', async () => await js(`!!document.querySelector('[aria-label="移出为独立窗口"]')`), 4000);
      assert.deepEqual(placementCalls, ['detached', 'docked']);
      assert.ok(!layoutCalls.includes('detach') && !layoutCalls.includes('redock'), 'detach/redock must not use view.setLayout');
    });


    await check('E20 sustained drag, AI burst, long transcript and inactive canvas release', async () => {
      await require('./editor-performance.cjs')({ wc, js, inside, resetApp, clickTop, selectBashTool, ensureSection,
        dragScrub, metrics, clearMetrics, summarize, read, ai, aiContext, until, pause, selectTop, activeCanvasId, assert });
    });
    await check('E15 explicit selection reference and scoped simulated dialog', async () => {
      await resetApp(); await clickTop('=交互');
      await inside(`document.querySelector('.composer-input').focus(); document.execCommand('insertText',false,'PRIVATE-E15')`);
      await clickTop('=设计'); await selectBashTool();
      await ensureSection('填充、背景与圆角');
      await fillCommit(label('background-color'), '#135724');
      await waitDraft('E15 synchronized edit', d => d.components.some(r => r.kind === 'bash' && r.styles?.['background-color'] === '#135724'));
      const before = read(), canvas = await activeCanvasId(id);
      await clickTop('=协作');
      assert.equal(suggestions.length, 0);
      const ctx = aiContext('e15');
      const attach = async count => {
        await clickTop('=附加到 AI 输入框并并排协作');
        await until('short suggestion', () => suggestions.length === count, 4000).catch(async error => {
          console.error(await js(`document.body.innerText.slice(-350)`)); throw error;
        });
        const key = suggestions.at(-1).match(/id="([^"]+)"/)[1];
        const result = await studio.toolDescriptors(manifest).find(t => t.name === 'theme_studio_inspect').execute({action:'context', id:key}, ctx);
        assert.doesNotMatch(JSON.stringify(result), /PRIVATE-E15/);
        return result;
      };
      const { attachment } = await attach(1);
      assert.equal(attachment.canvasId, canvas.canvasId);
      assert.equal(attachment.revision, before.revision);
      assert.equal(attachment.primary, 'chat.tool');
      assert.equal(attachment.selection[0].kind, 'bash');
      assert.equal(attachment.selection[0].styles['background-color'], '#135724');
      await js(`[...document.querySelectorAll('label')].find(el=>el.textContent.includes('局部截图')).click()`);
      await paint();
      const image = (await attach(2)).content[1];
      assert.equal(image.mimeType, 'image/webp');
      assert.equal(Buffer.from(image.data, 'base64').toString('ascii', 8, 12), 'WEBP');
      await js(`[...document.querySelectorAll('label')].find(el=>el.textContent.includes('选中组件')).click()`);
      await paint();
      assert.equal((await attach(3)).attachment, undefined);
      const receipt = await ai('simulate', {command:'dialog'}, ctx);
      assert.equal(receipt.canvasId, canvas.canvasId, JSON.stringify(receipt));
      await waitHost('simulated dialog', `!!document.querySelector('.overlay .dialog input')`);
      assert.equal(read().revision, before.revision);
      assert.deepEqual(read().draft, before.draft);
      assert.equal((await ai('simulate', {command:'delete'}, ctx)).ok, false);
      await resetApp(); await clickTop('=设计');
    });

    /* ---------------------------------------------------------------- E19 */
    await check('E19 turn binding spans A -> B project switch; subtasks keep A, next turn defaults B, copy/switch/reopen restores multi-canvas state without real chat copy', async () => {
      // A is the initial active project. Start an AI transaction on A.
      await resetApp();
      await clickTop('=设计');
      const aCanvas = await activeCanvasId(id);
      const revA1 = read().revision;
      const first = await ai('patch', { baseRevision: revA1, changes: { variables: { '--e19-a': '#112233' } } }, aiContext('turn-one'));
      assert.ok(first.transaction, 'turn-one AI patch must open a transaction: ' + JSON.stringify(first));
      const txId = first.transaction.transactionId;
      assert.equal(first.transaction.canvasId, aCanvas.canvasId, 'turn-one transaction must bind to canvas A');
      // User switches to project B through the theme library.
      await js(`(() => { const row = [...document.querySelectorAll('aside button[title]')].find(el => String(el.getAttribute('title')).startsWith(${JSON.stringify(OTHER + ' ·')})); if (!row) throw Error('theme B row missing'); row.click(); return true; })()`);
      await until('theme B active in UI', async () => await js(`document.querySelector('[aria-label="主题名称"]')?.value === '第二方案'`), 6000);
      await until('theme B canvas activated', async () => {
        const list = await studio.request({ action: 'canvas.list', id: OTHER });
        return list.canvases.length >= 1 && (await studio.request({ action: 'canvas.list', id }).catch(() => ({ activeId: null }))).activeId === OTHER;
      }, 6000);
      const revB1 = studio.db.read(OTHER).revision;
      // Same-turn subtask must still modify A, not B.
      const subtask = await ai('patch', { baseRevision: read().revision, changes: { variables: { '--e19-sub': '#445566' } } }, aiContext('turn-one'));
      assert.ok(subtask.transaction, 'same-turn subtask must apply: ' + JSON.stringify(subtask));
      assert.equal(subtask.transaction.transactionId, txId, 'subtask shares the root transaction');
      assert.equal(subtask.transaction.canvasId, aCanvas.canvasId, 'subtask continues to modify A');
      assert.equal(read().draft.variables['--e19-sub'], '#445566');
      assert.equal(studio.db.read(OTHER).revision, revB1, 'A-bound subtask must not modify B');
      const denied = await ai('patch', { id: OTHER, baseRevision: revB1, changes: { variables: { '--bad': '#000000' } } }, aiContext('turn-one'));
      assert.equal(denied.ok, false, 'same turn must reject editing the newly selected project B');
      assert.equal(studio.db.read(OTHER).draft.variables['--bad'], undefined);
      // Next turn defaults to B.
      const nextTurn = await ai('begin', { baseRevision: revB1 }, aiContext('turn-two'));
      assert.equal(nextTurn.id, OTHER, 'next turn must default to project B: ' + JSON.stringify(nextTurn));
      const bCanvas = await activeCanvasId(OTHER);
      assert.equal(nextTurn.canvasId, bCanvas.canvasId, 'next turn transaction must bind to B canvas');
      const stopNext = await ai('stop', { baseRevision: revB1, transactionId: nextTurn.transactionId }, aiContext('turn-two'));
      assert.equal(stopNext.status, 'stopped', 'next-turn transaction must stop cleanly: ' + JSON.stringify(stopNext));
      assert.equal(stopNext.id, OTHER);
      // Multi-canvas on B: set distinctive canvas state, copy, switch, close, reopen, reload.
      await waitChatReady();
      await clickAllComponent('sidebar.session');
      await until('B sidebar.session selected', async () => (await inspectorCode()) === 'sidebar.session', 4000);
      await selectTop('select[aria-label="虚拟视口"]', 'wide');
      await until('B wide viewport', async () => {
        const geo = await iframeGeo(); const inner = await inside(`({ w: innerWidth, h: innerHeight })`);
        return geo.width === 1440 && geo.height === 900 && inner.w === 1440 && inner.h === 900;
      }, 5000);
      await clickTop('=交互');
      await frameClick('.composer-input');
      await inside(`document.execCommand('insertText', false, 'E19 Canvas B draft')`);
      await waitHost('B draft typed', `document.querySelector('.composer-input').textContent.includes('E19 Canvas B draft')`);
      // scroll and record
      const bScroll = await inside(`(() => { const el = [...document.querySelectorAll('.thread-scroll,.thread-content')].find(node => node.scrollHeight > node.clientHeight + 10); if (!el) return 0; el.scrollTop = Math.min(120, el.scrollHeight - el.clientHeight); el.dispatchEvent(new Event('scroll', { bubbles: true })); return el.scrollTop; })()`);
      await until('B canvas state auto-saved', async () => {
        const row = await activeCanvasId(OTHER);
        const s = row?.state || {};
        const ok = s.viewport?.width === 1440 && s.viewport?.height === 900 && s.mode === 'interact' && (s.selection || []).includes('sidebar.session') &&
          JSON.stringify(s.simulation?.drafts || {}).includes('E19 Canvas B draft');
        if (!ok) globalThis.__e19Debug = { canvasId: row?.canvasId, stateKeys: Object.keys(s), viewport: s.viewport, mode: s.mode, selection: s.selection, drafts: s.simulation?.drafts, list: await studio.request({ action: 'canvas.list', id: OTHER }) };
        return ok;
      }, 7000).catch(error => { console.error('E19 state debug', globalThis.__e19Debug); throw error; });
      const bCanvasState = await activeCanvasId(OTHER);
      // copy canvas
      await selectTop('select[aria-label="画布管理"]', 'copy');
      await until('copied canvas active and restored', async () => {
        const list = await studio.request({ action: 'canvas.list', id: OTHER });
        if (list.canvases.length < 2) return false;
        const active = await activeCanvasId(OTHER);
        const text = await inside(`document.querySelector('.composer-input').textContent`);
        const geo = await iframeGeo();
        return active.name !== bCanvasState.name && active.state?.viewport?.width === 1440 && text.includes('E19 Canvas B draft') && geo.width === 1440;
      }, 8000);
      const copiedCanvas = await activeCanvasId(OTHER);
      assert.equal(copiedCanvas.state.mode, 'interact');
      assert.ok((copiedCanvas.state.selection || []).includes('sidebar.session'));
      assert.equal((await js(`document.querySelector('[aria-label="主题名称"]')?.value`)) , '第二方案');
      // switch back to first canvas B tab
      await js(`(() => { const button = [...document.querySelectorAll('.live-bar button')].find(el => el.textContent.trim().startsWith('画布 1')); if (!button) throw Error('canvas 1 tab missing'); button.click(); return true; })()`);
      await until('switched back to canvas 1 with its own state', async () => {
        const active = await activeCanvasId(OTHER);
        return active.canvasId === bCanvasState.canvasId && (await inside(`document.querySelector('.composer-input').textContent.includes('E19 Canvas B draft')`)) && (await iframeGeo()).width === 1440;
      }, 8000);
      // switch to copied canvas again
      await js(`(() => { const button = [...document.querySelectorAll('.live-bar button')].find(el => el.textContent.trim().startsWith(${JSON.stringify(copiedCanvas.name)})); if (!button) throw Error('copied tab missing'); button.click(); return true; })()`);
      await until('switched to copied canvas', async () => (await activeCanvasId(OTHER)).canvasId === copiedCanvas.canvasId && await inside(`document.querySelector('.composer-input').textContent.includes('E19 Canvas B draft')`), 8000);
      // close active copied canvas: hidden & continue then reopen
      await selectTop('select[aria-label="画布管理"]', 'close');
      await until('closed canvas hidden and first canvas restored', async () => {
        const list = await studio.request({ action: 'canvas.list', id: OTHER });
        const row = list.canvases.find(item => item.canvasId === copiedCanvas.canvasId);
        return row?.hidden === true && (await activeCanvasId(OTHER)).canvasId === bCanvasState.canvasId &&
          !!(await js(`[...document.querySelector('select[aria-label="画布管理"]').options].some(o => o.value === ${JSON.stringify('open:' + copiedCanvas.canvasId)})`));
      }, 8000);
      await selectTop('select[aria-label="画布管理"]', 'open:' + copiedCanvas.canvasId);
      await until('hidden canvas reopened and state restored', async () => {
        const active = await activeCanvasId(OTHER);
        const geo = await iframeGeo();
        return active.canvasId === copiedCanvas.canvasId && active.hidden === false && geo.width === 1440 &&
          await inside(`document.querySelector('.composer-input').textContent.includes('E19 Canvas B draft')`);
      }, 8000);
      // no transcript/chat object in canvas sidecar state
      const finalState = (await activeCanvasId(OTHER)).state;
      const allowed = new Set('simulation simulator mock page scroll input expanded viewport zoom pan tree selection inspector code cursor panels layout window mode focus states'.split(' '));
      assert.ok(Object.keys(finalState).every(key => allowed.has(key)), 'canvas state must contain only panel-owned keys: ' + Object.keys(finalState));
      assert.ok(finalState.simulation && !('transcript' in finalState.simulation) && !('messages' in finalState));
      assert.ok((finalState.selection || []).includes('sidebar.session'), 'persisted canvas state before reload must keep selection: ' + JSON.stringify(finalState.selection));
      assert.ok((finalState.viewport?.width === 1440 && finalState.mode === 'interact'), 'persisted canvas state before reload must keep viewport/mode');
      await assert.rejects(studio.request({ action: 'canvas.save', id: OTHER, canvasId: copiedCanvas.canvasId, state: { transcript: [] } }), /无效画布工作状态/);
      // reload the compiled plugin: persisted active canvas state restores after idle/reopen
      await win.loadFile(path.resolve(__dirname, '../renderer/index.html'));
      await waitChatReady();
      await installMetrics();
      await until('canvas workspace restored after reload', async () => {
        const active = await activeCanvasId(OTHER);
        const geo = await iframeGeo();
        const text = await inside(`document.querySelector('.composer-input')?.textContent || ''`);
        return active.canvasId === copiedCanvas.canvasId && geo.width === 1440 && text.includes('E19 Canvas B draft');
      }, 10000);
      const restoredMode = await js(`[...document.querySelectorAll('[aria-label="画布模式"] button')].some(b => b.textContent.includes('交互') && b.getAttribute('data-state') === 'on')`);
      assert.equal(restoredMode, true, 'restored canvas must recover interact mode');
      const persistedAfterReload = await activeCanvasId(OTHER);
      console.log('EVIDENCE E19 reload state', { selection: persistedAfterReload.state?.selection, inspector: persistedAfterReload.state?.inspector,
        code: await inspectorCode(), footer: await js(`document.querySelector('footer')?.innerText || ''`) });
      await check('E19 reload restores persisted sidebar.session selection', async () => {
        assert.ok((persistedAfterReload.state?.selection || []).includes('sidebar.session'), 'persisted canvas selection must still contain sidebar.session');
        await until('restored selection after reload', async () => (await inspectorCode()) === 'sidebar.session' ? true : null, 5000);
      });
      assert.equal(await js(`[...document.querySelectorAll('aside button[title]')].some(el => String(el.getAttribute('title')).startsWith(${JSON.stringify(OTHER + ' ·')}))`), true);
      console.log('EVIDENCE E19', { first: first.transaction, subtask: subtask.transaction, nextTurn: { id: nextTurn.id, canvasId: nextTurn.canvasId }, bCanvas: bCanvasState.canvasId, copied: copiedCanvas.canvasId, restoredKeys: Object.keys(finalState), bScroll });
    });

    win.setContentSize(1320, 800);
    await paint(180);
    await require('./editor-follow.cjs')({ check, js, inside, clickTop, press, fillCommit, label, waitDraft, read,
      resetApp, selectBashTool, ensureSection, paint, pause, until, keyTop, assert, studio, OTHER, ai, aiContext,
      activeCanvasId, iframeGeo, inspectorCode, clickRealTop, cdpInput, waitChatReady });

    await require('./editor-lifecycle.cjs')({ check, studio, wc, js, inside, clickTop, press, fillLabel, until, pause, selectTop,
      activeCanvasId, ai, aiContext, assert, waitChatReady, load: async id => {
        libraryActive = id;
        await win.loadFile(path.resolve(__dirname, '../renderer/index.html'));
        await waitChatReady();
        await js(`window.confirm = () => true; true`);
        await until('fixture project active', async () => (await studio.request({ action:'canvas.list',id })).activeId === id);
      } });

    await check('E20 old host shows upgrade instructions without a screenshot fallback', async () => {
      const { app } = require('electron');
      const pids = new Set([wc.getOSProcessId(), getFrame().osProcessId]);
      const retained = () => app.getAppMetrics().filter(m => pids.has(m.pid)).reduce((sum,m) => sum + m.memory.workingSetSize, 0);
      const beforeKiB = retained();
      legacyHost = true;
      await win.loadFile(path.resolve(__dirname, '../renderer/index.html'));
      await until('upgrade prompt', () => js(`document.body.innerText.includes('请升级 PadDesk')`));
      assert.equal(getFrame(), undefined);
      if (wc.debugger.isAttached()) wc.debugger.detach();
      win.destroy();
      const closingAt = Date.now();
      await until('editor renderer processes released', () => retained() === 0, 30000, 200);
      console.log('EVIDENCE E20 editor disposal KiB', beforeKiB, retained(), 'ms', Date.now() - closingAt);
    });
    if (failures.length) {
      console.error(`EDITOR LIVE CHECKS FAILED (${failures.length}):\n` + failures.map(item => `- ${item.name}: ${item.message}`).join('\n'));
      throw Error(`Editor live checks failed: ${failures.length}`);
    }
    console.log('Editor live canvas acceptance checks passed:', { inputCalls: calls['studio.v2'], layoutCalls, placementCalls, clipboardBytes: clipboard.length });
  } catch (error) {
    try { console.error('EDITOR TOP STATE:', (await js(`document.body.innerText`)).slice(-800)); } catch {}
    try { if (getFrame()) console.error('EDITOR FRAME STATE:', (await inside(`document.body.innerText`)).slice(-500)); } catch {}
    throw error;
  } finally {
    if (cdp) { try { wc.debugger.detach(); } catch {} }
    win.destroy();
    ipcMain.removeHandler('test:studio');
  }
};
