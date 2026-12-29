// Fidelity-preserving CSS source helpers and imported-source lock metadata.
//
// The compiler treats native CSS files as opaque text. For third-party static
// themes we additionally need to (a) keep the imported CSS locked by default
// until the user explicitly unlocks it, and (b) edit only declarations that can
// be identified safely while leaving every other byte of the source untouched.
// Nothing in this module reformats, reorders or serializes whole stylesheets.

const clone = value => (typeof structuredClone === 'function'
  ? structuredClone(value)
  : JSON.parse(JSON.stringify(value)));

export const IMPORTED_FILE = 'imported.css';
export const SOURCE_KEY = 'source';
const propertyPattern = /^(?:--[\w-]+|-?[a-z][a-z\d-]*)$/;
const importantPattern = /\s*!\s*important\s*$/i;

function record(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Normalized lock/source metadata for a theme.
 *
 * Themes imported before the lock metadata existed but which still carry
 * `originalCss` are treated as locked too; any explicit `source.locked`
 * overrides that default.
 */
export function sourceInfo(theme) {
  const meta = record(theme?.[SOURCE_KEY]) ? theme[SOURCE_KEY] : {};
  const file = typeof meta.file === 'string' && /^[\w.-]+\.css$/.test(meta.file) && !meta.file.includes('..')
    ? meta.file : IMPORTED_FILE;
  const originalCss = typeof meta.originalCss === 'string'
    ? meta.originalCss
    : typeof theme?.originalCss === 'string' ? theme.originalCss : null;
  const locked = typeof meta.locked === 'boolean'
    ? meta.locked
    : originalCss !== null;
  return {
    format: typeof meta.format === 'string' ? meta.format : undefined,
    name: typeof meta.name === 'string' ? meta.name : undefined,
    file,
    locked,
    explicit: typeof meta.locked === 'boolean',
    originalCss,
    hasOriginal: originalCss !== null,
    missing: (originalCss !== null || typeof meta.locked === 'boolean') && !Object.hasOwn(theme?.files ?? {}, file),
  };
}

export function isImportedFileLocked(theme, file) {
  const info = sourceInfo(theme);
  return info.missing || (info.locked && file === info.file);
}

/** Attach immutable import provenance + the read-only default to a theme. */
export function markImportedSource(theme, { format, name, file = IMPORTED_FILE, originalCss, locked = true } = {}) {
  const next = clone(theme);
  if (typeof originalCss === 'string') next.originalCss = originalCss;
  next[SOURCE_KEY] = {
    ...(record(next[SOURCE_KEY]) ? next[SOURCE_KEY] : {}),
    ...(typeof format === 'string' && format ? { format } : {}),
    ...(typeof name === 'string' && name ? { name } : {}),
    file,
    locked: locked !== false,
  };
  return next;
}

/** Pure lock toggle used by the explicit unlock/relock UI. Never removes originalCss. */
export function withSourceLock(theme, locked) {
  const next = clone(theme);
  const info = sourceInfo(theme);
  next[SOURCE_KEY] = {
    ...(record(next[SOURCE_KEY]) ? next[SOURCE_KEY] : {}),
    ...(info.format ? { format: info.format } : {}),
    ...(info.name ? { name: info.name } : {}),
    file: info.file,
    locked: Boolean(locked),
  };
  if (typeof next.originalCss !== 'string' && info.originalCss !== null) {
    next.originalCss = info.originalCss;
  }
  return next;
}

/* ------------------------------------------------------------------ scanner */

// Replace comments, strings and escapes with spaces while preserving length and
// line breaks. Structural delimiters found through this mask can never belong
// to a comment or string literal.
function maskCss(css) {
  const out = new Array(css.length);
  let i = 0;
  let quote = '';
  let comment = false;
  while (i < css.length) {
    const ch = css[i];
    const next = css[i + 1];
    if (comment) {
      out[i] = ch === '\n' || ch === '\r' ? ch : ' ';
      if (ch === '*' && next === '/') {
        out[i + 1] = ' ';
        comment = false;
        i += 2;
      } else i += 1;
      continue;
    }
    if (quote) {
      out[i] = ch === '\n' || ch === '\r' ? ch : ' ';
      if (ch === '\\' && i + 1 < css.length) {
        out[i + 1] = css[i + 1] === '\n' || css[i + 1] === '\r' ? css[i + 1] : ' ';
        i += 2;
        continue;
      }
      if (ch === quote) quote = '';
      i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      out[i] = ' ';
      out[i + 1] = ' ';
      comment = true;
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out[i] = ' ';
      i += 1;
      continue;
    }
    if (ch === '\\' && i + 1 < css.length) {
      out[i] = ' ';
      out[i + 1] = css[i + 1] === '\n' || css[i + 1] === '\r' ? css[i + 1] : ' ';
      i += 2;
      continue;
    }
    out[i] = ch;
    i += 1;
  }
  return out.join('');
}

function trimRange(css, start, end) {
  let a = start;
  let b = end;
  while (a < b && /\s/.test(css[a])) a += 1;
  while (b > a && /\s/.test(css[b - 1])) b -= 1;
  return [a, b];
}

function findMatchingBrace(mask, open) {
  let depth = 0;
  for (let i = open; i < mask.length; i += 1) {
    if (mask[i] === '{') depth += 1;
    else if (mask[i] === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function parseDeclarations(css, mask, bodyStart, bodyEnd, ruleIndex, selector) {
  const declarations = [];
  const opaque = [];
  const chunks = [];
  let start = bodyStart;
  let paren = 0;
  let bracket = 0;
  for (let i = bodyStart; i < bodyEnd; i += 1) {
    const ch = mask[i];
    if (ch === '(') paren += 1;
    else if (ch === ')') paren = Math.max(0, paren - 1);
    else if (ch === '[') bracket += 1;
    else if (ch === ']') bracket = Math.max(0, bracket - 1);
    else if (ch === ';' && paren === 0 && bracket === 0) {
      chunks.push({ start, end: i, semicolon: i + 1 });
      start = i + 1;
    }
  }
  if (start < bodyEnd) chunks.push({ start, end: bodyEnd, semicolon: bodyEnd });
  for (const chunk of chunks) {
    const [segStart, segEnd] = trimRange(css, chunk.start, chunk.end);
    if (segStart >= segEnd) continue;
    let colon = -1;
    let depthParen = 0;
    let depthBracket = 0;
    for (let i = segStart; i < segEnd; i += 1) {
      const ch = mask[i];
      if (ch === '(') depthParen += 1;
      else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
      else if (ch === '[') depthBracket += 1;
      else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1);
      else if (ch === ':' && depthParen === 0 && depthBracket === 0) {
        colon = i;
        break;
      }
    }
    if (colon < 0) {
      opaque.push({ kind: 'raw', ruleIndex, start: segStart, end: segEnd, raw: css.slice(segStart, segEnd) });
      continue;
    }
    const property = css.slice(segStart, colon).trim();
    if (!propertyPattern.test(property)) {
      opaque.push({ kind: 'raw', ruleIndex, start: segStart, end: segEnd, raw: css.slice(segStart, segEnd) });
      continue;
    }
    const afterColon = colon + 1;
    const [vStart, vEnd] = trimRange(css, afterColon, segEnd);
    if (vStart >= vEnd) {
      opaque.push({ kind: 'raw', ruleIndex, start: segStart, end: segEnd, raw: css.slice(segStart, segEnd) });
      continue;
    }
    let valueEnd = vEnd;
    let important = false;
    const candidate = css.slice(vStart, vEnd);
    const imp = importantPattern.exec(candidate);
    if (imp) {
      important = true;
      const before = trimRange(css, vStart, vStart + imp.index);
      valueEnd = before[1];
    }
    const value = css.slice(vStart, valueEnd);
    if (!value || /[\r\n]/.test(value) || /[{}]/.test(maskCss(value))) {
      opaque.push({ kind: 'raw', ruleIndex, start: segStart, end: segEnd, raw: css.slice(segStart, segEnd) });
      continue;
    }
    declarations.push({
      id: `${ruleIndex}:${declarations.length}`,
      ruleIndex,
      selector,
      property,
      value,
      important,
      start: segStart,
      end: segEnd,
      semicolonEnd: chunk.semicolon,
      valueStart: vStart,
      valueEnd,
      raw: css.slice(segStart, chunk.semicolon),
    });
  }
  return { declarations, opaque };
}

/**
 * Parse CSS into top-level rules and safe declarations.
 *
 * Only simple top-level style rules whose bodies contain plain declarations are
 * considered editable. At-rules, nested rules, unbalanced blocks and malformed
 * declarations are reported as opaque and are never rewritten.
 */
export function parseCss(css) {
  if (typeof css !== 'string') throw new Error('CSS 源码必须是字符串');
  const mask = maskCss(css);
  const rules = [];
  const declarations = [];
  const opaque = [];
  let i = 0;
  let ruleIndex = 0;
  let guard = 0;
  while (i < css.length && guard <= css.length) {
    guard += 1;
    while (i < css.length && /\s/.test(mask[i])) i += 1;
    if (i >= css.length) break;
    const start = i;
    let paren = 0;
    let bracket = 0;
    let delimiter = -1;
    for (; i < css.length; i += 1) {
      const ch = mask[i];
      if (ch === '(') paren += 1;
      else if (ch === ')') paren = Math.max(0, paren - 1);
      else if (ch === '[') bracket += 1;
      else if (ch === ']') bracket = Math.max(0, bracket - 1);
      else if (paren === 0 && bracket === 0 && (ch === '{' || ch === ';' || ch === '}')) {
        delimiter = i;
        break;
      }
    }
    if (delimiter < 0) {
      const [a, b] = trimRange(css, start, css.length);
      if (a < b) opaque.push({ kind: 'raw', start: a, end: b, raw: css.slice(a, b) });
      break;
    }
    const ch = css[delimiter];
    if (ch === ';' || ch === '}') {
      const [a, b] = trimRange(css, start, delimiter + (ch === ';' ? 1 : 0));
      if (a < b) opaque.push({ kind: 'raw', start: a, end: b, raw: css.slice(a, b) });
      i = delimiter + 1;
      continue;
    }
    const [headerStart, headerEnd] = trimRange(css, start, delimiter);
    const header = css.slice(headerStart, headerEnd);
    const close = findMatchingBrace(mask, delimiter);
    if (close < 0) {
      opaque.push({ kind: 'raw', start: headerStart, end: css.length, raw: css.slice(headerStart), reason: 'unclosed-block' });
      break;
    }
    const end = close + 1;
    if (header.startsWith('@')) {
      opaque.push({ kind: 'at-rule', start: headerStart, end, raw: css.slice(headerStart, end), header });
      i = end;
      continue;
    }
    const bodyMask = mask.slice(delimiter + 1, close);
    if (bodyMask.includes('{') || bodyMask.includes('}')) {
      opaque.push({ kind: 'nested', start: headerStart, end, raw: css.slice(headerStart, end), header });
      i = end;
      continue;
    }
    if (!header || /[\r\n]/.test(header) || /[;{}]/.test(maskCss(header)) || header.includes('/*') || header.includes('*/')) {
      opaque.push({ kind: 'raw', start: headerStart, end, raw: css.slice(headerStart, end), header });
      i = end;
      continue;
    }
    const parsed = parseDeclarations(css, mask, delimiter + 1, close, ruleIndex, header);
    const rule = {
      index: ruleIndex,
      kind: 'rule',
      selector: header,
      start: headerStart,
      end,
      bodyStart: delimiter + 1,
      bodyEnd: close,
      declarations: parsed.declarations,
      opaque: parsed.opaque,
    };
    rules.push(rule);
    declarations.push(...parsed.declarations);
    opaque.push(...parsed.opaque);
    ruleIndex += 1;
    i = end;
  }
  return { length: css.length, rules, declarations, opaque };
}

export function safeDeclarations(css) {
  return parseCss(css).declarations;
}

function isSafeValue(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) return false;
  if (trimmed.includes('/*') || trimmed.includes('*/')) return false;
  if (importantPattern.test(trimmed)) return false;
  const mask = maskCss(trimmed);
  if (/[{};]/.test(mask)) return false;
  let paren = 0;
  let bracket = 0;
  for (const ch of mask) {
    if (ch === '(') paren += 1;
    else if (ch === ')') paren -= 1;
    else if (ch === '[') bracket += 1;
    else if (ch === ']') bracket -= 1;
    if (paren < 0 || bracket < 0) return false;
  }
  return paren === 0 && bracket === 0;
}

export function normalizeSafeValue(value) {
  const trimmed = String(value ?? '').trim();
  if (!isSafeValue(trimmed)) throw new Error('声明值包含不支持的结构或为空');
  return trimmed;
}

function sameDeclaration(css, declaration) {
  return Boolean(declaration && Number.isInteger(declaration.valueStart) && Number.isInteger(declaration.valueEnd)
    && declaration.valueStart >= 0 && declaration.valueEnd <= css.length
    && css.slice(declaration.valueStart, declaration.valueEnd) === declaration.value);
}

/**
 * Replace a single declaration value, preserving all surrounding whitespace,
 * `!important`, comments and every other rule byte-for-byte.
 */
export function updateCssDeclaration(css, declaration, nextValue) {
  if (!sameDeclaration(css, declaration)) throw new Error('声明位置已变化，请重新读取源码');
  const value = normalizeSafeValue(nextValue);
  if (value === declaration.value) return css;
  return css.slice(0, declaration.valueStart) + value + css.slice(declaration.valueEnd);
}

export function removeCssDeclaration(css, declaration) {
  if (!sameDeclaration(css, declaration)) throw new Error('声明位置已变化，请重新读取源码');
  let start = declaration.start;
  let end = declaration.semicolonEnd;
  // Keep one newline/indent boundary tidy without touching unrelated bytes.
  if (css[end - 1] !== ';' && end < css.length && css[end] === ';') end += 1;
  return css.slice(0, start) + css.slice(end);
}

function assertOverrideSelector(selector) {
  if (typeof selector !== 'string' || !selector.trim()) throw new Error('选择器为空');
  const clean = selector.trim();
  if (/[\r\n{}@;]/.test(clean) || clean.includes('/*') || clean.includes('*/')) {
    throw new Error('选择器包含无法安全覆盖的语法');
  }
  return clean;
}

function lineIndentAt(css, offset) {
  const lineStart = css.lastIndexOf('\n', Math.max(0, offset - 1)) + 1;
  const match = /^[ \t]*/.exec(css.slice(lineStart, offset));
  return match ? match[0] : '';
}

/**
 * Upsert a declaration into a CSS overlay file. Existing safe rules with the
 * same selector are reused; otherwise a new rule is appended. Unknown/at-rule
 * content already present is left untouched.
 */
export function upsertCssDeclaration(css, selector, property, nextValue) {
  const cleanSelector = assertOverrideSelector(selector);
  const prop = String(property ?? '').trim();
  if (!propertyPattern.test(prop)) throw new Error('无效的 CSS 属性名');
  const value = normalizeSafeValue(nextValue);
  const source = typeof css === 'string' ? css : '';
  const parsed = parseCss(source);
  const matches = parsed.rules.filter(rule => rule.selector === cleanSelector);
  const last = matches.at(-1);
  if (last) {
    const same = last.declarations.filter(item => item.property === prop).at(-1);
    if (same) return updateCssDeclaration(source, same, value);
    const indent = `${lineIndentAt(source, last.start)}  `;
    const insertAt = last.bodyEnd;
    const before = source.slice(0, insertAt).replace(/[ \t]*$/, '');
    const needsNewline = before.length > 0 && !before.endsWith('\n');
    const closingIndent = lineIndentAt(source, last.start);
    const addition = `${needsNewline ? '\n' : ''}${last.declarations.length || source.slice(last.bodyStart, insertAt).trim() ? '' : '\n'}${indent}${prop}: ${value};\n${closingIndent}`;
    return source.slice(0, insertAt) + addition + source.slice(insertAt);
  }
  const separator = source && !source.endsWith('\n') ? '\n' : '';
  const block = `${separator}${cleanSelector} {\n  ${prop}: ${value};\n}\n`;
  return source + (source && !source.endsWith('\n\n') && separator ? '\n' : '') + block;
}

/** Extract a readable description of declarations in source order (UI helper). */
export function declarationList(css) {
  return parseCss(css).declarations.map(item => ({
    id: item.id,
    selector: item.selector,
    property: item.property,
    value: item.value,
    important: item.important,
    line: lineOfOffset(css, item.start),
  }));
}

function lineOfOffset(css, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < css.length; i += 1) if (css[i] === '\n') line += 1;
  return line;
}
