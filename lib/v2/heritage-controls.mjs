// Dropdowns, inspector and usage popovers can live outside the chat subtree.
const items = `:is(.composer-menu-entry,.composer-menu-back,.composer-plus-item,.composer-model-option,.composer-model-rail-item,.composer-ac-item,.plan-approval-menu-item,.settings-font-item,.settings-theme-option,.settings-language-option,.settings-menu-select-option,.settings-nav-item,.context-menu-item)`;
const triggers = `:is(.composer-toolbar .mode-chip,.composer-toolbar .composer-model-thinking-chip,.composer-plus > .icon-btn,.session-context-toggle,.settings-theme-trigger,.settings-language-trigger,.settings-font-trigger,.settings-menu-select-trigger,.context-inspector-trigger,.turn-usage-capsule)`;
const enabled = ':not(:disabled,[aria-disabled="true"])';

export const controls = root => ({
  'menus.css': `${root} {
  & :is(.composer-model-thinking-menu,.composer-mode-menu,.composer-permission-menu,.composer-plus-menu,.composer-autocomplete,.composer-expert-hover-card,.model-context-hud,.plan-approval-menu,.settings-dialog,.settings-font-menu,.settings-language-menu,.settings-theme-menu,.settings-menu-select-menu,.agent-capability-menu,.session-context-surface,.session-context-dialog,.context-inspector-popover,.turn-usage-popover) {
    background: linear-gradient(#c9edff,#f8fcff 28px,#fff); border: 1px solid #528fc1; border-radius: var(--h-panel); box-shadow: inset 0 0 0 1px white,inset 0 0 0 3px #deeffd,0 4px 12px #123f6b36; font-family: var(--font-sans);
  }
  & ${items} { border-radius: var(--h-small); }
  & ${items}${enabled}:is(:hover,:focus-visible,.is-active,.kb-active) { background: var(--h-plate); box-shadow: var(--h-edge); color: var(--ds-text-primary); }
  & ${items}${enabled}:is(.active,.is-current,[aria-checked="true"],[aria-selected="true"]) { background: var(--h-active); color: var(--ds-text-primary); box-shadow: inset 3px 0 var(--ds-accent),var(--h-edge); font-weight: 600; }
  & ${triggers} { color: var(--ds-text-primary); border-radius: var(--h-small) !important; background: var(--h-plate); box-shadow: var(--h-edge); }
  & .composer-toolbar :is(.mode-chip,.composer-model-thinking-chip)${enabled} { color: var(--ds-text-primary) !important; }
  & ${triggers}${enabled}:is(:hover,:active,.active,[aria-expanded="true"]) { background: var(--h-active) !important; outline: 1px solid var(--ds-accent); outline-offset: -1px; }
  & :is(.composer-model-rail,.composer-model-reasoning,.composer-menu-separator,.composer-ac-footer,.settings-nav.sidebar-surface) { background: var(--h-plate); border-color: var(--ds-border-default); }
  & :is(.composer-model-search,.composer-thinking-rail,.settings-search,.settings-font-search,.settings-language-search,.settings-theme-search,.agent-capability-search-wrap,.provider-models-search,.settings-shell-full .field-input,.settings-shell-full .field-select,.settings-instruction-editor) { background: var(--ds-bg-inset); border-radius: var(--h-small); border-color: var(--ds-border-strong); caret-color: var(--ds-accent); }
  & :is(.composer-model-group-label,.composer-mode-menu-group,.composer-plus-menu-section,.composer-model-reasoning-label,.settings-nav-group-label,.settings-card-heading,.settings-font-group-label) { color: var(--ds-accent); font-family: var(--h-title); font-weight: 700; }
  & :is(.composer-model-option.active .composer-model-label,.composer-mode-chip[data-mode="agent"] .composer-mode-chip-label,.composer-ac-hl,.composer-ac-item[aria-selected="true"] .composer-ac-name,.composer-expert-card-name,.settings-theme-check,.settings-language-check,.settings-font-check,.settings-menu-select-check) { color: var(--ds-accent); font-weight: 700; }
  & :is(.composer-model-rail-count,.composer-model-option-ctx,.composer-model-thinking-level,.composer-menu-entry-value,.composer-ac-path) { color: var(--ds-info); font-variant-numeric: tabular-nums; }
  & :is(.composer-permission .mode-chip,.composer-permission-menu .composer-plus-item.active) > svg { color: var(--ds-warning); }
  & .composer-model-row[data-adjustable]:hover { background: var(--h-plate); border-radius: var(--h-small); }
  & .model-context-scrub:is(:hover,:focus-visible,[data-adjusting],[data-capped]) { color: var(--ds-accent); background: var(--ds-bg-inset); }
  & .composer-thinking-thumb { background: var(--h-active); border-radius: var(--h-small); box-shadow: var(--h-edge); }
  & .composer-thinking-tick.active { color: var(--ds-text-primary); font-weight: 700; }
  & .composer-thinking-tick[data-hovered] { color: var(--ds-accent); text-decoration: underline; }
  & :is(.composer-thinking-rail,.composer-model-search,.settings-search):focus-within { outline: 2px solid var(--ds-focus); }
  & :is(.settings-shell,.settings-shell-full,.settings-content) { background: var(--ds-bg-primary); }
  & :is(.settings-row,.shortcut-row,.agent-capability-row,.model-provider-row,.settings-segment-item.active) { background: var(--h-plate); border-radius: var(--h-small); box-shadow: var(--h-edge); }
  & :is(.settings-row,.shortcut-row,.agent-capability-row,.model-provider-row):is(:hover,:focus-within) { background: var(--h-active); }
  & .settings-toggle.on { background: var(--ds-accent); }
  & .settings-toggle.on .settings-toggle-thumb { background: var(--ds-bg-primary); }
  & .settings-font-size-slider input { accent-color: var(--ds-accent); }
}`,
  'references.css': `${root} {
  & .composer-input-wrap { border-radius: 6px 6px 0 0; box-shadow: inset 0 2px 4px #457baa35; }
  & .composer-toolbar { background: var(--h-plate); border-radius: 0 0 6px 6px; box-shadow: inset 0 1px #92bad7,inset 0 -1px #6897ba,inset 1px 0 #6897ba,inset -1px 0 #6897ba; }
  & .composer-input { color: var(--ds-text-primary); font-family: Tahoma,"Microsoft YaHei UI","PingFang SC",sans-serif; }
  & :is(.send-btn,.stop-btn) { border-radius: var(--h-small); }
  & .send-btn:enabled { color: white; background: linear-gradient(#1774b9,#105b9c 48%,#054b8b 50%,#076ab0); box-shadow: inset 0 0 0 1px #084e8e,inset 0 2px #9edfff; }
  & .send-btn:enabled:active { background: #084e8e; box-shadow: inset 0 2px 3px #052c56; }
  & .composer-toolbar .send-btn:disabled { background: linear-gradient(#fff,#dbe8f3); color: #536879; box-shadow: inset 0 0 0 1px #8ba9bf; }
  & :is(.sidebar-primary-item,.sidebar-session-group-title,.thread-item-main,.mode-chip)${enabled}:active { box-shadow: inset 0 1px 3px #27527766; }
  @media (prefers-reduced-motion: reduce) {
    & :is(.sidebar-primary-item,.thread-item,.composer-shell,.send-btn) { transition: none; }
  }
  & .composer-shell.is-drop-target { outline: 2px dashed var(--ds-info); outline-offset: -3px; }
  & .composer-input::selection { color: var(--ds-bg-primary); background: var(--ds-accent); }
  & :is(.composer-chip,.composer-expert-chip,.directory-reference-card,.chat-command-chip) { --h-tag: var(--ds-info); }
  & :is(.composer-chip[data-kind="agent"],.composer-chip[data-task-mode="goal"],.composer-expert-chip) { --h-tag: var(--ds-success); }
  & :is(.composer-chip[data-kind="skill"],.composer-chip[data-kind="session"],.composer-chip[data-task-mode="plan"]) { --h-tag: var(--ds-purple); }
  & :is(.composer-chip[data-kind="dir"],.composer-chip[data-kind="archive"],.directory-reference-card) { --h-tag: var(--ds-warning); }
  & .composer-expert-chip.is-unavailable { --h-tag: var(--ds-error); }
  & :is(.composer-input,.message-row.user) .composer-chip, & :is(.composer-expert-chip,.directory-reference-card,.chat-command-chip) {
    color: var(--ds-text-primary); background: color-mix(in srgb,var(--h-tag) 10%,var(--ds-bg-composer)); box-shadow: inset 2px 0 var(--h-tag),inset 0 0 0 1px var(--ds-border-default); border-radius: var(--h-small);
  }
  & :is(.composer-chip-icon,.composer-chip-extra,.directory-reference-type) { color: var(--h-tag); }
  & .composer-chip-icon[data-mono] { font-family: var(--h-mono); }
  & :is(.composer-chip,.composer-expert-chip,.directory-reference-card,.chat-command-chip):is(:hover,:focus-within) { outline: 1px solid var(--h-tag); }
  & :is(.composer-chip-remove,.composer-expert-chip-remove,.directory-reference-remove):is(:hover,:focus-visible) { color: var(--ds-error); background: var(--ds-bg-composer); }
  & :is(.composer-queued-prompt,.composer-directory-drop,.subagent-topology-node-header) { border-radius: var(--h-small); background: var(--h-plate); }
  & .subagent-topology-node-title { font-family: var(--h-title); color: var(--ds-accent); }
  & .subagent-topology-node:is(.outcome-failed,.outcome-denied) .subagent-topology-node-title { color: var(--ds-error); }
  & .send-btn:enabled:hover { outline: 2px solid var(--ds-accent); outline-offset: 2px; }
  & :is(button,[role="button"],[role="option"],[role="slider"],[role="menuitem"],a,input,textarea,select):focus-visible, & ${items}.kb-active { outline: 2px solid var(--ds-focus); outline-offset: -2px; }
  & :is(.send-btn,.btn-primary,.settings-toggle.on):focus-visible { outline: 2px solid var(--ds-bg-primary); outline-offset: -3px; box-shadow: 0 0 0 2px var(--ds-focus); }
  & :is(button:not(.tool-row-header),.composer-plus-item,.composer-menu-entry,.settings-menu-select-option):is(:disabled,[aria-disabled="true"]) { color: var(--ds-text-faint); background: var(--ds-bg-inset); box-shadow: none; opacity: 1; }
  & :is(input,textarea,[contenteditable])[aria-invalid="true"] { outline: 2px solid var(--ds-error); }
}`,
  'context.css': `${root} {
  & .session-context-card.panel-card { border-radius: var(--h-panel); background: transparent; }
  & .session-context-heading { box-shadow: inset 0 -1px var(--ds-border-strong); }
  & :is(.session-context-branch,.session-context-count,.session-context-inline-value,.session-context-inline-status.badge,.session-context-preview,.session-context-roster,.session-context-todo-body,.context-inspector-kpis,.usage-call-body) { background: var(--ds-bg-inset); border-radius: var(--h-small); }
  & :is(.session-context-group-head,.usage-call-toggle,.context-inspector-summary) { background: var(--h-plate); border-radius: var(--h-small); }
  & :is(.session-context-open,.session-context-disclose,.session-context-row,.usage-call-toggle)${enabled}:is(:hover,[aria-expanded="true"]) { background: var(--h-active); color: var(--ds-text-primary); }
  & :is(.session-context-delegate-name,.session-context-more,.session-context-disclose[aria-expanded="true"] .session-context-icon,.session-context-branch svg,.context-inspector-heading-value) { color: var(--ds-accent); }
  & .session-context-read-error { color: var(--ds-error); }
  & .session-context-resize:is(:hover,:focus-visible)::after { background: var(--ds-accent); }
  & :is(.usage-metric > :last-child,.usage-cache-rate strong,.context-inspector-summary-row strong,.context-inspector-kpis strong,.session-context-count,.context-inspector-ring-value,.thread-item-last-reply,.settings-font-size-percent) { font-family: var(--h-mono); font-variant-numeric: tabular-nums; }
  & .usage-details { --usage-input: var(--ds-info); --usage-output: var(--ds-purple); --usage-hit: var(--ds-success); --usage-miss: var(--ds-warning); --usage-write: var(--ds-error); --usage-rate: var(--ds-success); }
  & :is(.context-capacity-track,.usage-cache-bar) { background: var(--ds-bg-inset); border-radius: var(--h-small); box-shadow: inset 0 0 0 1px var(--ds-border-default); }
  & .context-capacity-track > span { background: var(--h-meter); }
  & .context-inspector-summary-row[data-compaction-due="true"] strong { color: var(--ds-warning); }
}`,
});
