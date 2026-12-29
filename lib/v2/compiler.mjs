import { serialize, selectorFor, TOKEN_GROUPS } from '../theme-core.mjs';
import { sourceInfo } from './source.mjs';

const common = ['hover', 'focus', 'active', 'pressed', 'disabled'];
const toolStates = ['expanded', 'collapsed', 'running', 'success', 'error', 'denied', 'skipped', ...common];
function item(id, label, selector, states = common) {
  return { id, label, selector, states: [...states] };
}

export const catalog = [
  item('sidebar', '侧栏', '.sidebar'),
  item('conversation', '会话标题栏', '.conversation-topbar'),
  item('transcript', '对话内容', '.thread-content'),
  item('composer.toolbar', '输入工具栏', '.composer-toolbar'),
  item('composer.send', '发送按钮', '.send-btn'),
  item('titlebar', '窗口标题栏', '.main-titlebar'),
  item('status', '状态栏', '.status-bar'),
  item('thinking', '思考过程', '.thinking-block'),
  item('sidebar.projects', '侧栏 · 项目', '.project-group'),
  item('sidebar.session', '侧栏 · 会话', '.thread-item', ['selected', 'archived', 'pinned', 'running', ...common]),
  item('sidebar.session.title', '侧栏 · 会话标题', '.thread-item-title'),
  item('sidebar.nav', '侧栏 · 导航', '.sidebar-primary-item', ['selected', ...common]),
  item('chat.tool', '工具', '.tool-row', toolStates),
  item('chat.tool.header', '工具 · 标题', '.tool-row-header', toolStates),
  item('chat.tool.content', '工具 · 内容', '.tool-row-body', toolStates),
  item('chat.tool.status', '工具 · 状态', ':is(.tool-row-status, .tool-row-state, .tool-spinner, .activity-marker)', toolStates),
  item('chat.message.user', '用户消息', '.message-row.user'),
  item('chat.message.assistant', '助手消息', '.message-row.assistant'),
  item('composer', '输入栏', '.composer-shell'),
  item('composer.input', '输入框', '.composer-input'),
  item('home', '首页', '.empty-hero'),
  item('markdown', 'Markdown', '.prose-chat'),
  item('code', '代码块', '.code-block'),
  item('button', '按钮', '.btn'),
  item('menu', '菜单', '.context-menu'),
  item('menu.item', '菜单项', '.context-menu-item', ['checked', ...common]),
  item('overlay', '浮层', '.overlay'),
  item('settings', '设置', '.settings-card-block'),
  item('settings.toggle', '设置开关', '.settings-toggle', ['checked', ...common]),
  item('notification', '通知', '.toast', ['success', 'error', ...common]),
  item('dialog', '对话框', '.dialog'),
  item('workspace', '工作面板', '.work-panel'),
  item('workspace.review', '评审工具栏', '.review-round-toolbar'),
];

const suffix = {
  hover: ':hover', focus: ':focus-within', pressed: ':active', disabled: ':is(:disabled, [aria-disabled="true"])',
  active: ':active', selected: ':is(.active, .selected, [aria-selected="true"])',
  checked: ':is(:checked, [aria-checked="true"], .checked)',
  archived: '.archived', pinned: ':has(.thread-item-pin)', expanded: '.open', collapsed: ':not(.open)',
};
const variable = /^--[\w-]+$/u;
const property = /^-?[a-z][a-z\d-]*$/u;

export function migrateTheme(theme) {
  if (theme.schemaVersion != null && ![1, 2].includes(theme.schemaVersion)) throw new Error('不支持的主题版本');
  return structuredClone({ variables: {}, shared: {}, components: [], files: {}, ...theme, schemaVersion: 2 });
}

export function detachShared(theme, index) {
  const copy = migrateTheme(theme);
  const component = copy.components[index];
  if (component?.shared) {
    component.styles = { ...copy.shared[component.shared], ...component.styles };
    delete component.shared;
  }
  return copy;
}

// v1 tokens keep their original groups. Custom properties group by their namespace.
export function variableGroups(theme) {
  const groups = new Map(TOKEN_GROUPS.map(g => [g.id, { id: g.id, label: g.label, keys: g.tokens.map(t => `--ds-${t.key}`) }]));
  const builtins = new Set([...groups.values()].flatMap(g => g.keys));
  for (const key of Object.keys(theme.variables ?? {})) {
    if (builtins.has(key)) continue;
    const label = key.slice(2).split('-')[0];
    const id = `custom:${label}`;
    if (!groups.has(id)) groups.set(id, { id, label, keys: [] });
    groups.get(id).keys.push(key);
  }
  return [...groups.values()];
}

export function references(theme, key) {
  const result = [];
  function visit(value, path) {
    if (typeof value === 'string') {
      for (const match of value.matchAll(/var\(\s*(--[\w-]+)/gu)) {
        if (match[1] === key) result.push({ path, offset: match.index });
      }
    } else if (value && typeof value === 'object') {
      for (const [k, child] of Object.entries(value)) visit(child, [...path, k]);
    }
  }
  for (const k of ['variables', 'shared', 'components', 'regions', 'files']) visit(theme[k], [k]);
  return result;
}

function scope(component, warn) {
  const { kind, states = [] } = component;
  const pseudo = typeof component.id === 'string' ? component.id.match(/::(?:before|after)$/)?.[0] ?? '' : '';
  if (pseudo) {
    const baseId = component.id.slice(0, -pseudo.length);
    if (baseId.includes('::')) return warn('unknown-component', '不能嵌套伪元素');
    const base = scope({ ...component, id: baseId }, warn);
    return base && !base.includes('::') ? base + pseudo : undefined;
  }
  const id = component.id;
  // Only portable class/tag selectors are synthesized from inspected nodes.
  // Complex selectors remain in the author's CSS files, never simulation IDs.
  const dom = typeof id === 'string' && /^dom:\.?[a-z][\w-]*(?:::(?:before|after))?$/i.test(id);
  const target = dom ? item(id, id, id.slice(4)) : catalog.find(entry => entry.id === id);
  if (!target) return warn('unknown-component', `未识别的组件：${id}`);
  if (!Array.isArray(states) || states.some(s => !target.states.includes(s))) return warn('unknown-state', `不支持的状态：${id}`);
  if (kind && !/^[\w.:-]+$/u.test(kind)) return warn('invalid-kind', `无效的类型：${kind}`);
  const ordered = target.states.filter(s => states.includes(s));
  if ((states.includes('expanded') && states.includes('collapsed')) || ordered.filter(s => !Object.hasOwn(suffix, s)).length > 1) {
    return warn('incompatible-states', `状态互斥：${ordered.join(', ')}`);
  }
  const tool = id === 'chat.tool' || id.startsWith('chat.tool.');
  let selector = tool ? '.tool-row' : target.selector;
  if (kind) selector += `:is([data-theme-kind="${kind}"], [data-tool-kind="${kind}"], [data-kind="${kind}"])`;
  // Tool lifecycle belongs to the parent row; interaction belongs to the actual child.
  for (const state of ordered) {
    if (common.includes(state)) continue;
    if (id === 'sidebar.session' && state === 'running') selector += ':has(.thread-item-status.running)';
    else if (id === 'notification') selector += `.${state}`;
    else selector += suffix[state] ?? `.status-${state}`;
  }
  if (tool && id !== 'chat.tool') selector += ` ${target.selector}`;
  for (const state of ordered) if (common.includes(state)) selector += suffix[state];
  return selector;
}

// Ranges are UTF-16 [start,end), lines are one-based. Keep native files opaque:
// in particular, don't split @rules, reformat whitespace or inject a preview root.
export function compile(theme, opts = {}) {
  const { base, variables = {}, files = {}, components = [], shared = {} } = theme;
  const root = opts.rootSelector || selectorFor(base);
  let css = '', line = 1;
  const diagnostics = [], sources = [], seen = new Map();
  function warn(code, message, source) {
    diagnostics.push({ severity: 'warning', code, message, ...source });
  }
  function append(text, source) {
    if (css) { css += '\n'; line++; }
    const start = css.length, startLine = line;
    css += text;
    line += text.match(/\r\n?|\n/g)?.length ?? 0;
    sources.push({ ...source, start, end: css.length, startLine, endLine: line });
  }
  function rule(selector, styles, source, important = []) {
    const lines = [];
    for (const [key, value] of Object.entries(styles)) {
      if (!(variable.test(key) || (source.type !== 'variables' && property.test(key))) || typeof value !== 'string' || !value.trim()) {
        warn('invalid-declaration', `无效声明：${key}`, source);
        continue;
      }
      const id = `${selector}\n${key}`;
      if (seen.has(id)) warn('conflict', `同一选择器重复声明 ${key}`, { ...source, previous: seen.get(id) });
      seen.set(id, source);
      const force = important.includes(key) && !/!\s*important\s*$/i.test(value);
      lines.push(`  ${key}: ${value}${force ? ' !important' : ''};`);
    }
    if (lines.length) append(`${selector} {\n${lines.join('\n')}\n}`, { ...source, selector });
  }
  const first = sourceInfo(theme).file;
  if (Object.hasOwn(files, first)) append(files[first], { type: 'file', file: first });
  append(serialize(base, theme, opts), { type: 'core' });
  rule(root, variables, { type: 'variables' });
  components.forEach((component, index) => {
    const { id, shared: name, styles, important } = component;
    const source = { type: 'component', id, index };
    const selector = scope(component, (code, msg) => warn(code, msg, source));
    if (!selector) return;
    const inherited = name && Object.hasOwn(shared, name) ? shared[name] : null;
    if (name && !inherited) warn('missing-shared', `找不到共享样式：${name}`, source);
    rule(`${root} ${selector}`, { ...inherited, ...styles }, source, important);
  });
  for (const [file, text] of Object.entries(files)) {
    if (file !== first) append(text, { type: 'file', file });
  }
  return { css, diagnostics, sources };
}
