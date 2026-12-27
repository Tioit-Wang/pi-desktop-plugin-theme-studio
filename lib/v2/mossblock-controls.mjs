// Menus mount in document-level portals, not inside the toolbar or dialog.
// Keep these files separately editable in copies of the preset.
export const controls = {
  'menus.css': `:root[data-theme="dark"] {
  & :is(.composer-model-thinking-menu,.composer-mode-menu,.composer-permission-menu,.composer-plus-menu,.composer-autocomplete,.composer-expert-hover-card,.plan-approval-menu,.model-context-hud,
        .settings-dialog,.settings-font-menu,.settings-language-menu,.settings-theme-menu,.settings-menu-select-menu,.agent-capability-menu,
        .session-context-surface,.session-context-dialog,.context-inspector-popover,.turn-usage-popover) {
    border: 2px solid var(--ore-ink); border-radius: 0; box-shadow: var(--ore-popup);
    background: #2a3639; backdrop-filter: none;
  }
  & :is(.composer-mode-menu,.composer-permission-menu,.composer-plus-menu,.composer-model-rail,.settings-nav.sidebar-surface) {
    background: #222b2c var(--ore-stone) 0 0 / 72px 72px;
  }
  & :is(.composer-model-search,.composer-thinking-rail,.settings-search,.settings-font-search,.settings-language-search,.settings-theme-search,.agent-capability-search-wrap,.provider-models-search) {
    background: #141c1f; border-color: var(--ore-ink); border-radius: 0; box-shadow: var(--ore-inset); caret-color: var(--ore-moss);
  }
  & :is(.composer-model-search,.settings-search,.settings-font-search,.settings-language-search,.settings-theme-search,.agent-capability-search-wrap,.provider-models-search):focus-within {
    outline: 1px solid var(--ore-moss); outline-offset: -2px;
  }
  & :is(.composer-model-group-label,.composer-mode-menu-group,.composer-plus-menu-section,.settings-font-group-label,.composer-model-reasoning-label) {
    color: var(--ore-amber); font-family: var(--ore-type); font-weight: 700;
  }
  & :is(.composer-plus-item,.composer-menu-entry,.composer-menu-back,.composer-model-rail-item,.composer-model-row,.composer-model-option,.composer-model-search-clear,.composer-model-settings,.plan-approval-menu-item,
        .settings-font-item,.settings-language-option,.settings-theme-option,.settings-menu-select-option,.settings-nav-item) { border-radius: 0; }
  & :is(.composer-plus-item,.composer-menu-entry,.composer-menu-back,.composer-model-rail-item,.plan-approval-menu-item,.settings-font-item,.settings-language-option,.settings-theme-option,.settings-menu-select-option,.settings-nav-item):not(:disabled,[aria-disabled="true"]):is(:hover,:focus-visible,.is-active) {
    background: #415254; box-shadow: var(--ore-edge); color: #fff7da;
  }
  & :is(.composer-plus-item,.composer-model-rail-item,.settings-font-item,.settings-language-option,.settings-theme-option,.settings-menu-select-option,.settings-nav-item):is(.active,.is-current,[aria-checked="true"]):not(:disabled,[aria-disabled="true"]) {
    background: #354c32; color: var(--ore-moss); box-shadow: inset 3px 0 var(--ore-moss), inset 0 1px #577349, inset 0 -2px #192b19;
  }
  & :is(.composer-plus-item,.composer-model-rail-item,.settings-font-item,.settings-theme-option,.settings-language-option,.settings-menu-select-option,.settings-nav-item):is(.kb-active,.active:hover,.is-current.is-active,:focus-visible):not(:disabled,[aria-disabled="true"]) {
    outline: 1px solid var(--ore-amber); outline-offset: -1px; background-color: #414c3b;
  }
  & :is(.composer-plus-item,.composer-menu-entry,.settings-menu-select-option):is(:disabled,[aria-disabled="true"]) { color: var(--ds-text-faint); background: transparent; box-shadow: none; }
  & :is(.composer-plus-item.active svg,.composer-model-option.active .composer-model-label,.settings-nav-item.active .settings-nav-icon,.settings-theme-option.is-current .settings-theme-option-title) { color: var(--ore-moss); }
  & .composer-menu-separator { background: var(--ore-ink); box-shadow: 0 1px #ffffff21; }
  & .composer-model-rail { box-shadow: inset -2px 0 var(--ore-ink); }
  & .composer-model-rail-indicator { background: var(--ore-moss); border-radius: 0; }
  & :is(.composer-model-rail-count,.composer-model-option-ctx,.composer-model-thinking-level,.composer-menu-entry-value) { color: var(--ore-crystal); font-family: var(--ore-type); border-radius: 0; }
  & .composer-model-thinking-level { background: #172426; box-shadow: var(--ore-inset); }
  & .composer-model-thinking-icon { background: var(--ore-gem) center / contain no-repeat; image-rendering: pixelated; }
  & .composer-model-thinking-icon > svg { color: transparent; }
  & .composer-model-thinking-model { color: #e2fff6; }
  & .composer-model-label.is-alias { color: #cfede6; }
  & .composer-model-row[data-adjustable]:hover { background: #39494a; }
  & .model-context-scrub:is(:hover,:focus-visible,[data-capped],[data-adjusting]) { color: var(--ore-amber); background: #152022; box-shadow: var(--ore-inset); }
  & :is(.model-context-track,.model-context-track > *,.model-context-dot,.composer-model-option-badge) { border-radius: 0; }
  & .composer-model-reasoning { border-color: var(--ore-ink); background: #223033; }
  & .composer-thinking-thumb { border-radius: 0; background: #4b673f; box-shadow: var(--ore-edge); }
  & .composer-thinking-tick.active { color: #edffcd; font-weight: 700; text-shadow: 1px 1px #203a24; }
  & .composer-thinking-tick[data-hovered] { color: var(--ore-amber); }
  & .composer-thinking-rail:has(.composer-thinking-range:focus-visible) { outline: 2px solid var(--ore-amber); }
  & :is(.composer-model-settings,.composer-model-search-clear):hover { background: #445557; box-shadow: var(--ore-edge); }
  & .composer-mode-chip[data-mode="agent"] .composer-mode-chip-label { color: var(--ore-moss); font-weight: 700; }
  & .composer-mode-chip[data-mode="agent"]:not([data-planning]) .composer-mode-chip-face > svg,
  & .composer-chip[data-kind="agent"] .composer-chip-icon > svg {
    background: var(--ore-scout) center / contain no-repeat; color: transparent; image-rendering: pixelated;
  }
  & :is(.composer-toolbar,.settings-shell-full,.session-context-surface,.context-inspector-popover) button:focus-visible { outline: 2px solid var(--ore-amber); outline-offset: -2px; }
}`,
  'nodes.css': `:root[data-theme="dark"] {
  & .composer-input-wrap { border-radius: 0; }
  & .composer-input-wrap:focus-within { box-shadow: var(--ore-inset), inset 0 -2px #62884e; }
  & .composer-shell.is-drop-target { outline: 2px dashed var(--ore-crystal); outline-offset: -4px; }
  & .composer-input::selection { color: #f3ffdf; background: #496632; }
  & :is(.composer-chip,.composer-expert-chip,.chat-command-chip,.directory-reference-card) { --chip-hue: #bfd2ca; }
  & :is(.composer-chip[data-kind="agent"],.composer-chip[data-kind="sheet"],.composer-expert-chip,.composer-chip[data-task-mode="goal"]) { --chip-hue: var(--ore-moss); }
  & :is(.composer-chip[data-kind="skill"],.composer-chip[data-kind="task"][data-task-mode="plan"],.composer-chip[data-kind="session"]) { --chip-hue: var(--ore-geode); }
  & :is(.composer-chip[data-kind="dir"],.composer-chip[data-kind="archive"],.directory-reference-card) { --chip-hue: var(--ore-amber); }
  & :is(.composer-chip[data-kind="code"],.composer-chip[data-kind="image"],.composer-chip[data-kind="audio"],.composer-chip[data-kind="video"]) { --chip-hue: var(--ore-crystal); }
  & .composer-expert-chip.is-unavailable { --chip-hue: var(--ore-ruby); }
  & :is(.composer-input,.message-row.user) .composer-chip,
  & :is(.composer-expert-chip,.directory-reference-card,.chat-command-chip) {
    color: #f3f6e9; border-radius: 0; background: color-mix(in srgb, var(--chip-hue) 17%, #172023);
    box-shadow: inset 2px 0 var(--chip-hue), var(--ore-edge), 0 1px var(--ore-ink);
  }
  & :is(.composer-input,.message-row.user) .composer-chip:is(:hover,:focus-visible,:focus-within),
  & :is(.composer-expert-chip,.directory-reference-card,.chat-command-chip):hover {
    outline: 1px solid var(--chip-hue); outline-offset: -1px; background: color-mix(in srgb, var(--chip-hue) 24%, #172023);
  }
  & :is(.composer-chip-icon,.composer-chip-extra,.directory-reference-type) { color: var(--chip-hue); border-radius: 0; }
  & .composer-chip-icon[data-mono] { font-family: var(--ore-type); background: #142022; box-shadow: var(--ore-inset); }
  & :is(.composer-chip-remove,.directory-reference-remove,.composer-expert-chip-remove,.composer-expert-card-mode-pill,.composer-queued-prompt,.composer-directory-drop,.composer-ac-browse) { border-radius: 0; }
  & :is(.composer-chip-remove,.directory-reference-remove,.composer-expert-chip-remove):is(:hover,:focus-visible) { color: #ffcebe; background: #633e38; box-shadow: var(--ore-edge); }
  & .composer-ac-footer { border-color: var(--ore-ink); background: #1d272a; }
  & :is(.composer-ac-hl,.composer-ac-item[aria-selected="true"] .composer-ac-name) { color: var(--ore-amber); }
  & :is(.composer-ac-icon,.composer-ac-path,.composer-expert-card-name) { color: var(--ore-crystal); }
  & :is(.subagent-topology-root-icon,.subagent-topology-avatar,.subagent-topology-node-header,.subagent-stop-button) { border-radius: 0; }
  & .subagent-topology-node-title { color: var(--ore-moss); font-family: var(--ore-type); }
  & .subagent-topology-node-model { color: var(--ore-crystal); }
  & .subagent-topology-node-header:hover { background: #354346; box-shadow: var(--ore-edge); }
}`,
  'settings.css': `:root[data-theme="dark"] {
  & :is(.settings-shell,.settings-shell-full,.settings-content) { background: #192124; }
  & .settings-shell-full .settings-nav { border-radius: 0; box-shadow: inset -2px 0 var(--ore-ink); }
  & :is(.settings-nav-group-label,.settings-section-title,.settings-card-heading,.settings-page-heading h1) {
    color: var(--ore-amber); font-family: var(--ore-type); font-weight: 700; text-shadow: 1px 2px var(--ore-ink);
  }
  & :is(.settings-nav-icon,.settings-page-icon,.settings-icon-button,.settings-dialog-close,.settings-text-action,.shortcut-key-part,.settings-card-block,.settings-panel,.settings-row,.settings-row-control .field-select,.settings-segment,.settings-segment-item,.settings-toggle,.settings-toggle-thumb) { border-radius: 0; }
  & .settings-card-block { background: transparent; }
  & .settings-panel:not(:has(> .settings-row),.shortcut-map,.agent-capability-panel,.model-provider-panel),
  & :is(.settings-row,.shortcut-row,.agent-capability-row,.model-provider-row,.modes-settings-row) {
    background: #293538; border-radius: 0; box-shadow: var(--ore-edge), 0 2px var(--ore-ink);
  }
  & :is(.settings-row,.shortcut-row,.agent-capability-row,.model-provider-row,.modes-settings-row):is(:hover,:focus-within) { background: #334144; }
  & .settings-row-title { color: #f0f2e7; }
  & .settings-row.settings-row-nested { box-shadow: inset 3px 0 #6d9358, var(--ore-edge); }
  & :is(.settings-theme-trigger,.settings-language-trigger,.settings-menu-select-trigger,.settings-font-trigger,.settings-dialog-close,.settings-pill-select,.shortcut-key-part) {
    background: #3b4a4c; border-radius: 0; color: #edf1e5; box-shadow: var(--ore-bevel);
  }
  & :is(.settings-theme-trigger,.settings-language-trigger,.settings-menu-select-trigger,.settings-font-trigger,.settings-dialog-close):enabled:hover { background: #50615e; }
  & :is(.settings-theme-trigger,.settings-language-trigger,.settings-menu-select-trigger,.settings-font-trigger):is(:active,[aria-expanded="true"]) { background: #34492f; box-shadow: var(--ore-inset); color: var(--ore-moss); }
  & .settings-shell-full :is(.field-input,.field-select,.settings-instruction-editor,.settings-segment,.shortcut-recorder) { background: #151e20; border-radius: 0; box-shadow: var(--ore-inset); caret-color: var(--ore-moss); }
  & .settings-shell-full .settings-segment-item.active { background: #435f39; color: #e2ffb8; box-shadow: var(--ore-edge); }
  & .settings-shell-full .settings-segment-item:not(.active):enabled:hover { background: #334044; color: var(--ore-amber); }
  & .settings-toggle { background: #141c1f; box-shadow: var(--ore-inset); }
  & .settings-toggle.on { background: #507b39; }
  & .settings-toggle:enabled:hover { outline: 1px solid var(--ore-amber); }
  & .settings-toggle-thumb { background: #9caaa4; box-shadow: var(--ore-edge); }
  & .settings-toggle.on .settings-toggle-thumb { background: #d7ff99; }
  & .settings-font-size-slider input[type="range"] { accent-color: var(--ore-moss); }
  & :is(.settings-font-check,.settings-language-check,.settings-menu-select-check,.settings-theme-check,.settings-font-size-percent) { color: var(--ore-moss); }
}`,
  'context.css': `:root[data-theme="dark"] {
  & .conversation-topbar .session-context-toggle { border-radius: 0; background: #39484a; color: var(--ore-crystal); box-shadow: var(--ore-edge); }
  & .conversation-topbar .session-context-toggle:is(:hover,[aria-expanded="true"]) { background: #394e32; color: var(--ore-moss); box-shadow: var(--ore-inset); }
  & .session-context-toggle[data-new-content="true"]::after { border-radius: 0; background: var(--ore-amber); }
  & .session-context-card.panel-card { border-radius: 0; background: transparent; }
  & .session-context-heading { background: #222b2c var(--ore-stone) 0 0 / 72px 72px; padding-block: 8px; box-shadow: inset 0 -2px var(--ore-ink); }
  & :is(.session-context-heading h2,.session-context-dialog h2,.context-inspector-heading-value,.usage-details-heading) { font-family: var(--ore-type); color: var(--ore-amber); text-shadow: 1px 2px var(--ore-ink); }
  & :is(.session-context-branch,.session-context-count,.session-context-inline-value,.session-context-inline-status.badge) { border-radius: 0; background: #142022; color: var(--ore-crystal); box-shadow: var(--ore-inset); font-family: var(--ore-type); }
  & .session-context-body { padding-block-start: 6px; }
  & .session-context-group-head { background: #354346; box-shadow: var(--ore-edge); }
  & :is(.session-context-open,.session-context-card .btn,.session-context-dialog .btn,.session-context-full-list .session-context-row,.session-context-resize::after,.session-context-inline-activity,.session-context-collaboration-icon) { border-radius: 0; }
  & .session-context-disclose[aria-expanded="true"] :is(.session-context-icon,.session-context-caret) { color: var(--ore-moss); }
  & :is(.session-context-preview,.session-context-roster,.session-context-todo-body) { background: #192326; box-shadow: var(--ore-inset); }
  & :is(.session-context-card,.session-context-dialog) :is(.btn,.session-context-open):enabled:is(:hover,:focus-visible) { background: #415254; color: #f8ffe9; box-shadow: var(--ore-edge); }
  & :is(.session-context-delegate-name,.session-context-more,.session-context-branch svg,.session-context-delegate[data-status="running"] .session-context-delegate-status) { color: var(--ore-moss); }
  & .session-context-read-error { color: var(--ore-ruby); }
  & .session-context-resize:is(:hover,:focus-visible)::after { background: var(--ore-moss); }
  & .context-inspector-trigger:is(:hover,[aria-expanded="true"]) { background: #314244; box-shadow: var(--ore-edge); }
  & :is(.context-inspector-summary,.context-inspector-kpis,.usage-call-body,.usage-cache-bar,.turn-usage-capsule,.usage-call-toggle) { border-radius: 0; }
  & .context-inspector-summary-row strong { font-family: var(--ore-type); }
  & .context-inspector-summary-row[data-compaction-due="true"] strong { color: var(--ore-amber); }
  & .context-capacity-track > span { border-radius: 0; }
}`,
};
