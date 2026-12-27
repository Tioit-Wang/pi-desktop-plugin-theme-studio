import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { css, cssCompletionSource } from "@codemirror/lang-css";
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from "@codemirror/language";
import { lintGutter, linter, type Diagnostic as CmDiagnostic } from "@codemirror/lint";
import { MergeView } from "@codemirror/merge";
import { highlightSelectionMatches, search, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState, type Extension, type Range } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { useEffect, useRef } from "react";

import { COMMON_PROPERTIES } from "@/lib/v2-types";

const highlightStyle = HighlightStyle.define([
  { tag: [tags.propertyName, tags.attributeName], color: "var(--ui-text)" },
  { tag: [tags.variableName, tags.definition(tags.variableName)], color: "var(--ui-accent)" },
  { tag: [tags.string, tags.special(tags.string)], color: "var(--ui-success)" },
  { tag: [tags.number, tags.unit], color: "var(--ui-warning)" },
  { tag: [tags.comment], color: "var(--ui-faint)", fontStyle: "italic" },
  { tag: [tags.punctuation, tags.operator], color: "var(--ui-muted)" },
  { tag: [tags.tagName, tags.className], color: "var(--ui-text-2)" },
  { tag: [tags.invalid], color: "var(--ui-error)" },
]);

const HOST_TOKENS = [
  "--ds-bg-primary",
  "--ds-bg-sidebar",
  "--ds-bg-sidebar-image",
  "--ds-bg-composer",
  "--ds-accent",
  "--ds-text-primary",
  "--ds-text-secondary",
  "--ds-text-muted",
  "--ds-text-faint",
  "--ds-border",
  "--ds-radius-md",
];

class ColorWidget extends WidgetType {
  constructor(
    readonly raw: string,
    readonly from: number,
    readonly to: number,
  ) {
    super();
  }
  eq(other: ColorWidget): boolean {
    return other.raw === this.raw && other.from === this.from;
  }
  toDOM(view: EditorView): HTMLElement {
    const input = document.createElement("input");
    input.type = "color";
    input.className = "cm-color-swatch";
    input.value =
      this.raw.length === 4
        ? `#${this.raw[1]}${this.raw[1]}${this.raw[2]}${this.raw[2]}${this.raw[3]}${this.raw[3]}`
        : this.raw.slice(0, 7);
    input.title = `${this.raw}（点击修改颜色）`;
    input.setAttribute("aria-label", `修改颜色 ${this.raw}`);
    input.addEventListener("input", () => {
      const next = /^#[0-9a-fA-F]{8}$/.test(this.raw)
        ? `${input.value}${this.raw.slice(7)}`
        : input.value;
      view.dispatch({ changes: { from: this.from, to: this.to, insert: next } });
    });
    return input;
  }
  ignoreEvent(): boolean {
    return true;
  }
}

function buildColorDecorations(view: EditorView): DecorationSet {
  const text = view.state.doc.toString();
  const ranges: Range<Decoration>[] = [];
  const pattern = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const before = text.slice(0, match.index);
    if (before.lastIndexOf("/*") > before.lastIndexOf("*/")) continue;
    const widget = new ColorWidget(match[0], match.index, match.index + match[0].length);
    ranges.push(Decoration.widget({ widget, side: 1 }).range(match.index + match[0].length));
  }
  return Decoration.set(ranges, true);
}

const colorSwatchPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildColorDecorations(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) this.decorations = buildColorDecorations(update.view);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

function makeCompletionSource(getVariables: () => string[], getSelectors: () => string[]) {
  return (context: CompletionContext): CompletionResult | null => {
    const word = context.matchBefore(/--[\w-]*|[\w-]+/);
    if (!word || (word.from === word.to && !context.explicit)) return null;
    const options: Completion[] = [];
    if (word.text.startsWith("--")) {
      for (const key of [...getVariables(), ...HOST_TOKENS]) {
        options.push({ label: key, type: "variable", detail: getVariables().includes(key) ? "主题变量" : "宿主 token" });
      }
    } else {
      const docBefore = context.state.doc.sliceString(0, word.from);
      const inBlock = docBefore.lastIndexOf("{") > docBefore.lastIndexOf("}");
      if (inBlock) {
        for (const prop of COMMON_PROPERTIES) options.push({ label: prop, type: "property" });
      } else {
        for (const selector of getSelectors()) options.push({ label: selector, type: "class", detail: "组件选择器" });
      }
    }
    if (!options.length) return null;
    return { from: word.from, options, validFor: /^[\w-]*$/ };
  };
}

export type EditorSelectionInfo = { file: string; text: string; line: number; column: number; selected: string };

export type CodeEditorProps = {
  file: string;
  value: string;
  readOnly?: boolean;
  jump?: { file: string; line: number; nonce: number } | null;
  onChange: (text: string) => void;
  onSelection?: (info: EditorSelectionInfo) => void;
  lint?: (text: string) => CmDiagnostic[];
  getVariables: () => string[];
  getSelectors: () => string[];
  onView?: (view: EditorView | null) => void;
};

function readOnlyExtensions(readOnly: boolean | undefined): Extension[] {
  return readOnly ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : [];
}

export function CodeEditor(props: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const lastSelection = useRef("");
  const readOnlyRef = useRef<Compartment | null>(null);
  if (!readOnlyRef.current) readOnlyRef.current = new Compartment();

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const readOnlyCompartment = readOnlyRef.current ?? (readOnlyRef.current = new Compartment());
    const extensions: Extension[] = [
      lineNumbers(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      history(),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      search({ top: true }),
      highlightSelectionMatches(),
      autocompletion({
        override: [
          makeCompletionSource(
            () => latest.current.getVariables(),
            () => latest.current.getSelectors(),
          ),
          cssCompletionSource,
        ],
        activateOnTyping: true,
      }),
      lintGutter(),
      linter(
        (view) => latest.current.lint?.(view.state.doc.toString()) ?? [],
        { delay: 350 },
      ),
      css(),
      syntaxHighlighting(highlightStyle),
      colorSwatchPlugin,
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ "aria-label": "CSS 源码编辑器" }),
      keymap.of([
        ...closeBracketsKeymap,
        ...defaultKeymap,
        ...searchKeymap,
        ...historyKeymap,
        ...completionKeymap,
        indentWithTab,
      ]),
      EditorState.tabSize.of(2),
      readOnlyCompartment.of(readOnlyExtensions(latest.current.readOnly)),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          latest.current.onChange(update.state.doc.toString());
        }
        if (update.docChanged || update.selectionSet) {
          const head = update.state.selection.main.head;
          const line = update.state.doc.lineAt(head);
          const selected = update.state.sliceDoc(
            update.state.selection.main.from,
            update.state.selection.main.to,
          );
          const info: EditorSelectionInfo = {
            file: latest.current.file,
            text: line.text,
            line: line.number,
            column: head - line.from + 1,
            selected,
          };
          const key = `${info.line}:${info.column}:${selected.length}`;
          if (key !== lastSelection.current) {
            lastSelection.current = key;
            latest.current.onSelection?.(info);
          }
        }
      }),
    ];
    const view = new EditorView({
      state: EditorState.create({ doc: latest.current.value, extensions }),
      parent: host,
    });
    viewRef.current = view;
    latest.current.onView?.(view);
    return () => {
      latest.current.onView?.(null);
      view.destroy();
      viewRef.current = null;
    };
    // 编辑器只创建一次；value / 回调 / 诊断通过 ref 同步。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || !readOnlyRef.current) return;
    view.dispatch({
      effects: readOnlyRef.current.reconfigure(readOnlyExtensions(props.readOnly)),
    });
  }, [props.readOnly]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== props.value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: props.value },
      });
    }
  }, [props.value]);

  useEffect(() => {
    const view = viewRef.current;
    const jump = props.jump;
    if (!view || !jump || jump.file !== props.file) return;
    const lineNumber = Math.max(1, Math.min(view.state.doc.lines, jump.line));
    const line = view.state.doc.line(lineNumber);
    view.dispatch({
      selection: { anchor: line.from, head: line.to },
      effects: EditorView.scrollIntoView(line.from, { y: "center" }),
    });
    view.focus();
  }, [props.jump, props.file]);

  return <div ref={hostRef} className="v2-cm h-full min-h-0 w-full" />;
}

export function CodeDiff({
  original,
  modified,
  label,
}: {
  original: string;
  modified: string;
  label: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const base = [lineNumbers(), css(), syntaxHighlighting(highlightStyle), EditorView.lineWrapping];
    const view = new MergeView({
      a: {
        doc: original,
        extensions: [...base, EditorState.readOnly.of(true), EditorView.editable.of(false)],
      },
      b: {
        doc: modified,
        extensions: [...base, EditorState.readOnly.of(true), EditorView.editable.of(false)],
      },
      parent: host,
      highlightChanges: true,
      gutter: true,
      collapseUnchanged: { margin: 3, minSize: 6 },
    });
    return () => view.destroy();
  }, [original, modified]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-6 flex-none items-center gap-2 border-b border-line px-2.5 text-[10px] text-faint">
        <span className="truncate">左：已保存（saved） · 右：当前草稿（draft） · {label}</span>
      </div>
      <div ref={hostRef} className="v2-cm min-h-0 flex-1 overflow-auto" />
    </div>
  );
}
