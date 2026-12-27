// Recessed order entry, raised function keys, colour-coded channels. No live quote
// values or trading actions: all labels and enabled states belong to the host.
const keys = ':is(.mode-chip,.composer-model-thinking-chip,.composer-plus > .icon-btn,.btn-secondary,.settings-theme-trigger,.settings-language-trigger,.settings-menu-select-trigger,.settings-font-trigger,.session-context-toggle)';
const execute = ':is(.composer-toolbar .send-btn,.btn.btn-primary)';
export const orderPad = `:root[data-theme="dark"] {
  & .composer-shell {
    border-radius:0; border:1px solid #626a74; background:#13151a;
    box-shadow:inset 0 1px #80838a,0 4px 14px #000a;
  }
  & .composer-shell:focus-within { border-color:var(--desk-key); box-shadow:0 0 0 1px #725523; }
  & .composer-input-wrap {
    background:linear-gradient(90deg,#ed414d 0 48%,#050609 48% 49%,#12ba83 49% 100%) left top/100% 3px no-repeat,#050609;
    box-shadow:inset 2px 0 #010204,inset -1px -1px #4f535c;
  }
  & .composer-input { color:#fff6d6; caret-color:var(--desk-key); }
  & .composer-toolbar { padding:6px; background:var(--quote-header); border-top:1px solid #50545d; }
  & .composer-toolbar :is(.composer-left,.composer-right) { gap:2px; }
  & .composer-toolbar .composer-mode-chip { --key-beacon:var(--quote-up); }
  & .composer-toolbar .composer-permission .mode-chip { --key-beacon:var(--quote-down); }
  & .composer-toolbar .composer-model-thinking-chip { --key-beacon:var(--desk-alt); }
  & .composer-toolbar .composer-plus { --key-beacon:var(--desk-key); }
  & ${keys} {
    border-radius:0 !important; color:#eff5ff !important; font-variant-numeric:tabular-nums;
    background:linear-gradient(var(--key-beacon,#8b98af) 0 0) 3px 3px/3px calc(100% - 6px) no-repeat,var(--quote-header) !important;
    box-shadow:var(--quote-cap); text-shadow:0 1px #000;
  }
  & ${keys}:enabled:hover { background:#233e64 !important; color:white !important; box-shadow:inset 0 0 0 1px var(--key-beacon,var(--desk-key)); }
  & ${keys}:enabled:is(:active,.active,[aria-expanded="true"],[data-open="true"]) {
    background:#081c38 !important; box-shadow:inset 1px 2px 4px #000,inset 0 -2px var(--key-beacon,var(--desk-key));
  }
  & .composer-toolbar .composer-model-thinking-level {
    border-radius:0; color:var(--desk-alt); background:#000407; box-shadow:inset 0 0 0 1px #3d505f;
    font:600 11px/18px var(--font-mono); padding:0 5px;
  }
  & :is(.composer-toolbar .composer-mode-chip-label,.composer-toolbar .composer-model-thinking-model) { color:var(--desk-key); }
  & .composer-toolbar :is(.composer-model-thinking-chevron,.composer-mode-chip-caret) { color:#bbc9d4; }
  & .composer-toolbar :is(.send-btn,.stop-btn) { border-radius:0; margin-left:3px; }
  & ${execute}:enabled {
    color:white; border-radius:0; background:linear-gradient(#d42a32,#ac111d 50%,#890713 51%,#ab0d18);
    box-shadow:inset 1px 1px #ff8a81,inset -1px -1px #62000b,0 1px #000; text-shadow:0 1px #610510;
  }
  & ${execute}:enabled:hover { opacity:1; background:#bf1323; box-shadow:inset 0 0 0 1px #ffdf86; }
  & ${execute}:enabled:active { background:#790d15; box-shadow:inset 2px 2px 4px #390509; transform:none; }
  & .composer-toolbar .stop-btn { color:#141210; background:var(--desk-key); box-shadow:var(--quote-cap); }
  & :is(${keys},.composer-toolbar .send-btn,.btn-primary):is(:disabled,[aria-disabled="true"]) {
    background:#252a30 !important; color:#9ba5ae !important; box-shadow:inset 1px 1px 2px #080a0e; text-shadow:none;
  }
  & :is(${keys},.btn,.send-btn,.stop-btn,.thread-item,.sidebar-primary-item):focus-visible { outline:2px solid var(--ds-focus); outline-offset:-2px; }
  & :is(.composer-model-thinking-menu,.composer-mode-menu,.composer-permission-menu,.composer-plus-menu,.settings-dialog,.context-inspector-popover) {
    border-radius:0; background:#0a0c10; border:1px solid #545965; box-shadow:inset 0 2px #c81e2e,0 9px 22px #000b;
  }
  & :is(.composer-model-option,.composer-model-rail-item,.composer-plus-item,.composer-menu-entry,.settings-nav-item) { border-radius:0; border-bottom:1px solid #272b34; }
  & :is(.composer-model-option,.composer-model-rail-item,.composer-plus-item,.composer-menu-entry,.settings-nav-item):is(.active,.kb-active,:hover):not(:disabled,[aria-disabled="true"]) {
    background:#123562; color:#ffe05c; box-shadow:inset 3px 0 var(--desk-key);
  }
  & :is(.composer-model-group-label,.settings-nav-group-label,.session-context-heading) { background:var(--quote-header); color:var(--desk-key); }
  & :is(.composer-model-option-ctx,.composer-model-rail-count,.session-context-inline-value) { color:var(--desk-alt); font-variant-numeric:tabular-nums; }
  @media (max-width:850px) {
    & .composer-toolbar { padding:4px; gap:2px; }
    & .composer-toolbar :is(.send-btn,.stop-btn) { margin-left:0; }
  }
}`;
