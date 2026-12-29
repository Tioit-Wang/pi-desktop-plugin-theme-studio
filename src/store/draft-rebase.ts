import type { ComponentRule, ThemeV2 } from '@/lib/v2-types';
import { deepEqual, isRecord } from '@/lib/v2-utils';

// Only for local snapshots (undo, edits made while a patch was in flight,
// or explicit conflict choices). Normal writes always reconcile on the server.
function index(rules: ComponentRule[]) {
  const groups = new Map<string, ComponentRule[]>();
  const order = rules.map(rule => {
    const key = JSON.stringify([rule.id, rule.kind ?? '', [...new Set(rule.states)].sort()]);
    const group = groups.get(key) ?? [];
    group.push(rule);
    groups.set(key, group);
    return key;
  });
  return { groups, order };
}

export function rebaseDraft(base: ThemeV2, remote: ThemeV2, local: ThemeV2, choice: 'local' | 'remote' = 'remote') {
  const conflicts: string[] = [];
  function overlap(path: string, theirs: unknown, ours: unknown) {
    conflicts.push(path);
    return choice === 'local' ? ours : theirs;
  }
  function fields(before: unknown, theirs: unknown, ours: unknown, path: string): unknown {
    if (deepEqual(before, ours) || deepEqual(theirs, ours)) return theirs;
    if (deepEqual(before, theirs)) return ours;
    if ((before === undefined || isRecord(before)) && isRecord(theirs) && isRecord(ours)) {
      const entries = [];
      const get = (record: Record<string, unknown> | undefined, key: string) =>
        record && Object.hasOwn(record, key) ? record[key] : undefined;
      for (const key of new Set([...Object.keys(theirs), ...Object.keys(ours)])) {
        const value = fields(get(before, key), get(theirs, key), get(ours, key), `${path}.${key}`);
        if (value !== undefined) entries.push([key, value]);
      }
      return Object.fromEntries(entries);
    }
    return overlap(path, theirs, ours);
  }
  function components(old: ComponentRule[], incoming: ComponentRule[], wanted: ComponentRule[]) {
    if (deepEqual(old, wanted) || deepEqual(incoming, wanted)) return incoming;
    if (deepEqual(old, incoming)) return wanted;
    const [a, b, c] = [old, incoming, wanted].map(index);
    const chosen = new Map<string, ComponentRule[]>();
    const metadata = ({ styles, ...rest }: ComponentRule) => rest;
    for (const key of new Set([...b.order, ...c.order])) {
      const before = a.groups.get(key), theirs = b.groups.get(key), ours = c.groups.get(key);
      const path = `components.${key}`;
      if ((before?.length ?? 0) <= 1 && theirs?.length === 1 && ours?.length === 1 &&
          deepEqual(metadata(theirs[0]), metadata(ours[0])) && (!before || deepEqual(metadata(before[0]), metadata(theirs[0])))) {
        const styles = fields(before?.[0].styles, theirs[0].styles, ours[0].styles, `${path}.styles`);
        chosen.set(key, [{ ...theirs[0], styles: styles as ComponentRule['styles'] }]);
      } else if (!ours && before?.length === 1 && theirs?.length === 1 &&
          deepEqual(metadata(before[0]), metadata(theirs[0])) &&
          Object.entries(before[0].styles).every(([k, v]) => theirs[0].styles[k] === v)) {
        // Undo of a newly added rule must keep later, unrelated declarations.
        const extra = Object.entries(theirs[0].styles).filter(([k]) => !Object.hasOwn(before[0].styles, k));
        chosen.set(key, extra.length ? [{ ...theirs[0], styles: Object.fromEntries(extra) }] : []);
      } else {
        // Duplicate selectors and metadata changes are indivisible groups.
        const result = fields(before, theirs, ours, path) as ComponentRule[] | undefined;
        chosen.set(key, [...(result ?? [])]);
      }
    }
    const common = (key: string) => a.groups.has(key) && b.groups.has(key) && c.groups.has(key);
    const [original, live, proposed] = [a, b, c].map(x => x.order.filter(common));
    const order = fields(original, live, proposed, 'components.order');
    const remoteFirst = deepEqual(order, live) && !deepEqual(a.order, b.order);
    const sequence = remoteFirst ? [...b.order, ...c.order] : [...c.order, ...b.order];
    return sequence.flatMap(key => chosen.get(key)?.shift() ?? []);
  }
  const { components: a = [], ...before } = base;
  const { components: b = [], ...theirs } = remote;
  const { components: c = [], ...ours } = local;
  const draft = { ...fields(before, theirs, ours, 'theme') as ThemeV2, components: components(a, b, c) };
  return { draft, conflicts };
}

export function rebaseHistory(state: { undoStack: ThemeV2[]; redoStack: ThemeV2[] }, base: ThemeV2, remote: ThemeV2) {
  if (deepEqual(base, remote)) return {};
  const rebase = (draft: ThemeV2) => rebaseDraft(base, remote, draft).draft;
  return { undoStack: state.undoStack.map(rebase), redoStack: state.redoStack.map(rebase) };
}
