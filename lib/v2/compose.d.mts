import type { ThemeInput, ThemeV2 } from './compiler.mjs';

/** Throws an Error with code 'CONFLICT' and paths: string[][] on unsafe composition. */
export function composeComponents<T extends ThemeInput>(
  target: T, source: ThemeInput, ids: readonly string[],
): Omit<T, 'schemaVersion'> & ThemeV2;
