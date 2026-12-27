/**
 * 主题工坊的内置预设。
 *
 * 这里只列**与宿主默认值不同**的 token —— 序列化时也只写这些，主题文件因此
 * 是一层薄覆盖，而不是把宿主整套调色板抄一遍。
 *
 * 侧边栏背景走 ADR 0249 的专用 token `--ds-bg-sidebar-image`：`--ds-bg-sidebar`
 * 必须保持为颜色，否则会破坏玻璃色罩、描边与 macOS vibrancy 的 color-mix。
 *
 * ESM 模块：插件进程与渲染层加载同一份。
 */
"use strict";

  function preset(id, label, base, tokens, sidebarImage, regions) {
    return {
      id: id,
      label: label,
      base: base,
      builtin: true,
      tokens: tokens,
      sidebarImage: sidebarImage || { on: false, kind: "none" },
      // 预设基本都是「只改配色」；带区域覆盖的那套（QQ 2008）把 regions 传进来，
      // 它的贴图是随包资源 assets/presets/<图片 id>.png，加载时落进数据目录。
      regions: regions || {}
    };
  }

  var PRESETS = [
    /*
     * QQ 2008：蓝白玻璃质感。
     *
     * 这套配色最早是被用户在面板里手搓出来的（Agent 工具按 slug 生成了 id
     * qq-2008），现在收进内置预设。它是唯一带区域覆盖与贴图的预设：
     *   · 标题栏半透明 + 12px 背景模糊，会话区用一张 8×8 贴图平铺；
     *   · 贴图是导出包里那张原样的 8×8 PNG（assets/presets/20260916-014022-860-2089.png），
     *     加载时落进插件数据目录 —— 主题 CSS 只认绝对路径（ADR 0255）。图片 id 原样保留：
     *     这样「用户手里那套同名主题」和预设是同一份设计，会被认领成预设，而不是变成两套。
     */
    preset(
      "qq-2008",
      "QQ 2008",
      "light",
      {
        accent: "#1066ad",
        "accent-hover": "#0d5a9a",
        "accent-soft": "#a6cff0",
        "bg-active": "#1066ad4d",
        "bg-chip": "#1066ad1f",
        "bg-composer": "#ffffff",
        "bg-dock": "#dceaf7",
        "bg-dock-raised": "#ffffff59",
        "bg-elevated": "#ffffffeb",
        "bg-elevated-opaque": "#f7fbff",
        "bg-elevated-primary": "#fffffff7",
        "bg-hover": "#1066ad26",
        "bg-inset": "#d5e5f4",
        "bg-primary": "#e9f3fc",
        "bg-secondary": "#dceaf7",
        "bg-sidebar": "#c6def2",
        "bg-tertiary": "#f4f9fe",
        "bg-under": "#b9d3e9",
        "border-default": "#a8c6e2",
        "border-strong": "#6e9cc6",
        "border-subtle": "#c8dcee",
        "composer-radius": "4px",
        "composer-radius-lg": "6px",
        "elevation-stroke": "0 0 0 1px #7fa6c780",
        error: "#d24545",
        info: "#2e86cc",
        purple: "#8e6bd0",
        raised: "#ffffff",
        "raised-shadow": "0 1px 2px #1a3d6229",
        "shadow-composer": "inset 0 0 0 1px #a8c6e252, 0 1px 2px #1a3d621f",
        "shadow-dialog": "0 6px 20px #10324d3d",
        "sidebar-glass-sheen-bottom": "#ffffff1a",
        "sidebar-glass-sheen-top": "#ffffff99",
        "sidebar-glass-tint": "#eaf4fd4d",
        success: "#1f8a3d",
        "switch-knob-off": "#ffffff",
        "switch-knob-on": "#ffffff",
        "switch-ring-off": "#8fa9c266",
        "switch-track-off": "#a9c0d680",
        "switch-track-off-hover": "#93afcb99",
        "text-faint": "#62809c",
        "text-muted": "#416284",
        "text-primary": "#0f2c46e6",
        "text-secondary": "#2a4e70e6",
        tile: "#ffffff99",
        "tile-deep": "#0f2c4624",
        "tile-hover": "#0f2c4614",
        warning: "#b06a08"
      },
      { on: true, kind: "gradient", angle: 180, from: "#dcebf9", to: "#a8ccea" },
      {
        main: {
          fill: "#e9f3fc",
          gradient: { on: true, angle: 180, from: "#d8e9f9", to: "#f4f9fe" }
        },
        dock: { fill: "#dceaf7" },
        titlebar: {
          fill: "transparent",
          gradient: { on: true, angle: 180, from: "#8cb9e040", to: "#b6d7f05c" },
          blur: 12
        },
        thread: {
          fill: "#f4f9fe",
          image: {
            on: true,
            image: "20260916-014022-860-2089",
            size: "auto",
            repeat: "repeat",
            position: "center"
          }
        },
        composer: {
          fill: "#ffffff",
          gradient: { on: true, angle: 180, from: "#ffffff", to: "#edf5fd" }
        }
      },
    ),
  ];

  /** 深拷贝一份预设库，避免调用方改到常量。 */
  function clone() {
    return JSON.parse(JSON.stringify(PRESETS));
  }

  const ThemePresets = { PRESETS: PRESETS, clone: clone };

  export { PRESETS, clone };
  export default ThemePresets;
