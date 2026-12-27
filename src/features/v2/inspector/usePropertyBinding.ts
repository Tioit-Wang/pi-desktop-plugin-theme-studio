import { useMemo, useRef } from "react";

import { applyStyleToDraft, useThemeWriter } from "@/features/v2/inspector/actions";
import type { ThemeV2 } from "@/lib/v2-types";
import * as v2 from "@/lib/v2-utils";
import { useStudio } from "@/store/studio-store";

export type StyleTarget =
  | { kind: "rule"; id: string; states: string[] }
  | { kind: "shared"; name: string }
  | { kind: "variable"; key: string }
  | { kind: "multi"; ids: string[] };

export type PropertyBinding = {
  /** 单步提交（一步撤销）。 */
  commit: (next: string) => void;
  /** 拖动预览开始 / 更新 / 取消。 */
  start: () => void;
  live: (next: string) => void;
  cancel: () => void;
};

/**
 * 把「某个目标上的某条属性」包装成可预览、单步撤销的写入器：
 * - 组件规则：复用 store 的 kind 默认逻辑；
 * - 共享样式 / 变量：直接改对应字段；
 * - 多选：一次 mutate 批量写入每个组件的默认状态。
 */
export function usePropertyBinding(
  target: StyleTarget,
  property: string,
  options: { statesFor?: (id: string) => string[] } = {},
): PropertyBinding {
  const writer = useThemeWriter();
  const latest = useRef({ target, property, statesFor: options.statesFor });
  latest.current = { target, property, statesFor: options.statesFor };

  return useMemo<PropertyBinding>(() => {
    const apply = (draft: ThemeV2, next: string): boolean => {
      const { target: current, property: rawProperty, statesFor } = latest.current;
      const value = next.trim();
      if (current.kind === "variable") {
        if (!v2.isValidVariableKey(current.key)) return false;
        const vars = (draft.variables ??= {});
        if (!value) return false;
        vars[current.key] = value;
        return true;
      }
      const prop = v2.normalizePropertyName(rawProperty);
      if (!prop || !v2.isValidPropertyName(prop)) return false;
      if (current.kind === "rule") {
        return applyStyleToDraft(draft, current.id, current.states, prop, value);
      }
      if (current.kind === "shared") {
        const shared = (draft.shared ??= {});
        const styles = (shared[current.name] ??= {});
        if (value) styles[prop] = value;
        else delete styles[prop];
        return true;
      }
      for (const id of current.ids) {
        applyStyleToDraft(draft, id, statesFor ? statesFor(id) : [], prop, value);
      }
      return true;
    };

    const validate = (next: string): boolean => {
      const { target: current, property: rawProperty } = latest.current;
      if (current.kind === "variable") {
        if (!next.trim()) {
          useStudio.getState().setStatus("变量值不能为空；删除变量请用变量行的删除按钮", true, { toast: false });
          return false;
        }
        return true;
      }
      const prop = v2.normalizePropertyName(rawProperty);
      if (!prop || !v2.isValidPropertyName(prop)) {
        useStudio.getState().setStatus(`属性名不合法（需 kebab-case 或 --custom）：${rawProperty}`, true, { toast: true });
        return false;
      }
      return true;
    };

    return {
      commit(next) {
        if (!validate(next)) return;
        writer.end((draft) => {
          apply(draft, next);
        });
      },
      start() {
        writer.begin();
      },
      live(next) {
        writer.live((draft) => {
          apply(draft, next);
        });
      },
      cancel() {
        writer.cancel();
      },
    };
  }, [writer]);
}

export type PreviewHandlers = {
  onPreviewStart?: () => void;
  onPreview?: (next: string) => void;
  onPreviewCancel?: () => void;
};

export function previewHandlers(binding: PropertyBinding): PreviewHandlers {
  return {
    onPreviewStart: binding.start,
    onPreview: binding.live,
    onPreviewCancel: binding.cancel,
  };
}
