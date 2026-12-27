// Both designs use the production menus, including portals outside the chat surface.
// Keep state and focus selectors together; the two palettes supply shape, ink and depth.
export function deskControls(base) {
  return `:root[data-theme="${base}"] {
  & :is(.composer-model-thinking-menu,.composer-mode-menu,.composer-permission-menu,.composer-plus-menu,.composer-autocomplete,.composer-expert-hover-card,.model-context-hud,.plan-approval-menu,
    .settings-dialog,.settings-theme-menu,.settings-language-menu,.settings-font-menu,.settings-menu-select-menu,.context-inspector-popover,.turn-usage-popover,.session-context-surface,.session-context-dialog) {
    background:var(--ds-bg-elevated-opaque); color:var(--ds-text-primary); border:1px solid var(--desk-line); border-radius:var(--desk-radius); box-shadow:var(--desk-shadow);
  }
  & :is(.composer-model-search,.settings-search,.settings-theme-search,.settings-language-search,.settings-font-search,.settings-page .field-input,.provider-models-search,.agent-capability-search-wrap,.composer-thinking-rail) {
    border-radius:var(--desk-small); background:var(--ds-bg-inset); box-shadow:inset 0 0 0 1px var(--ds-border-default);
  }
  & :is(.composer-model-rail,.settings-shell-full .settings-nav,.session-context-heading) { background:var(--desk-rail); }
  & :is(.composer-model-option,.composer-model-rail-item,.composer-plus-item,.composer-menu-entry,.composer-ac-item,.settings-nav-item,.settings-menu-select-option,.settings-language-option,.settings-theme-option,.settings-font-item) {
    border-radius:var(--desk-small);
  }
  & :is(.composer-model-option,.composer-model-rail-item,.composer-plus-item,.composer-menu-entry,.composer-ac-item,.settings-nav-item,.settings-menu-select-option,.settings-language-option,.settings-theme-option,.settings-font-item):is(:hover,:focus-visible,.kb-active,.is-active):not(:disabled,[aria-disabled="true"]) {
    color:var(--ds-text-primary); background:var(--ds-bg-hover); box-shadow:inset 3px 0 var(--desk-key);
  }
  & :is(.composer-model-option,.composer-model-rail-item,.composer-plus-item,.composer-menu-entry,.composer-ac-item,.settings-nav-item,.settings-menu-select-option,.settings-language-option,.settings-theme-option,.settings-font-item):is(.active,.is-current,[aria-checked="true"],[aria-selected="true"]) {
    color:var(--desk-key); background:var(--ds-bg-active); box-shadow:inset 3px 0 var(--desk-key);
  }
  & :is(.composer-mode-chip-label,.composer-model-option.active .composer-model-label,.composer-model-thinking-model,.composer-model-group-label,.settings-nav-group-label,.settings-section-title,.settings-theme-check,.session-context-heading h2,.context-inspector-heading-value) {
    color:var(--desk-key); font-weight:700; font-family:var(--desk-title);
  }
  & :is(.composer-model-rail-count,.composer-model-option-ctx,.composer-model-thinking-level,.model-context-scrub,.context-inspector-summary-row strong,.session-context-inline-value,.tool-row-state) {
    font-family:var(--font-mono); font-variant-numeric:tabular-nums; color:var(--desk-alt);
  }
  & .composer-model-reasoning { background:var(--ds-bg-secondary); border-color:var(--desk-line); }
  & .composer-thinking-thumb { border-radius:var(--desk-small); background:var(--ds-bg-active); box-shadow:inset 0 0 0 1px var(--desk-key); }
  & .composer-thinking-tick.active { color:var(--desk-key); font-weight:700; }
  & :is(.composer-toolbar .mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn,.session-context-toggle,.settings-theme-trigger,.settings-language-trigger,.settings-menu-select-trigger,.settings-font-trigger,.settings-segment,.settings-segment-item,.shortcut-key-part) {
    background-color:var(--ds-tile); border-radius:var(--desk-small); box-shadow:inset 0 0 0 1px var(--ds-border-default);
  }
  & :is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn,.session-context-toggle,.settings-theme-trigger,.settings-language-trigger,.settings-menu-select-trigger,.settings-font-trigger,.settings-segment-item,.btn-secondary):is(:hover,.active,[aria-expanded="true"]):enabled {
    background:var(--ds-bg-active); color:var(--desk-key); box-shadow:inset 0 0 0 1px var(--desk-key);
  }
  & :is(.composer-chip,.composer-expert-chip,.directory-reference-card,.chat-command-chip) { --ref-ink:var(--desk-key); }
  & :is(.composer-chip[data-kind="agent"],.composer-expert-chip) { --ref-ink:var(--desk-alt); }
  & .composer-chip:is([data-kind="skill"],[data-kind="session"]) { --ref-ink:var(--ds-purple); }
  & .composer-chip:is([data-kind="dir"],[data-kind="task"]) { --ref-ink:var(--ds-warning); }
  & :is(.composer-input,.message-row.user) .composer-chip, & :is(.composer-expert-chip,.directory-reference-card,.chat-command-chip) {
    color:var(--ref-ink); border-radius:var(--desk-small); background:color-mix(in srgb,var(--ref-ink) 9%,var(--ds-bg-primary)); box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ref-ink) 55%,transparent);
  }
  & .composer-chip-remove:hover, & .session-context-read-error { color:var(--ds-error); }
  & :is(.session-context-group-head,.session-context-preview,.context-inspector-kpis,.context-inspector-summary,.code-block,.settings-card-block,.settings-panel,.settings-row) { border-radius:var(--desk-small); }
  & :is(.settings-row,.shortcut-row,.agent-capability-row,.model-provider-row,.session-context-group-head) { background:var(--ds-bg-secondary); border-color:var(--ds-border-default); }
  & :is(.settings-row,.shortcut-row,.agent-capability-row,.model-provider-row,.session-context-group-head):is(:hover,:focus-within) { background:var(--ds-bg-hover); }
  & .settings-toggle.on { background:var(--ds-accent); }
  & .session-context-preview { background:var(--ds-bg-inset); }
  & :is(.session-context-branch,.composer-ac-icon,.composer-chip-icon,.settings-nav-item.active .settings-nav-icon,.session-context-open:hover) { color:var(--desk-alt); }
  & :is(.context-capacity-track,.context-capacity-track > span,.composer-chip-icon,.composer-chip-remove) { border-radius:var(--desk-small); }
  & .context-capacity-track { background:var(--ds-bg-inset); box-shadow:inset 0 0 0 1px var(--desk-line); }
  & .context-capacity-track > span { background:var(--desk-meter); }
  & :is(.btn-primary,.send-btn):enabled { background:var(--ds-accent); color:var(--ds-bg-primary); border-radius:var(--desk-small); }
  & :is(.btn-primary,.send-btn):enabled:hover { background:var(--ds-accent-hover); }
  & :is(button,[role="option"],.composer-model-option):is(:focus-visible,.kb-active), & :is(.composer-model-search,.settings-search,.composer-thinking-rail):focus-within { outline:2px solid var(--ds-focus); outline-offset:-2px; }
  & :is(.composer-toolbar button,.composer-plus-item,.composer-model-option,.settings-nav-item,.settings-toggle,.send-btn):is(:disabled,[aria-disabled="true"]) { color:var(--ds-text-faint); box-shadow:none; }
  & :is(.tool-row.status-error,.tool-row.status-denied) :is(.tool-row-state,.tool-row-state-dot) { color:var(--ds-error); }
}`;
}
