// Optional light/dark scheme pairing.
//
// A pair is stored inside the project theme as `schemePair.counterpart` so it
// travels with existing `theme.files`/project snapshots without adding a new
// store/service channel. Each variant can still be extracted as an independent
// theme and exported/installed on its own.

const clone = value => (typeof structuredClone === 'function'
  ? structuredClone(value)
  : JSON.parse(JSON.stringify(value)));

export const PAIR_KEY = 'schemePair';
export const PAIR_VERSION = 1;
const bases = new Set(['dark', 'light']);

function record(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function opposite(base) {
  if (!bases.has(base)) throw new Error('明暗配对需要 dark 或 light 基底');
  return base === 'dark' ? 'light' : 'dark';
}

function cleanVariant(value) {
  if (!record(value)) throw new Error('配对方案数据无效');
  const variant = clone(value);
  if (variant[PAIR_KEY] !== undefined) delete variant[PAIR_KEY];
  return variant;
}

export function pairBaseOf(base) {
  return opposite(base);
}

/**
 * Attach a counterpart variant. The counterpart must use the opposite base.
 * If no explicit label/id is supplied sensible derived values are used.
 */
export function attachPair(theme, counterpart) {
  if (!record(theme) || !bases.has(theme.base)) throw new Error('当前主题基底无效');
  if (!record(counterpart) || !bases.has(counterpart.base)) throw new Error('配对方案基底无效');
  if (counterpart.base === theme.base) throw new Error('明暗配对必须使用相反基底');
  const next = clone(theme);
  const other = cleanVariant(counterpart);
  if (typeof other.label !== 'string' || !other.label.trim()) {
    other.label = `${String(theme.label || theme.id || '主题')} · ${other.base === 'light' ? '亮色' : '暗色'}`;
  }
  if (typeof other.id !== 'string' || !other.id) {
    other.id = `${String(theme.id || 'theme')}-${other.base}`;
  }
  next[PAIR_KEY] = { version: PAIR_VERSION, counterpart: other };
  return next;
}

/** Clone the editable design fields of one scheme into its opposite pair. */
export function mirrorAsCounterpart(theme) {
  if (!record(theme) || !bases.has(theme.base)) throw new Error('当前主题基底无效');
  const base = opposite(theme.base);
  const counterpart = cleanVariant(theme);
  counterpart.base = base;
  counterpart.id = `${String(theme.id || 'theme')}-${base}`;
  counterpart.label = `${String(theme.label || theme.id || '主题')} · ${base === 'light' ? '亮色' : '暗色'}`;
  counterpart.builtin = false;
  // Deviating from the copied files would silently lose edits; start from the
  // same editable fields and let the user adjust them independently.
  return counterpart;
}

export function pairInfo(theme) {
  const pair = record(theme?.[PAIR_KEY]) ? theme[PAIR_KEY] : null;
  const counterpart = pair && record(pair.counterpart) && bases.has(pair.counterpart.base) &&
    pair.counterpart.base !== themesBase(theme)
    ? pair.counterpart
    : null;
  return {
    paired: Boolean(counterpart),
    currentBase: themesBase(theme),
    counterpartBase: counterpart?.base,
    counterpart: counterpart ? cleanVariant(counterpart) : null,
    version: pair?.version ?? PAIR_VERSION,
  };
}

function themesBase(theme) {
  return theme?.base === 'light' ? 'light' : 'dark';
}

export function detachPair(theme) {
  const next = clone(theme);
  delete next[PAIR_KEY];
  return next;
}

/**
 * Return an independent theme variant for the requested base. The result never
 * contains `schemePair`, so it is safe to compile and package alone.
 */
export function variantTheme(theme, base = theme?.base) {
  if (!record(theme)) return null;
  const target = bases.has(base) ? base : themesBase(theme);
  const pair = pairInfo(theme);
  if (target === themesBase(theme)) {
    const primary = cleanVariant(theme);
    primary.base = themesBase(theme);
    return primary;
  }
  if (!pair.paired || pair.counterpartBase !== target) return null;
  const other = clone(pair.counterpart);
  if (typeof other.id !== 'string' || !other.id) other.id = `${String(theme.id || 'theme')}-${target}`;
  if (typeof other.label !== 'string' || !other.label) other.label = `${String(theme.label || theme.id || '主题')} · ${target === 'light' ? '亮色' : '暗色'}`;
  other.builtin = false;
  other.schemaVersion = 2;
  other.variables ??= {};
  other.shared ??= {};
  other.components ??= [];
  other.files ??= {};
  return other;
}

/** All independent variants in stable order: current primary first, counterpart second. */
export function themeVariants(theme) {
  const primary = variantTheme(theme, themesBase(theme));
  if (!primary) return [];
  const pair = pairInfo(theme);
  if (!pair.paired) return [primary];
  const other = variantTheme(theme, pair.counterpartBase);
  return other ? [primary, other] : [primary];
}

/** Apply a pure edit to the current variant or to the paired counterpart. */
export function updateVariant(theme, base, updater) {
  if (!record(theme) || typeof updater !== 'function') throw new Error('无效的配对更新');
  const current = themesBase(theme);
  if (base === current) {
    const next = clone(theme);
    const preserved = record(next[PAIR_KEY]) ? clone(next[PAIR_KEY]) : null;
    delete next[PAIR_KEY];
    updater(next);
    delete next[PAIR_KEY];
    if (preserved) next[PAIR_KEY] = preserved;
    return next;
  }
  const pair = pairInfo(theme);
  if (!pair.paired || pair.counterpartBase !== base) throw new Error('没有对应的明暗配对方案');
  const next = clone(theme);
  const other = clone(next[PAIR_KEY].counterpart);
  updater(other);
  delete other[PAIR_KEY];
  next[PAIR_KEY] = { version: PAIR_VERSION, counterpart: other };
  return next;
}

/** Keep pairing metadata when importing/exporting a project package. */
export function sanitizePair(theme) {
  if (!record(theme) || !record(theme[PAIR_KEY])) return theme;
  const info = pairInfo(theme);
  if (!info.paired) {
    const next = clone(theme);
    delete next[PAIR_KEY];
    return next;
  }
  if (info.counterpartBase === themesBase(theme)) {
    const next = clone(theme);
    delete next[PAIR_KEY];
    return next;
  }
  return theme;
}
