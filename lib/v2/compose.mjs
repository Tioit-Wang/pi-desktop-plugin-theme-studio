import { catalog, migrateTheme } from './compiler.mjs';
import { scanCssResources } from './offline.mjs';
import { isImportedFileLocked } from './source.mjs';

function fail(path, reason) {
  throw Object.assign(new Error(`无法安全组合：${reason}（${path.join(' / ')}）`), {
    code: 'CONFLICT', paths: [path],
  });
}

// Walk structural punctuation only. Never split inside strings, comments or functions.
function split(text, blocks, path) {
  const parts = [];
  let start = 0, open = -1, depth = 0, parens = 0;
  const tokens = /\/\*[\s\S]*?\*\/|\/\*|"[^"\\]*"|'[^'\\]*'|["'\\{}();]/g;
  for (const { 0: token, index } of text.matchAll(tokens)) {
    if (token.length > 2 || token === '""' || token === "''") continue;
    if (token === '(') parens++;
    else if (token === ')' && parens) parens--;
    else if (token === ';') {
      if (!depth && !parens) {
        if (blocks) fail(path, '不支持独立 CSS 指令');
        parts.push(text.slice(start, index));
        start = index + 1;
      }
    } else if (blocks && !parens && token === '{') {
      if (!depth++) open = index;
    } else if (blocks && depth && !parens && token === '}') {
      if (!--depth) {
        parts.push([text.slice(start, open), text.slice(open + 1, index)]);
        start = index + 1;
      }
    } else fail(path, 'CSS 含转义、嵌套声明或未闭合结构');
  }
  const tail = text.slice(start);
  if (depth || parens || (blocks && clean(tail))) fail(path, 'CSS 结构不完整');
  if (!blocks) parts.push(tail);
  return parts;
}

const clean = text => text.replace(/"[^"]*"|'[^']*'|\/\*[\s\S]*?\*\//g, s => s.startsWith('/') ? ' ' : s).trim();
const unquote = s => s.trim().replace(/^(["'])(.*)\1$/, '$2');
const family = s => unquote(s).toLowerCase().replace(/\s+/g, ' ');
function declarations(body, path) {
  return split(body, false, path).map(clean).filter(Boolean).map(line => {
    const match = /^([\w-]+)\s*:\s*(.+)$/s.exec(line);
    if (!match) fail(path, '无法解析声明');
    return [match[1].startsWith('--') ? match[1] : match[1].toLowerCase(), match[2]];
  });
}

function indexCss(theme, selectors) {
  const rows = [];
  for (const [file, text] of Object.entries(theme.files)) {
    const path = ['files', file];
    function walk(css, media = '') {
      for (const [prefix, body] of split(css, true, path)) {
        const head = clean(prefix);
        if (/^@media\s/i.test(head) && !media) { walk(body, head); continue; }
        const raw = `${head}{${body}}`;
        const row = { file, path, head, body, media, raw: media ? `${media}{${raw}}` : raw };
        const frame = /^@(?:-webkit-)?keyframes\s+([\w-]+|"[^"]+"|'[^']+')$/i.exec(head);
        if (frame) {
          row.frame = unquote(frame[1]);
          row.styles = split(body, true, path).flatMap(([, step]) => declarations(step, path));
        } else {
          row.styles = declarations(body, path);
          if (/^@font-face$/i.test(head)) {
            const name = row.styles.find(([key]) => key === 'font-family')?.[1];
            if (!name || /var\(/i.test(name)) fail(path, '字体名称不明确');
            row.font = family(name);
          } else if (!head || head.startsWith('@')) fail(path, `不支持拆分 ${head}`);
          else {
            row.root = /^(?::root|html)(?:\[data-theme=[^\]]+\])?$/.test(head);
            const hits = head.split(',').map(part => selectors.some(re => re.test(part)));
            row.selected = hits.some(Boolean);
            if (row.selected && (hits.includes(false) || /:(?:is|where|not|has)\(|[+~]/.test(head))) {
              fail(path, `选择器跨组件或作用域不明确：${head}`);
            }
          }
        }
        rows.push(row);
      }
    }
    walk(text);
  }
  return rows;
}

/** Copy the dependency closure, never the candidate's project identity or asset permissions. */
export function composeComponents(target, source, ids) {
  if (!Array.isArray(ids) || !ids.length) fail(['components'], '没有选中可合并的组件');
  const selected = new Set(ids);
  const out = migrateTheme(target), from = migrateTheme(source);
  const rules = from.components.filter(c => selected.has(c.id));
  const selectors = [];
  for (const id of selected) {
    if (!rules.some(c => c.id === id)) fail(['components', id], '候选缺少选中组件');
    const selector = catalog.find(c => c.id === id)?.selector ?? (id.startsWith('dom:') ? id.slice(4) : '');
    for (const part of selector.replace(/^:is\((.*)\)$/, '$1').split(/,\s*/).filter(Boolean)) {
      selectors.push(new RegExp(`(?<![\\w-])${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`));
    }
  }
  const queue = [], local = new Set();
  function enqueue(styles, path) {
    for (const [prop, value] of styles) {
      if (prop.startsWith('--')) local.add(prop);
      queue.push({ prop, value, path });
    }
  }
  function copy(group, key) {
    const value = from[group][key];
    const dest = out[group] ??= {};
    if (Object.hasOwn(dest, key)) {
      const old = dest[key];
      if (old !== value && !(group === 'shared' && Object.keys(old).length === Object.keys(value).length &&
          Object.keys(value).every(k => old[k] === value[k]))) fail([group, key], '同名依赖内容不同');
    } else Object.defineProperty(dest, key, { value, enumerable: true, configurable: true, writable: true });
    return value;
  }
  for (const rule of rules) {
    if (rule.shared) {
      if (!Object.hasOwn(from.shared, rule.shared)) fail(['shared', rule.shared], '候选缺少共享样式');
      enqueue(Object.entries(copy('shared', rule.shared)), ['shared', rule.shared]);
    }
    enqueue(Object.entries(rule.styles ?? {}), ['components', rule.id]);
  }
  out.components = [...out.components.filter(c => !selected.has(c.id)), ...rules];

  const rows = indexCss(from, selectors), existing = indexCss(out, selectors);
  const needed = new Set();
  function include(row) {
    if (needed.has(row)) return;
    needed.add(row);
    enqueue(row.styles, row.path);
  }
  for (const row of rows) {
    if (row.selected) include(row);
    if (row.root && row.styles.some(([key]) => !key.startsWith('--')) && from.files[row.file] !== out.files[row.file]) {
      fail(row.path, '根样式会影响未选组件');
    }
  }
  for (const row of existing) {
    if (row.selected && !rows.some(r => r.raw === row.raw)) fail(row.path, '目标已有影响所选组件的 CSS');
  }

  const visited = new Set();
  function variable(key, fallback, prop) {
    const tag = `${prop}:${key}`;
    if (visited.has(tag)) return;
    const defs = rows.filter(r => r.styles.some(([p]) => p === key));
    let resolved = local.has(key);
    for (const row of defs) {
      if (!row.selected && !row.root) fail(row.path, `变量 ${key} 的作用域不明确`);
      if (row.root && row.styles.some(([p]) => p !== key)) fail(row.path, `变量 ${key} 与其他根声明耦合`);
      include(row);
      resolved = true;
    }
    let value;
    if (Object.hasOwn(from.variables, key)) value = copy('variables', key);
    else if (key.startsWith('--ds-') && Object.hasOwn(from.tokens ?? {}, key.slice(5))) value = copy('tokens', key.slice(5));
    if (value === undefined && !resolved && !fallback && !key.startsWith('--ds-')) fail(['variables', key], '候选缺少变量');
    if ((value === undefined && Object.hasOwn(target.variables ?? {}, key)) || existing.some(r =>
      r.styles.some(([p]) => p === key) && !defs.some(d => d.raw === r.raw))) fail(['variables', key], '目标变量改变引用结果');
    if (value !== undefined || resolved) visited.add(tag);
    if (value !== undefined) queue.push({ prop, value, path: ['variables', key] });
    for (const row of defs) for (const [p, v] of row.styles) if (p === key) queue.push({ prop, value: v, path: row.path });
  }

  // Resource URLs stay content-addressed. The asset store, not a theme, owns authorization.
  for (const { value, path, prop } of queue) {
    const issue = scanCssResources(value).issues[0];
    if (issue) fail(path, issue.message);
    const text = clean(value).replace(/"[^"]*"|'[^']*'/g, ' ');
    for (const match of text.matchAll(/\bvar\(\s*(--[\w-]+)\s*([,)])/gi)) variable(match[1], match[2] === ',', prop);
    if (/\bvar\(/i.test(text.replace(/\bvar\(\s*--[\w-]+\s*(?=[,)])/gi, ''))) fail(path, '变量引用不明确');
    if (/^(?:-webkit-)?animation(?:-name)?$/.test(prop)) {
      const shorthand = !prop.endsWith('-name');
      const tokens = clean(value).match(/"[^"]*"|'[^']*'|[\w-]+\([^()]*\)|[^\s,]+/g) ?? [];
      for (const token of tokens) {
        if (/^(none|initial|inherit|unset|revert|revert-layer)$/i.test(token) || token.includes('(')) continue;
        if (shorthand && /^(?:[+-]?(?:\d+\.?\d*|\.\d+)(?:m?s)?|infinite|normal|reverse|alternate(?:-reverse)?|forwards|backwards|both|running|paused|ease(?:-in|-out|-in-out)?|linear|step-start|step-end|auto)$/i.test(token)) continue;
        const name = unquote(token);
        const frames = rows.filter(row => row.frame === name);
        if (!frames.length) fail(path, `候选缺少关键帧 ${name}`);
        frames.forEach(include);
      }
    }
    for (const row of rows) {
      if (row.font && /^(?:font(?:-family)?|--.*)$/.test(prop) &&
          family(value.replace(/["']/g, '')).split(',').some(s => (` ${s.trim()} `).includes(` ${row.font} `))) include(row);
      if (row.frame && /^(?:(?:-webkit-)?animation(?:-name)?|--.*)$/.test(prop) &&
          value.split(/[\s,"'()]+/).includes(row.frame)) include(row);
    }
  }

  const additions = new Map();
  for (const row of rows) {
    if (!needed.has(row) || existing.some(r => r.raw === row.raw)) continue;
    const collision = existing.find(r => (row.font && r.font === row.font) || (row.frame && r.frame === row.frame));
    if (collision) fail(collision.path, '目标存在不同的同名字体或关键帧');
    if (Object.hasOwn(out.files, row.file) || isImportedFileLocked(out, row.file)) fail(row.path, '目标文件同名或已锁定');
    if (!additions.has(row.file)) additions.set(row.file, []);
    additions.get(row.file).push(row.raw);
  }
  for (const [file, parts] of additions) Object.defineProperty(out.files, file, {
    value: parts.join('\n'), enumerable: true, configurable: true, writable: true,
  });
  return out;
}
