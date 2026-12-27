import { isDeepStrictEqual as equal } from 'node:util';

export const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const keys = (...objects) => new Set(objects.flatMap(x => Object.keys(x ?? {})));
const get = (obj, key) => obj && Object.hasOwn(obj, key) ? obj[key] : undefined;

export function conflict(paths, revision) {
  throw Object.assign(new Error(`项目版本冲突：${paths.map(p => p.join('.')).join(', ')}`), {
    code: 'CONFLICT', paths, revision,
  });
}

// JSON merge patch: null resets a field, arrays represent the new list at baseRevision.
export function mergePatch(base, changes) {
  if (!record(changes)) return changes;
  const next = { ...(record(base) ? base : {}) };
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) delete next[key];
    else Object.defineProperty(next, key, {
      enumerable: true, configurable: true, writable: true, value: mergePatch(get(next, key), value),
    });
  }
  return next;
}

// Duplicate selectors have no stable rule identity. Only merge declarations of
// unambiguous rules with unchanged selector/importance metadata.
function indexRules(list) {
  const groups = new Map();
  const order = list.map(rule => {
    const key = JSON.stringify([rule.id, rule.kind ?? '', [...new Set(rule.states)].sort()]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(rule);
    return key;
  });
  return { groups, order };
}

function mergeRules(base, current, proposed, conflicts, visit) {
  const [a, b, c] = [base, current, proposed].map(indexRules);
  const chosen = new Map();
  for (const key of new Set([...a.order, ...b.order, ...c.order])) {
    const old = a.groups.get(key), present = b.groups.get(key), wanted = c.groups.get(key);
    // Undo of an inserted rule must not remove subsequently added declarations.
    if (!wanted && old?.length === 1 && present?.length === 1 && !equal(old, present)) {
      const [{ styles, ...meta }] = old;
      const [{ styles: live, ...liveMeta }] = present;
      if (equal(meta, liveMeta) && Object.keys(styles).every(k => live[k] === styles[k])) {
        const extra = Object.fromEntries(Object.entries(live).filter(([k]) => !Object.hasOwn(styles, k)));
        if (Object.keys(extra).length) {
          chosen.set(key, [{ ...liveMeta, styles: extra }]);
          continue;
        }
      }
    }
    if ((old?.length ?? 0) <= 1 && present?.length === 1 && wanted?.length === 1) {
      const metadata = ({ styles, ...rest }) => rest;
      if (equal(metadata(present[0]), metadata(wanted[0])) && (!old || equal(metadata(old[0]), metadata(present[0])))) {
        const styles = visit(old?.[0].styles, present[0].styles, wanted[0].styles, ['components', key, 'styles']);
        chosen.set(key, [{ ...present[0], styles }]);
        continue;
      }
    }
    if (!equal(old, wanted) && !equal(old, present) && !equal(present, wanted)) conflicts.push(['components', key]);
    chosen.set(key, [...(equal(old, wanted) ? present ?? [] : wanted ?? [])]);
  }
  // Don't guess the cascade order if both editors reordered surviving selectors.
  const common = key => a.groups.has(key) && b.groups.has(key) && c.groups.has(key);
  const [old, present, wanted] = [a, b, c].map(x => x.order.filter(common));
  if (!equal(old, wanted) && !equal(old, present) && !equal(present, wanted)) conflicts.push(['components', 'order']);
  const order = equal(old, wanted) && !equal(a.order, b.order) ? [...b.order, ...c.order] : [...c.order, ...b.order];
  return order.map(key => chosen.get(key).shift()).filter(Boolean);
}

export function reconcile(base, current, proposed, revision) {
  const conflicts = [];
  function visit(a, b, c, path) {
    if (equal(a, c) || equal(b, c)) return b;
    if (equal(a, b)) return c;
    if (path.length === 1 && path[0] === 'components') return mergeRules(a, b, c, conflicts, visit);
    if ((a === undefined || record(a)) && record(b) && record(c)) {
      const entries = [];
      for (const k of keys(a, b, c)) {
        const value = visit(get(a, k), get(b, k), get(c, k), [...path, k]);
        if (value !== undefined) entries.push([k, value]);
      }
      return Object.fromEntries(entries);
    }
    conflicts.push(path);
  }
  const result = visit(base, current, proposed, []);
  if (conflicts.length) conflict(conflicts, revision);
  return result;
}

export function differences(before, after, path = []) {
  if (equal(before, after)) return [];
  if (record(before) && record(after)) {
    return [...keys(before, after)].flatMap(key => differences(get(before, key), get(after, key), [...path, key]));
  }
  return [{ path, before, after }];
}

// Paths are arrays so a file name (or a component ID) can contain dots.
export function selectPaths(current, snapshot, paths) {
  let result = current;
  for (const path of paths) {
    if (!Array.isArray(path) || !path.length || !path.every(k => typeof k === 'string')) throw new Error('无效的恢复路径');
    function replace(a, b, i) {
      if (i === path.length) return b;
      if ((a !== undefined && !record(a)) || (b !== undefined && !record(b))) throw new Error('恢复路径必须指向对象字段');
      const key = path[i];
      const value = replace(get(a, key), get(b, key), i + 1);
      const next = { ...a, [key]: value };
      if (value === undefined) delete next[key];
      return next;
    }
    result = replace(result, snapshot, 0);
  }
  return result;
}
