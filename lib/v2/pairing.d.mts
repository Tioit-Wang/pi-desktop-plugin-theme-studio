export const PAIR_KEY: string;
export const PAIR_VERSION: number;

export type SchemeBase = "dark" | "light";

export type PairInfo<T = Record<string, unknown>> = {
  paired: boolean;
  currentBase: SchemeBase;
  counterpartBase?: SchemeBase;
  counterpart: T | null;
  version: number;
};

export function pairBaseOf(base: string): SchemeBase;
export function attachPair<T>(theme: T, counterpart: Record<string, unknown>): T;
export function mirrorAsCounterpart<T>(theme: T): T;
export function pairInfo<T = Record<string, unknown>>(theme: unknown): PairInfo<T>;
export function detachPair<T>(theme: T): T;
export function variantTheme<T>(theme: T, base?: string): T | null;
export function themeVariants<T>(theme: T): T[];
export function updateVariant<T>(theme: T, base: string, updater: (variant: T) => void): T;
export function sanitizePair<T>(theme: T): T;
