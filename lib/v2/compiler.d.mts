import type { Design, SerializeOptions } from '../theme-core.mjs';

export type Styles = Record<string, string>;
export type ComponentRule = {
  id: string;
  states?: string[];
  kind?: string;
  shared?: string;
  styles: Styles;
  important?: string[];
};
export type ThemeInput = Design & {
  base: string;
  schemaVersion?: number;
  variables?: Styles;
  shared?: Record<string, Styles>;
  components?: ComponentRule[];
  files?: Record<string, string>;
};
export type ThemeV2 = ThemeInput & {
  schemaVersion: 2;
  variables: Styles;
  shared: Record<string, Styles>;
  components: ComponentRule[];
  files: Record<string, string>;
};
export type Source = {
  type: 'core' | 'component' | 'file' | 'variables';
  file?: string;
  index?: number;
  id?: string;
  selector?: string;
  start: number;
  end: number;
  startLine: number;
  endLine: number;
};
export type Diagnostic = {
  severity: 'warning'; code: string; message: string;
  index?: number; id?: string; previous?: Partial<Source>;
};
export const catalog: { id: string; label: string; selector: string; states: string[] }[];
export function compile(theme: ThemeInput, opts?: SerializeOptions): {
  css: string; diagnostics: Diagnostic[]; sources: Source[];
};
export function migrateTheme<T extends ThemeInput>(theme: T): Omit<T, 'schemaVersion'> & ThemeV2;
export function detachShared<T extends ThemeInput>(theme: T, index: number): Omit<T, 'schemaVersion'> & ThemeV2;
export function variableGroups(theme: ThemeInput): { id: string; label: string; keys: string[] }[];
export function references(theme: ThemeInput, key: string): { path: string[]; offset: number }[];
