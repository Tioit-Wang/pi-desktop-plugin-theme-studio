export const IMPORTED_FILE: string;
export const SOURCE_KEY: string;

export type SourceInfo = {
  format?: string;
  name?: string;
  file: string;
  locked: boolean;
  explicit: boolean;
  originalCss: string | null;
  hasOriginal: boolean;
  missing: boolean;
};

export type CssDeclaration = {
  id: string;
  ruleIndex: number;
  selector: string;
  property: string;
  value: string;
  important: boolean;
  start: number;
  end: number;
  semicolonEnd: number;
  valueStart: number;
  valueEnd: number;
  raw: string;
};

export type CssRule = {
  index: number;
  kind: "rule";
  selector: string;
  start: number;
  end: number;
  bodyStart: number;
  bodyEnd: number;
  declarations: CssDeclaration[];
  opaque: CssOpaque[];
};

export type CssOpaque = {
  kind: "raw" | "at-rule" | "nested";
  start: number;
  end: number;
  raw: string;
  header?: string;
  ruleIndex?: number;
  reason?: string;
};

export type CssParseResult = {
  length: number;
  rules: CssRule[];
  declarations: CssDeclaration[];
  opaque: CssOpaque[];
};

export type DeclarationSummary = {
  id: string;
  selector: string;
  property: string;
  value: string;
  important: boolean;
  line: number;
};

export function sourceInfo(theme: unknown): SourceInfo;
export function isImportedFileLocked(theme: unknown, file: string): boolean;
export function markImportedSource<T>(theme: T, options?: {
  format?: string;
  name?: string;
  file?: string;
  originalCss?: string;
  locked?: boolean;
}): T;
export function withSourceLock<T>(theme: T, locked: boolean): T;
export function parseCss(css: string): CssParseResult;
export function safeDeclarations(css: string): CssDeclaration[];
export function normalizeSafeValue(value: unknown): string;
export function updateCssDeclaration(css: string, declaration: CssDeclaration, nextValue: string): string;
export function removeCssDeclaration(css: string, declaration: CssDeclaration): string;
export function upsertCssDeclaration(css: string, selector: string, property: string, nextValue: string): string;
export function declarationList(css: string): DeclarationSummary[];
