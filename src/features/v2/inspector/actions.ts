import { useMemo, useRef } from "react";

import { suggestVariableKey } from "@/features/v2/inspector/analysis";
import { useInspectorBridge } from "@/features/v2/inspector/bridge";
import {
  buildReducedMotionBlock,
  markerIdFor,
  upsertManagedBlock,
} from "@/features/v2/inspector/css-values";
import type { ThemeV2 } from "@/lib/v2-types";
import * as v2 from "@/lib/v2-utils";
import { selectedKind } from "@/lib/live-canvas";
import { useStudio } from "@/store/studio-store";

export type ThemeWriter = {
  /** 一次 mutate = 一步撤销；内置预设会被 store 拦下并提示。 */
  write: (mutator: (draft: ThemeV2) => void, message?: string) => boolean;
  begin: () => void;
  live: (mutator: (draft: ThemeV2) => void) => void;
  end: (mutator: (draft: ThemeV2) => void, message?: string) => void;
  cancel: () => void;
};

export function isThemeReadonly(state = useStudio.getState()): boolean {
  const theme = state.draft;
  if (!theme) return true;
  return Boolean(theme.builtin || state.themes.find((item) => item.id === state.active)?.builtin);
}

/**
 * 把一条属性写进 draft：与 store.setComponentStyle 保持同一套 kind 默认逻辑
 * （工具类组件首次写样式时沿用画布当前选中的工具类型）。
 */
export function applyStyleToDraft(
  draft: ThemeV2,
  id: string,
  states: string[],
  property: string,
  value: string,
): boolean {
  const prop = v2.normalizePropertyName(property);
  if (!prop || !v2.isValidPropertyName(prop)) return false;
  v2.setRuleStyle(draft, id, states, prop, value, selectedKind(id));
  return true;
}

export function applyImportantToDraft(
  draft: ThemeV2,
  id: string,
  states: string[],
  property: string,
  important: boolean,
): void {
  v2.setRuleImportant(draft, id, states, property, important, selectedKind(id));
}

function runBatch(mutator: (draft: ThemeV2) => void, message?: string): boolean {
  const s = useStudio.getState();
  if (!s.draft) return false;
  if (isThemeReadonly(s)) {
    s.mutate(() => undefined);
    return false;
  }
  s.mutate((raw) => mutator(raw as ThemeV2));
  if (message) s.setStatus(message);
  return true;
}

export function setStyleForMany(
  ids: string[],
  property: string,
  value: string,
  statesFor?: (id: string) => string[],
): boolean {
  const prop = v2.normalizePropertyName(property);
  if (!prop || !v2.isValidPropertyName(prop)) {
    useStudio.getState().setStatus(`属性名不合法（需 kebab-case 或 --custom）：${property}`, true, { toast: true });
    return false;
  }
  const next = value.trim();
  const ok = runBatch(
    (draft) => {
      for (const id of ids) {
        if (!applyStyleToDraft(draft, id, statesFor ? statesFor(id) : [], prop, next)) continue;
      }
    },
    ids.length === 1
      ? next
        ? `已设置 ${prop}: ${next}`
        : `已清除 ${prop}`
      : `已把 ${prop}${next ? `: ${next}` : "（清除）"} 应用到 ${ids.length} 个组件`,
  );
  return ok;
}

export function setImportantForMany(ids: string[], property: string, important: boolean, statesFor?: (id: string) => string[]): boolean {
  return runBatch(
    (draft) => {
      for (const id of ids) applyImportantToDraft(draft, id, statesFor ? statesFor(id) : [], property, important);
    },
    `${important ? "已标记" : "已取消"} ${property} !important（${ids.length} 个组件）`,
  );
}

export function resetComponents(ids: string[]): boolean {
  return runBatch(
    (draft) => {
      for (const id of ids) v2.resetComponentRules(draft, id);
    },
    ids.length === 1 ? `已重置组件 ${ids[0]} 的全部样式` : `已重置 ${ids.length} 个组件的全部样式（一步可撤销）`,
  );
}

/** 用计算值新建覆盖（可选 !important），一步撤销。 */
export function overrideRuleProperty(
  id: string,
  states: string[],
  property: string,
  value: string,
  important: boolean,
): boolean {
  const prop = v2.normalizePropertyName(property);
  if (!prop || !v2.isValidPropertyName(prop)) {
    useStudio.getState().setStatus(`属性名不合法：${property}`, true, { toast: true });
    return false;
  }
  return runBatch(
    (draft) => {
      applyStyleToDraft(draft, id, states, prop, value);
      if (important) applyImportantToDraft(draft, id, states, prop, true);
    },
    `已用计算值 ${value} 覆盖 ${prop}${important ? "（!important）" : ""}`,
  );
}

/** 把各组件默认状态的某属性统一写入（多选批改：一次 mutate = 一步撤销）。 */
export function setDefaultStyleForMany(ids: string[], property: string, value: string): boolean {
  return setStyleForMany(ids, property, value, () => []);
}

export function linkSharedForMany(ids: string[], name: string | null): boolean {
  return runBatch(
    (draft) => {
      for (const id of ids) {
        v2.setRuleMeta(draft, id, [], { shared: name ?? "" }, selectedKind(id));
      }
    },
    name ? `已为 ${ids.length} 个组件关联共享样式「${name}」` : `已解除 ${ids.length} 个组件的共享样式关联`,
  );
}

/* ------------------------------------------------------------ 提取变量 */

function normalizeVariableKey(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return trimmed.startsWith("--") ? trimmed : `--${trimmed.replace(/^-+/, "")}`;
}

/** 从组件规则的声明（或共享样式声明）提取变量并原地替换为 var(--x)。 */
export function extractVariable(options: {
  keyName?: string;
  owner: { kind: "rule"; id: string; states: string[]; property: string; fallbackValue?: string } | { kind: "shared"; name: string; property: string };
}): string | null {
  const s = useStudio.getState();
  const draft = s.draft;
  if (!draft) return null;
  if (isThemeReadonly(s)) {
    s.mutate(() => undefined);
    return null;
  }
  const { owner } = options;
  let currentValue: string | undefined;
  if (owner.kind === "shared") {
    currentValue = draft.shared?.[owner.name]?.[owner.property];
  } else {
    const rule = v2.findRule(draft, owner.id, owner.states, selectedKind(owner.id));
    currentValue = rule?.styles?.[owner.property];
    if (currentValue === undefined && rule?.shared) currentValue = draft.shared?.[rule.shared]?.[owner.property];
    if (currentValue === undefined) currentValue = owner.fallbackValue;
  }
  if (!currentValue || !currentValue.trim()) {
    s.setStatus("这条属性还没有可提取的值，先设置一个值再提取", true, { toast: true });
    return null;
  }
  const variables = draft.variables ?? {};
  const rawKey = (options.keyName ?? "").trim();
  const suggested =
    owner.kind === "rule"
      ? suggestVariableKey(owner.id, owner.property, variables)
      : `--${`${owner.name}-${owner.property.replace(/^--/, "")}`.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "")}`;
  const key = rawKey ? normalizeVariableKey(rawKey) : suggested;
  if (!v2.isValidVariableKey(key)) {
    s.setStatus(`变量名必须以 -- 开头且只含字母、数字、连字符：${key}`, true, { toast: true });
    return null;
  }
  if (Object.hasOwn(variables, key)) {
    s.setStatus(`变量已存在：${key}，请换一个名字`, true, { toast: true });
    return null;
  }
  if (!v2.isValidPropertyName(v2.normalizePropertyName(owner.property))) {
    s.setStatus(`属性名不合法：${owner.property}`, true, { toast: true });
    return null;
  }
  const reference = `var(${key})`;
  const ok = runBatch(
    (next) => {
      next.variables = { ...(next.variables ?? {}), [key]: currentValue!.trim() };
      if (owner.kind === "shared") {
        const shared = (next.shared ??= {});
        const styles = (shared[owner.name] ??= {});
        styles[owner.property] = reference;
      } else {
        const rule = v2.findRule(next, owner.id, owner.states, selectedKind(owner.id));
        if (rule && rule.styles[owner.property] !== undefined) {
          v2.setRuleStyle(next, owner.id, owner.states, owner.property, reference, selectedKind(owner.id));
        } else if (rule?.shared && next.shared?.[rule.shared]?.[owner.property] !== undefined) {
          next.shared[rule.shared][owner.property] = reference;
        } else {
          // 值来自计算值：在本规则新建一条声明覆盖它。
          v2.setRuleStyle(next, owner.id, owner.states, owner.property, reference, selectedKind(owner.id));
        }
      }
    },
    `已把 ${owner.property} 提取为变量 ${key}，并替换为 var(${key})`,
  );
  return ok ? key : null;
}

/* ------------------------------------------------------------ 共享样式提取 / 覆盖 */

export function createSharedFromRule(id: string, states: string[], rawName?: string): string | null {
  const s = useStudio.getState();
  const draft = s.draft;
  if (!draft) return null;
  if (isThemeReadonly(s)) {
    s.mutate(() => undefined);
    return null;
  }
  const rule = v2.findRule(draft, id, states, selectedKind(id));
  if (!rule || Object.keys(rule.styles ?? {}).length === 0) {
    s.setStatus("当前状态的组件还没有本地声明可提取（先设置属性）", true, { toast: true });
    return null;
  }
  const shared = draft.shared ?? {};
  let name = (rawName ?? "").trim();
  if (!name) {
    let index = 1;
    while (Object.hasOwn(shared, `shared-${index}`)) index += 1;
    name = `shared-${index}`;
  }
  if (name.length > 48) {
    s.setStatus("共享样式名最多 48 个字符", true, { toast: true });
    return null;
  }
  if (Object.hasOwn(shared, name)) {
    s.setStatus(`共享样式名已存在：${name}`, true, { toast: true });
    return null;
  }
  const styles = { ...rule.styles };
  const hadImportant = rule.important?.filter((prop) => Object.hasOwn(styles, prop)) ?? [];
  const ok = runBatch(
    (next) => {
      const target = (next.shared ??= {});
      target[name] = styles;
      const nextRule = v2.findRule(next, id, states, selectedKind(id));
      if (!nextRule) return;
      nextRule.styles = {};
      nextRule.shared = name;
      if (hadImportant.length && nextRule.important) {
        nextRule.important = nextRule.important.filter((prop) => !hadImportant.includes(prop));
        if (!nextRule.important.length) delete nextRule.important;
      }
    },
    `已从 ${id} 提取共享样式「${name}」（${Object.keys(styles).length} 条声明，一步可撤销）`,
  );
  return ok ? name : null;
}

export function removeLocalOverride(id: string, states: string[], property: string): boolean {
  return runBatch(
    (draft) => {
      v2.setRuleStyle(draft, id, states, property, "", selectedKind(id));
    },
    `已移除本地覆盖 ${property}，回退到共享样式`,
  );
}

export function promoteOverrideToShared(
  sharedName: string,
  property: string,
  value: string,
  source?: { id: string; states: string[] },
): boolean {
  const next = value.trim();
  if (!next) {
    useStudio.getState().setStatus("共享样式的值不能为空；删除声明请在共享样式里操作", true, { toast: true });
    return false;
  }
  return runBatch(
    (draft) => {
      const shared = (draft.shared ??= {});
      const styles = (shared[sharedName] ??= {});
      styles[property] = next;
      if (source) {
        const rule = v2.findRule(draft, source.id, source.states, selectedKind(source.id));
        if (rule && rule.styles) {
          delete rule.styles[property];
          if (rule.important) {
            rule.important = rule.important.filter((prop) => prop !== property);
            if (!rule.important.length) delete rule.important;
          }
        }
      }
    },
    `已把 ${property}: ${next} 提升到共享样式「${sharedName}」`,
  );
}

/* ------------------------------------------------------------ 减少动态效果 / 关键帧 */

export const MOTION_FILE = "motion.css";

export function selectorForRule(theme: ThemeV2, id: string, states: string[], kind?: string): string | null {
  const probe: ThemeV2 = {
    ...theme,
    variables: {},
    tokens: {},
    shared: {},
    files: {},
    components: [{ id, states: [...states].sort(), styles: { color: "red" }, ...(kind ? { kind } : {}) }],
  };
  const { css } = v2.compileTheme(probe, { rootSelector: "ROOT" });
  const match = /\nROOT ([^\n{]+) \{/.exec(css);
  return match ? match[1].trim() : null;
}

export function ruleHasReducedMotion(theme: ThemeV2, id: string, states: string[], kind?: string): boolean {
  const markerId = markerIdFor(id, states, kind);
  for (const text of Object.values(theme.files ?? {})) {
    if (typeof text === "string" && text.includes(`v2i:reduced-motion:${markerId}:start`)) return true;
  }
  return false;
}

export function applyReducedMotion(id: string, states: string[], kind: string | undefined, enabled: boolean): boolean {
  const s = useStudio.getState();
  const draft = s.draft;
  if (!draft) return false;
  if (isThemeReadonly(s)) {
    s.mutate(() => undefined);
    return false;
  }
  const selector = selectorForRule(draft, id, states, kind);
  if (!selector) {
    s.setStatus("无法为当前目标生成稳定选择器（自定义 dom 目标请直接在源码里写 @media）", true, { toast: true });
    return false;
  }
  const markerId = markerIdFor(id, states, kind);
  const block = enabled ? buildReducedMotionBlock(markerId, selector) : null;
  const ok = runBatch(
    (next) => {
      const files = { ...(next.files ?? {}) };
      const current = typeof files[MOTION_FILE] === "string" ? files[MOTION_FILE] : "";
      const updated = upsertManagedBlock(current, markerId, block);
      if (updated.trim()) files[MOTION_FILE] = updated;
      else delete files[MOTION_FILE];
      next.files = files;
    },
    enabled
      ? `已为 ${id} 添加 prefers-reduced-motion 覆盖（${MOTION_FILE}）`
      : `已移除 ${id} 的 prefers-reduced-motion 覆盖`,
  );
  return ok;
}

export function addKeyframesBlock(name: string, body?: string): boolean {
  const s = useStudio.getState();
  const draft = s.draft;
  if (!draft) return false;
  if (isThemeReadonly(s)) {
    s.mutate(() => undefined);
    return false;
  }
  const clean = name.trim();
  if (!/^[A-Za-z_][\w-]*$/.test(clean)) {
    s.setStatus("关键帧名称只允许字母、数字、连字符，且不能以数字开头", true, { toast: true });
    return false;
  }
  const exists = Object.values(draft.files ?? {}).some(
    (text) => typeof text === "string" && new RegExp(`@(?:-webkit-)?keyframes\\s+${clean}\\b`).test(text),
  );
  if (exists) {
    s.setStatus(`关键帧 @keyframes ${clean} 已存在`, true, { toast: true });
    return false;
  }
  const inner =
    (body ?? "").trim() ||
    "  from { opacity: 0; transform: translateY(4px); }\n  to { opacity: 1; transform: none; }";
  const block = `/* v2i:keyframes:${clean}:start */\n@keyframes ${clean} {\n${inner}\n}\n/* v2i:keyframes:${clean}:end */`;
  return runBatch(
    (next) => {
      const files = { ...(next.files ?? {}) };
      const current = typeof files[MOTION_FILE] === "string" ? files[MOTION_FILE] : "";
      const base = current.replace(/\s+$/, "");
      files[MOTION_FILE] = `${base ? `${base}\n\n` : ""}${block}\n`;
      next.files = files;
    },
    `已在 ${MOTION_FILE} 创建 @keyframes ${clean}`,
  );
}

/** 组件在源码里的定位（主题文件内能搜到选择器时）。 */
export function jumpToRuleSource(theme: ThemeV2, id: string, catalog: Array<{ id: string; selector: string }>): boolean {
  const target = v2.locateComponentSource(theme, id, catalog as never);
  if (!target) {
    useStudio.getState().setStatus(`源码文件里没有找到 ${id} 对应的选择器`, false, { toast: false });
    return false;
  }
  useStudio.getState().requestEditorJump(target.file, target.line);
  return true;
}

/** 拖拽时的预览 + 单步提交器：预览走 undo:false，松手时回退并只产生一步撤销。 */
export function useThemeWriter(): ThemeWriter {
  const ref = useRef<{ active: boolean; snapshot: ThemeV2 | null; readonly: boolean }>({
    active: false,
    snapshot: null,
    readonly: false,
  });
  return useMemo<ThemeWriter>(
    () => ({
      write(mutator, message) {
        const s = useStudio.getState();
        if (!s.draft) return false;
        if (isThemeReadonly(s)) {
          s.mutate(() => undefined);
          return false;
        }
        s.mutate((raw) => mutator(raw as ThemeV2));
        if (message) s.setStatus(message);
        return true;
      },
      begin() {
        const s = useStudio.getState();
        const readonly = isThemeReadonly(s);
        ref.current = {
          active: true,
          snapshot: readonly || !s.draft ? null : v2.clone(s.draft),
          readonly,
        };
      },
      live(mutator) {
        const { active, snapshot } = ref.current;
        if (!active || !snapshot) return;
        const s = useStudio.getState();
        const next = v2.clone(snapshot);
        mutator(next);
        s.applyDraft(next, { undo: false, schedule: true });
      },
      end(mutator, message) {
        const state = ref.current;
        ref.current = { active: false, snapshot: null, readonly: false };
        const s = useStudio.getState();
        if (state.active) {
          if (state.readonly) {
            s.mutate(() => undefined);
            return;
          }
          if (state.snapshot) {
            if (s.draft && !v2.deepEqual(s.draft, state.snapshot)) {
              s.applyDraft(state.snapshot, { undo: false, schedule: false });
            }
            const probe = v2.clone(state.snapshot);
            mutator(probe);
            if (v2.deepEqual(probe, state.snapshot)) return;
          }
        } else if (isThemeReadonly(s)) {
          s.mutate(() => undefined);
          return;
        }
        s.mutate((raw) => mutator(raw as ThemeV2));
        if (message) s.setStatus(message);
      },
      cancel() {
        const state = ref.current;
        ref.current = { active: false, snapshot: null, readonly: false };
        if (!state.active || !state.snapshot) return;
        const s = useStudio.getState();
        if (s.draft && !v2.deepEqual(s.draft, state.snapshot)) {
          s.applyDraft(state.snapshot, { undo: false, schedule: false });
        }
      },
    }),
    [],
  );
}

/** 跨标签聚焦（变量 / 共享样式）：由 PropertiesTab 触发，对应标签挂载时消费。 */
export function focusRightTab(tab: "vars" | "shared", target?: { variable?: string; shared?: string }): void {
  const state = useStudio.getState();
  if (tab === "vars" && target?.variable) {
    useInspectorBridge.getState().focusVariable(target.variable);
  } else if (tab === "shared") {
    useInspectorBridge.getState().focusShared(target?.shared ?? null);
  }
  state.setRightTab(tab);
}
