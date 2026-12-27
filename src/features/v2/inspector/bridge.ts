import { create } from "zustand";

/** 检查器内部的小桥：属性面板跳到「变量 / 共享」时带上要聚焦的目标。 */
export const useInspectorBridge = create<{
  variable: string | null;
  shared: string | null;
  nonce: number;
  focusVariable: (key: string | null) => void;
  focusShared: (name: string | null) => void;
}>((set) => ({
  variable: null,
  shared: null,
  nonce: 0,
  focusVariable: (variable) => set((state) => ({ variable, nonce: state.nonce + 1 })),
  focusShared: (shared) => set((state) => ({ shared, nonce: state.nonce + 1 })),
}));
