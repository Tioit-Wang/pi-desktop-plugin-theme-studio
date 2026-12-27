import { useLive } from "@/lib/live-canvas";
import { useStudio } from "@/store/studio-store";

/**
 * 统一当前选区：
 * - 列表 / 树 / store 的 selection 是主来源（支持多选）；
 * - 画布实时点选由 useLive().picked 提供，store 尚未同步时也能作为单选的兜底。
 */
export function useEffectiveSelection() {
  const selection = useStudio((state) => state.selection);
  const primary = useStudio((state) => state.primary);
  const selectedStates = useStudio((state) => state.selectedStates);
  const picked = useLive((state) => state.picked);
  const ready = useLive((state) => state.ready);
  const liveId = picked?.id ?? null;
  const ids = selection.length ? selection : liveId ? [liveId] : [];
  const active = primary ?? liveId;
  const synced = Boolean(active && primary === active);
  const activePicked = picked && picked.id === active ? picked : null;
  return {
    ids,
    active: active ?? null,
    states: synced ? selectedStates : [],
    picked: activePicked,
    ready,
    synced,
  };
}
