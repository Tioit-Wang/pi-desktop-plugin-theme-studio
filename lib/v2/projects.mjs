import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual as equal } from 'node:util';
import { migrateTheme } from './compiler.mjs';
import { sourceInfo } from './source.mjs';
import { conflict, differences, mergePatch, reconcile, record, selectPaths } from './revisions.mjs';

function protectImport(before, after, actor) {
  if (!before) return;
  const original = sourceInfo(before);
  if (!original.explicit && !original.hasOriginal) return;
  const next = sourceInfo(after);
  if (!after || next.file !== original.file || next.originalCss !== original.originalCss ||
      (before.originalCss !== undefined && before.originalCss !== after.originalCss) || (original.explicit && !next.explicit) ||
      (actor === 'AI' && next.locked !== original.locked)) throw Error('不能修改导入原稿或代替用户切换锁定');
  const file = original.file;
  if (original.missing) {
    // Older editors could move the source without moving its lock. Never guess
    // which file was renamed, or overwrite edits with the pristine import.
    if (equal(before.files, after.files) && original.locked === next.locked) return;
    const files = { ...before.files };
    const removed = Object.keys(files).filter(name => !Object.hasOwn(after.files ?? {}, name));
    const text = removed.length === 1 ? files[removed[0]] : original.originalCss;
    if (removed.length === 1) delete files[removed[0]];
    if (actor !== 'user' || !next.locked || typeof text !== 'string' ||
        !equal({ ...files, [file]: text }, after.files)) throw Error('导入底稿缺失，请在代码面板确认恢复底稿');
    return;
  }
  if (!Object.hasOwn(after.files ?? {}, file)) throw Error('导入底稿不能重命名或删除');
  if (original.locked && next.locked && before.files[file] !== after.files[file]) {
    throw Error('导入底稿只读，请显式解锁或写入覆盖层');
  }
}

function protectSources(head, draft, actor) {
  protectImport(head, draft, actor);
  if (draft.schemePair || actor === 'AI') protectImport(head.schemePair?.counterpart, draft.schemePair?.counterpart, actor);
}

const strings = value => Array.isArray(value) && value.every(x => typeof x === 'string');
const styles = value => record(value) && strings(Object.values(value));
function validate(theme, id) {
  if (theme.id !== id || theme.schemaVersion !== 2 || !styles(theme.variables) || !styles(theme.files) ||
      !record(theme.shared) || !Object.values(theme.shared).every(styles) || !Array.isArray(theme.components) ||
      !theme.components.every(c => record(c) && typeof c.id === 'string' && styles(c.styles) &&
        (c.states === undefined || strings(c.states)) && (c.important === undefined || strings(c.important)) &&
        (c.kind === undefined || typeof c.kind === 'string') && (c.shared === undefined || typeof c.shared === 'string'))) {
    throw new Error('无效的主题项目结构');
  }
  return theme;
}

function snapshot(project, revision) {
  const entry = project.entries[revision - 1];
  if (!entry || entry.revision !== revision) conflict([['revision']], project.entries.length);
  return entry.draft;
}

function view(project) {
  const { entries, savedRevision, appliedRevision, undo, redo, id } = project;
  const draft = entries.at(-1).draft, saved = snapshot(project, savedRevision);
  return {
    id, projectId: project.projectId ?? id, schemeId: id, revision: entries.length, draft: structuredClone(draft), saved: structuredClone(saved), savedRevision,
    applied: appliedRevision ? structuredClone(snapshot(project, appliedRevision)) : null, appliedRevision,
    dirty: !equal(draft, saved), canUndo: !!undo.length, canRedo: !!redo.length,
  };
}

// All writers run synchronously in the plugin process. Reload on every operation so
// panel and tool clients never commit against a cached head. A revision references
// one immutable draft; save/apply only move pointers, never rewrite history.
export function createProjects(dataDir) {
  const dir = join(dataDir, 'projects-v2');
  mkdirSync(dir, { recursive: true });
  function filename(id) {
    if (typeof id !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(id)) throw new Error('无效的主题 ID');
    // Avoid case-folding collisions and reserved device names on Windows.
    return join(dir, `${Buffer.from(id).toString('hex')}.json`);
  }
  function load(id) {
    const project = JSON.parse(readFileSync(filename(id), 'utf8'));
    if (project.id !== id || !project.entries?.length) throw new Error('项目数据损坏');
    return project;
  }
  function commit(project) {
    const target = filename(project.id), temp = `${target}.${randomUUID()}.tmp`;
    const data = JSON.stringify(project);
    const result = view(JSON.parse(data));
    try {
      writeFileSync(temp, data, { flag: 'wx', flush: true });
      renameSync(temp, target);
    } finally {
      rmSync(temp, { force: true });
    }
    return result;
  }
  function seed(theme, exclusive = false, projectId = theme.id) {
    const { id } = theme;
    let existing;
    try { existing = load(id); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (existing) {
      if (exclusive) conflict([['id']], existing.entries.length);
      return view(existing);
    }
    const draft = validate(migrateTheme(theme), id);
    return commit({ id, projectId, savedRevision: 1, appliedRevision: null, undo: [], redo: [],
      entries: [{ revision: 1, draft, actor: 'system', action: 'seed', at: Date.now() }] });
  }
  function syncBuiltin(theme) {
    if (theme.builtin !== true) throw Error('只能同步内置预设');
    const { id } = theme;
    let project;
    try { project = load(id); } catch (error) {
      if (error.code === 'ENOENT') return seed(theme);
      throw error;
    }
    const head = project.entries.at(-1);
    // Only advance an untouched system preset. Never move the trial/activation
    // pointer, mutate a fork, or make an upgrade part of the user's undo stack.
    if (!head.draft.builtin || head.actor !== 'system' || head.revision !== project.savedRevision) return view(project);
    const draft = validate(migrateTheme(theme), id);
    if (equal(head.draft, draft)) return view(project);
    const revision = head.revision + 1;
    project.entries.push({ revision, draft, actor: 'system', action: 'refresh', at: Date.now() });
    project.savedRevision = revision;
    return commit(project);
  }
  function append(project, draft, action, actor = 'user', group) {
    validate(draft, project.id);
    const last = project.entries.at(-1);
    if (equal(last.draft, draft) && action !== 'undo' && action !== 'redo') return view(project);
    const at = Date.now();
    if (action !== 'undo' && action !== 'redo') {
      const coalesce = group && group === last.group && actor === last.actor && last.action === 'patch' &&
        project.savedRevision !== last.revision && at - last.at < 1000;
      // New stack entries reference exact deltas; older numeric snapshot pointers
      // remain readable. Move a resumed AI group above interleaved user edits.
      const index = actor === 'AI' && group ? project.undo.findIndex(unit => unit.actor === actor && unit.group === group) : -1;
      const unit = index >= 0 ? project.undo.splice(index, 1)[0] : coalesce && project.undo.at(-1)?.steps
        ? project.undo.pop() : { actor, group, steps: [] };
      unit.steps.push(last.revision + 1);
      project.undo.push(unit);
      project.redo = [];
    }
    project.entries.push({ revision: last.revision + 1, draft, action, actor, group, at });
    return commit(project);
  }
  function patch(id, baseRevision, changes, actor = 'user') {
    const project = load(id);
    const base = snapshot(project, baseRevision);
    if (!record(changes)) throw new Error('无效的修改');
    const proposed = validate(mergePatch(base, changes), id);
    const draft = reconcile(base, project.entries.at(-1).draft, proposed, project.entries.length);
    // Slider/typing clients can group consecutive edits without losing revisions.
    const { name, group } = record(actor) ? actor : { name: actor };
    protectSources(project.entries.at(-1).draft, draft, name);
    const baseline = actor?.baseline && reconcile(project.entries.at(-1).draft, actor.baseline, draft, project.entries.length);
    const result = append(project, draft, 'patch', name, group);
    if (baseline) actor.baseline = baseline;
    return result;
  }
  function move(id, action, reverse, group) {
    const project = load(id), stack = project[action];
    const index = group === undefined ? stack.length - 1 : stack.findIndex(unit => unit.actor === 'AI' && unit.group === group);
    if (index < 0 && group !== undefined) throw Error('没有可撤销的目标事务');
    if (index < 0) return view(project);
    const [unit] = stack.splice(index, 1);
    let draft = project.entries.at(-1).draft;
    if (typeof unit === 'number') {
      draft = snapshot(project, unit);
      project[reverse].push(project.entries.length);
    } else {
      for (const step of [...unit.steps].reverse()) {
        draft = reconcile(snapshot(project, step), draft, snapshot(project, step - 1), project.entries.length);
      }
      project[reverse].push({ ...unit, steps: [project.entries.length + 1] });
    }
    if (group !== undefined) protectSources(project.entries.at(-1).draft, draft, 'AI');
    return append(project, draft, action, 'user', unit.group);
  }
  return {
    read: id => view(load(id)), seed: theme => seed(theme), syncBuiltin, patch,
    remove(id, baseRevision) {
      const project = load(id);
      if (project.entries.at(-1).draft.builtin) throw Error('内置预设不可删除');
      if (project.entries.length !== baseRevision) conflict([['revision']], project.entries.length);
      rmSync(filename(id));
    },
    list: () => readdirSync(dir).filter(f => /^[a-f0-9]+\.json$/.test(f)).map(f => {
      const project = load(Buffer.from(f.slice(0, -5), 'hex').toString());
      const { id, projectId, schemeId, revision, draft, savedRevision, appliedRevision, dirty } = view(project);
      return { id, projectId, schemeId, label: draft.label, base: draft.base, builtin: draft.builtin === true, revision, savedRevision, appliedRevision, dirty };
    }),
    save(id) {
      const project = load(id);
      project.savedRevision = project.entries.length;
      return commit(project);
    },
    markApplied(id, revision) {
      const project = load(id);
      project.appliedRevision = revision ?? project.savedRevision;
      snapshot(project, project.appliedRevision);
      if (revision !== undefined) project.savedRevision = revision;
      return commit(project);
    },
    history(id, revision) {
      const project = load(id);
      if (revision !== undefined) return [{ revision, theme: structuredClone(snapshot(project, revision)) }];
      const groups = new Set(project.undo.filter(unit => unit.actor === 'AI').map(unit => unit.group));
      return project.entries.map(({ draft, ...entry }) => ({ ...entry, label: draft.label,
        ...(entry.actor === 'AI' && entry.group ? { canUndoGroup: groups.has(entry.group) } : {}),
        saved: entry.revision === project.savedRevision, applied: entry.revision === project.appliedRevision })).reverse();
    },
    restore(id, revision, paths) {
      const project = load(id);
      const old = snapshot(project, revision);
      const draft = paths ? selectPaths(project.entries.at(-1).draft, old, paths) : old;
      if (paths) protectSources(project.entries.at(-1).draft, draft, 'user');
      return append(project, draft, 'restore');
    },
    diff(id, from, to) {
      const project = load(id);
      return differences(snapshot(project, from), snapshot(project, to ?? project.entries.length));
    },
    undo: (id, group) => move(id, 'undo', 'redo', group), redo: id => move(id, 'redo', 'undo'),
    fork(id, newId) {
      const parent = load(id), source = parent.entries.at(-1).draft;
      const suffix = newId.startsWith(`${id}-copy`) ? ` 副本${newId.slice(id.length + 5)}` : ` · ${newId}`;
      const label = `${String(source.label || id).slice(0, Math.max(0, 64 - suffix.length))}${suffix}`.slice(-64);
      return seed({ ...source, id: newId, label, builtin: false }, true, parent.projectId ?? id);
    },
  };
}
