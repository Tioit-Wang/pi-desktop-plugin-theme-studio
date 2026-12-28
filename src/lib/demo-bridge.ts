/**
 * 演示桥：只在没有宿主注入 pluginBridge 时启用（浏览器预览 / 独立自检页）。
 * 所有数据都是内存里的演示数据，界面会明确标注「演示数据 · 未连接宿主」。
 * 真实插件面板里 preload 会先注入 pluginBridge，这里直接跳过。
 */
import * as core from "@/lib/theme-model";
import { catalog, compile } from "@/lib/v2-model";
import type { ThemeV2 } from "@/lib/v2-types";
import type { PluginBridge } from "@/lib/types";

const g = globalThis as unknown as { pluginBridge?: PluginBridge };

const DEMO_DARK: ThemeV2 = {
  id: "demo-aurora",
  label: "演示 · 极光",
  base: "dark",
  schemaVersion: 2,
  tokens: {
    "bg-under": "#0b1020",
    "bg-sidebar": "#070b16",
    "bg-primary": "#0b1020",
    accent: "#7fb0ff",
    "text-primary": "#e8eefc",
  },
  regions: {},
  variables: {
    "--demo-radius": "12px",
    "--demo-accent-soft": "#7fb0ff22",
    "--demo-tool-bg": "#121a2e",
  },
  shared: {
    card: {
      "background-color": "#0f1628",
      "border": "1px solid #ffffff14",
      "border-radius": "12px",
    },
  },
  components: [
    {
      id: "sidebar.session",
      styles: { padding: "8px 10px", "border-radius": "10px", color: "#dbe6ff" },
    },
    {
      id: "sidebar.session",
      states: ["selected"],
      styles: { "background-color": "var(--demo-accent-soft)", color: "#ffffff" },
    },
    {
      id: "sidebar.session",
      states: ["hover"],
      styles: { "background-color": "#ffffff0d" },
    },
    {
      id: "sidebar.nav",
      styles: { padding: "7px 10px", color: "#a9b8d8", "font-size": "12px" },
    },
    {
      id: "chat.tool",
      shared: "card",
      styles: { padding: "10px 12px", "background-color": "var(--demo-tool-bg)" },
    },
    {
      id: "chat.tool",
      states: ["expanded"],
      styles: { "border-color": "var(--demo-accent-soft)" },
    },
    {
      id: "chat.tool.header",
      styles: { "font-weight": "600", color: "#dbe6ff" },
    },
    {
      id: "chat.tool.content",
      styles: { color: "#9fb0d0", "font-size": "12px" },
    },
    {
      id: "chat.tool.status",
      styles: { color: "#7fb0ff" },
    },
    {
      id: "chat.tool.status",
      states: ["error"],
      styles: { color: "#ff6764" },
    },
    {
      id: "chat.message.user",
      styles: {
        "background-color": "#1d2b4d",
        color: "#e8eefc",
        "border-radius": "14px",
        padding: "10px 14px",
      },
    },
    {
      id: "chat.message.assistant",
      styles: {
        "background-color": "#101827",
        color: "#dbe6ff",
        "border-radius": "14px",
        padding: "10px 14px",
      },
    },
    {
      id: "composer",
      styles: {
        "background-color": "#101827",
        "border-radius": "16px",
        border: "1px solid #ffffff1a",
        "box-shadow": "0 8px 30px #00000066",
      },
    },
    {
      id: "composer",
      states: ["focus"],
      styles: { "border-color": "#7fb0ff" },
    },
  ],
  files: {
    "imported.css": "/* 演示：导入的原生 CSS 原样保留 */\n.demo-note {\n  color: var(--demo-accent-soft);\n}\n",
    "overrides.css": "/* 原生规则排在组件之后 */\n.sidebar .thread-item + .thread-item {\n  margin-top: 2px;\n}\n",
  },
};

const DEMO_LIGHT: ThemeV2 = {
  id: "demo-mint",
  label: "演示 · 薄荷",
  base: "light",
  schemaVersion: 2,
  tokens: {
    "bg-under": "#eef7f3",
    "bg-sidebar": "#e3f1ea",
    "bg-primary": "#f5fbf8",
    accent: "#0f9d76",
    "text-primary": "#12231d",
  },
  regions: {},
  variables: { "--demo-radius": "10px", "--demo-accent-soft": "#0f9d7622" },
  shared: {
    card: { "background-color": "#ffffff", border: "1px solid #12231d14", "border-radius": "12px" },
  },
  components: [
    { id: "sidebar.session", styles: { padding: "8px 10px", "border-radius": "10px", color: "#1c3a30" } },
    { id: "sidebar.session", states: ["selected"], styles: { "background-color": "var(--demo-accent-soft)" } },
    { id: "chat.tool", shared: "card", styles: { padding: "10px 12px" } },
    { id: "chat.tool.header", styles: { "font-weight": "600", color: "#12231d" } },
    { id: "chat.tool.content", styles: { color: "#3d5a50", "font-size": "12px" } },
    { id: "chat.tool.status", styles: { color: "#0f9d76" } },
    { id: "chat.message.user", styles: { "background-color": "#0f9d76", color: "#ffffff", "border-radius": "14px", padding: "10px 14px" } },
    { id: "chat.message.assistant", styles: { "background-color": "#ffffff", color: "#12231d", "border-radius": "14px", padding: "10px 14px" } },
    { id: "composer", styles: { "background-color": "#ffffff", "border-radius": "16px", border: "1px solid #12231d1a" } },
  ],
  files: { "imported.css": "/* 演示导入 CSS */\n.demo-note { opacity: 0.9; }\n" },
};

type Stored = { draft: ThemeV2; saved: ThemeV2; revision: number; history: Array<{ revision: number; savedAt: number; label?: string; theme: ThemeV2 }> };
const store = new Map<string, Stored>();
const assets: Array<{ id: string; name: string; ext: string; mime: string; bytes: number; license: string }> = [];
let contextLog: string[] = [];
const eventListeners = new Map<string, Set<(...args: unknown[]) => void>>();

function emitEvent(event: string, payload: unknown): void {
  for (const handler of [...(eventListeners.get(event) ?? [])]) {
    try {
      handler(payload);
    } catch {
      /* 演示模式忽略监听器异常 */
    }
  }
}
function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function merge(base: unknown, patch: unknown): unknown {
  if (patch === null) return undefined;
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return patch;
  const next: Record<string, unknown> = base && typeof base === "object" && !Array.isArray(base) ? { ...(base as Record<string, unknown>) } : {};
  for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
    if (value === null) delete next[key];
    else next[key] = merge(next[key], value);
  }
  return next;
}

function seed(): void {
  for (const theme of [DEMO_DARK, DEMO_LIGHT]) {
    const saved = clone(theme);
    store.set(theme.id, {
      draft: clone(theme),
      saved,
      revision: 3,
      history: [
        { revision: 3, savedAt: Date.now(), label: "初始演示快照", theme: saved },
        { revision: 2, savedAt: Date.now() - 120000, label: "调整输入栏阴影", theme: { ...clone(theme), label: theme.label } },
        { revision: 1, savedAt: Date.now() - 240000, label: "创建主题", theme: clone(theme) },
      ],
    });
  }
}

function snapshot(id: string) {
  const entry = store.get(id);
  if (!entry) throw new Error(`演示数据里没有主题 ${id}`);
  return { draft: clone(entry.draft), saved: clone(entry.saved), revision: entry.revision };
}

function safeColor(value: string | undefined, fallback: string): string {
  const raw = (value ?? "").trim();
  if (/^#[0-9a-f]{3,8}$/i.test(raw) || /^rgba?\(/i.test(raw) || /^hsla?\(/i.test(raw) || raw === "transparent") return raw;
  return fallback;
}

function resolveVars(theme: ThemeV2, value: string | undefined): string | undefined {
  if (!value) return value;
  let out = value;
  for (let round = 0; round < 4; round += 1) {
    const next = out.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)/g, (_, key: string, fallback?: string) => {
      return theme.variables?.[key] ?? fallback ?? "";
    });
    if (next === out) break;
    out = next;
  }
  return out;
}

function effective(theme: ThemeV2, id: string, states: string[]): Record<string, string> {
  const match = (theme.components ?? []).find((rule) => {
    if (rule.id !== id) return false;
    const left = [...new Set(rule.states ?? [])].sort().join("+");
    const right = [...new Set(states)].sort().join("+");
    return left === right;
  });
  if (!match) return {};
  const shared = match.shared ? theme.shared?.[match.shared] ?? {} : {};
  return { ...shared, ...match.styles };
}

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawPreview(
  theme: ThemeV2,
  scene: string,
  width: number,
  height: number,
  component: string | undefined,
  states: string[] | undefined,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("演示预览：拿不到 canvas 上下文");
  const sx = width / 1280;
  const sy = height / 800;
  ctx.scale(sx, sy);
  const bounds: Array<{ id: string; x: number; y: number; width: number; height: number }> = [];
  const push = (id: string, x: number, y: number, w: number, h: number) =>
    bounds.push({ id, x: x * sx, y: y * sy, width: w * sx, height: h * sy });
  const styleOf = (id: string, prop: string, fallback: string) => {
    const combined = {
      ...effective(theme, id, []),
      ...(component === id && states?.length ? effective(theme, id, states) : {}),
      ...(states?.length ? effective(theme, id, states) : {}),
    };
    return safeColor(resolveVars(theme, combined[prop]), fallback);
  };
  const textOf = (id: string, fallback: string) => styleOf(id, "color", fallback);
  const dark = theme.base !== "light";
  const page = safeColor(resolveVars(theme, theme.tokens?.["bg-primary"] ?? theme.tokens?.["bg-under"]), dark ? "#0b1020" : "#f5fbf8");
  const sidebarBg = safeColor(resolveVars(theme, theme.tokens?.["bg-sidebar"]), dark ? "#070b16" : "#e3f1ea");
  const text = safeColor(resolveVars(theme, theme.tokens?.["text-primary"]), dark ? "#e8eefc" : "#12231d");
  const accent = safeColor(resolveVars(theme, theme.tokens?.accent), dark ? "#7fb0ff" : "#0f9d76");
  const faint = dark ? "rgba(255,255,255,0.42)" : "rgba(18,35,29,0.45)";
  const line = dark ? "rgba(255,255,255,0.09)" : "rgba(18,35,29,0.1)";
  const font = (size: number, weight = 400) => `${weight} ${size}px -apple-system, "Segoe UI", system-ui, sans-serif`;
  const label = (value: string, x: number, y: number, color: string, size = 13, weight = 400) => {
    ctx.fillStyle = color;
    ctx.font = font(size, weight);
    ctx.fillText(value, x, y);
  };

  ctx.fillStyle = page;
  ctx.fillRect(0, 0, 1280, 800);
  // 左栏
  ctx.fillStyle = sidebarBg;
  ctx.fillRect(0, 0, 275, 800);
  ctx.fillStyle = accent;
  rounded(ctx, 12, 15, 16, 16, 5);
  ctx.fill();
  label("PI-Desktop", 36, 29, text, 14, 600);
  label("«", 250, 29, faint, 13);
  // 侧栏导航
  ctx.fillStyle = styleOf("sidebar.nav", "background-color", "rgba(255,255,255,0.04)");
  rounded(ctx, 8, 52, 259, 30, 8);
  ctx.fill();
  label("＋ 新建会话", 20, 72, textOf("sidebar.nav", text), 12, 500);
  push("sidebar.nav", 8, 52, 259, 30);
  label("项目", 14, 106, faint, 11);
  const rows = [
    { y: 116, title: "主题工坊设计", state: states?.includes("selected") ? "selected" : "" },
    { y: 154, title: "渲染进程重构", state: states?.includes("hover") ? "hover" : "" },
    { y: 192, title: "插件市场联调", state: "" },
    { y: 230, title: "未命名会话", state: "" },
  ];
  for (const row of rows) {
    const st = effective(theme, "sidebar.session", row.state ? [row.state] : []);
    const bg = safeColor(resolveVars(theme, st["background-color"]), "rgba(255,255,255,0.05)");
    if (row.state) {
      ctx.fillStyle = bg;
      rounded(ctx, 8, row.y, 259, 32, 9);
      ctx.fill();
    }
    ctx.fillStyle = accent;
    rounded(ctx, 18, row.y + 12, 8, 8, 3);
    ctx.fill();
    label(row.title, 34, row.y + 21, row.state ? textOf("sidebar.session", text) : dark ? "rgba(255,255,255,0.72)" : "rgba(18,35,29,0.72)", 12.5);
    if (row.state !== undefined && row.y < 200) push("sidebar.session", 8, row.y, 259, 32);
  }
  label("v0.14.8 · 演示数据", 14, 778, faint, 10.5);

  // 主区
  const dockW = 1280 >= 1180 ? 360 : 0;
  const mainX = 275;
  const mainW = 1280 - mainX - dockW;
  ctx.fillStyle = dark ? "rgba(255,255,255,0.025)" : "rgba(18,35,29,0.025)";
  ctx.fillRect(mainX, 0, mainW, 800);
  ctx.fillStyle = dark ? "rgba(255,255,255,0.04)" : "rgba(18,35,29,0.05)";
  ctx.fillRect(mainX, 0, mainW, 46);
  ctx.fillStyle = line;
  ctx.fillRect(mainX, 46, mainW, 1);
  const sceneTitle = scene === "settings" ? "设置" : scene === "menu" ? "主题工坊设计" : scene === "home" ? "首页" : scene === "code" ? "代码块" : scene === "markdown" ? "Markdown" : scene === "overlays" ? "浮层与对话框" : scene === "components" ? "组件总览" : "主题工坊设计";
  label(sceneTitle, mainX + 24, 29, text, 14, 600);
  label("⋯   ⌘K", mainX + mainW - 86, 29, faint, 12);

  if (scene === "settings") {
    label("外观", mainX + 40, 92, text, 16, 600);
    const fields = ["主题 · 主题工坊", "语言 · 简体中文", "界面字体 · 系统默认", "工作面板 · 显示", "减少动态效果 · 关闭"];
    fields.forEach((name, index) => {
      const y = 118 + index * 54;
      ctx.fillStyle = dark ? "rgba(255,255,255,0.04)" : "rgba(18,35,29,0.04)";
      rounded(ctx, mainX + 40, y, mainW - 80, 44, 10);
      ctx.fill();
      label(name, mainX + 56, y + 27, text, 13);
    });
  } else {
    // 用户消息
    ctx.fillStyle = styleOf("chat.message.user", "background-color", dark ? "#1d2b4d" : "#0f9d76");
    rounded(ctx, 430, 132, 520, 58, 14);
    ctx.fill();
    label("侧栏压暗一点，强调色换成冷紫，背景加一层渐变", 450, 166, textOf("chat.message.user", "#e8eefc"), 13);
    push("chat.message.user", 430, 132, 520, 58);
    // 助手消息
    ctx.fillStyle = styleOf("chat.message.assistant", "background-color", dark ? "#101827" : "#ffffff");
    rounded(ctx, 360, 214, 660, 118, 14);
    ctx.fill();
    label("已更新 5 个 token。", 380, 244, textOf("chat.message.assistant", text), 13.5, 600);
    label("侧栏降到 #070b16，强调色提到 #7fb0ff，", 380, 268, textOf("chat.message.assistant", text), 12.5);
    label("正文对比度仍在 15:1 以上。", 380, 290, textOf("chat.message.assistant", text), 12.5);
    push("chat.message.assistant", 360, 214, 660, 118);
    // 工具调用
    const toolBg = styleOf("chat.tool", "background-color", dark ? "#121a2e" : "#ffffff");
    const toolBorder = styleOf("chat.tool", "border-color", dark ? "rgba(255,255,255,0.1)" : "rgba(18,35,29,0.1)");
    ctx.fillStyle = toolBg;
    rounded(ctx, 360, 356, 660, 136, 12);
    ctx.fill();
    ctx.strokeStyle = toolBorder;
    ctx.lineWidth = 1;
    rounded(ctx, 360.5, 356.5, 659, 135, 12);
    ctx.stroke();
    label("▤  ThemeStudio", 378, 382, textOf("chat.tool.header", text), 13, 600);
    label("themes/contrast.css · +12 −8", 378, 408, textOf("chat.tool.content", faint), 12);
    label("● 完成", 900, 382, textOf("chat.tool.status", accent), 11.5, 500);
    ctx.fillStyle = line;
    ctx.fillRect(378, 424, 624, 1);
    label("TaskWait · 视觉回归完成", 378, 450, textOf("chat.tool.content", faint), 12);
    push("chat.tool", 360, 356, 660, 136);
    push("chat.tool.header", 372, 366, 636, 26);
    push("chat.tool.content", 372, 396, 636, 48);
    push("chat.tool.status", 880, 366, 128, 26);
  }
  if (scene === "menu") {
    ctx.fillStyle = dark ? "#161b2a" : "#ffffff";
    rounded(ctx, 700, 330, 230, 190, 12);
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.stroke();
    ["新会话", "切换项目…", "设置", "键盘快捷键", "退出"].forEach((item, index) => {
      if (index === 0) {
        ctx.fillStyle = accent;
        rounded(ctx, 708, 340 + index * 34, 214, 28, 7);
        ctx.fill();
      }
      label(item, 720, 359 + index * 34, index === 0 ? (dark ? "#0b1020" : "#ffffff") : text, 12.5);
    });
    push("menu", 700, 330, 230, 190);
  }
  if (scene === "overlays") {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(275, 46, 1280, 800);
    ctx.fillStyle = dark ? "#161b2a" : "#ffffff";
    rounded(ctx, 500, 250, 380, 180, 14);
    ctx.fill();
    label("确认操作", 524, 284, text, 14, 600);
    label("这是一个演示对话框。", 524, 314, faint, 12.5);
    push("dialog", 500, 250, 380, 180);
  }

  // 输入栏
  const composerX = 360;
  const composerW = 660;
  ctx.fillStyle = styleOf("composer", "background-color", dark ? "#101827" : "#ffffff");
  rounded(ctx, composerX, 660, composerW, 84, 16);
  ctx.fill();
  ctx.strokeStyle = styleOf("composer", "border-color", dark ? "rgba(255,255,255,0.12)" : "rgba(18,35,29,0.12)");
  ctx.lineWidth = 1;
  rounded(ctx, composerX + 0.5, 660.5, composerW - 1, 83, 16);
  ctx.stroke();
  label("把左栏压暗一点，强调色换成冷紫", composerX + 20, 692, dark ? "rgba(255,255,255,0.78)" : "rgba(18,35,29,0.78)", 13);
  label("＋   Agent   Sonnet 4.6", composerX + 20, 724, faint, 11.5);
  ctx.fillStyle = accent;
  rounded(ctx, composerX + composerW - 42, 704, 26, 26, 13);
  ctx.fill();
  label("↑", composerX + composerW - 33, 722, dark ? "#0b1020" : "#ffffff", 13, 600);
  push("composer", composerX, 660, composerW, 84);

  // 右栏
  if (dockW) {
    ctx.fillStyle = dark ? "#0a0f1c" : "#ffffff";
    ctx.fillRect(1280 - dockW, 0, dockW, 800);
    ctx.fillStyle = line;
    ctx.fillRect(1280 - dockW, 0, 1, 800);
    label("主题工坊", 1280 - dockW + 16, 28, text, 13, 600);
    label(theme.label, 1280 - dockW + 16, 72, text, 14, 600);
    label(`${(theme.components ?? []).length} 条组件规则 · ${Object.keys(theme.variables ?? {}).length} 个变量`, 1280 - dockW + 16, 94, faint, 11.5);
    [accent, page, sidebarBg, text].forEach((color, index) => {
      ctx.fillStyle = safeColor(color, "#333333");
      rounded(ctx, 1280 - dockW + 16 + index * 30, 112, 24, 16, 4);
      ctx.fill();
    });
    push("workpanel", 1280 - dockW, 0, dockW, 800);
  }
  return { image: canvas.toDataURL("image/png"), bounds, components: catalog };
}

function pickTheme(payload: Record<string, unknown>, id: string): ThemeV2 {
  if (payload.theme && typeof payload.theme === "object") {
    return { ...(store.get(id)?.draft ?? DEMO_DARK), ...(payload.theme as ThemeV2) };
  }
  return store.get(id)?.draft ?? DEMO_DARK;
}

function handleV2(payload: Record<string, unknown>): unknown {
  const action = String(payload.action ?? "");
  const id = String(payload.id ?? "demo-aurora");
  const entry = store.get(id);
  switch (action) {
    case "read":
      return snapshot(id);
    case "patch": {
      if (!entry) throw new Error(`演示数据里没有主题 ${id}`);
      entry.draft = merge(entry.draft, payload.changes) as ThemeV2;
      entry.revision += 1;
      return snapshot(id);
    }
    case "save": {
      if (!entry) throw new Error(`演示数据里没有主题 ${id}`);
      entry.saved = clone(entry.draft);
      entry.revision += 1;
      entry.history.unshift({ revision: entry.revision, savedAt: Date.now(), label: "保存", theme: clone(entry.saved) });
      return snapshot(id);
    }
    case "restore": {
      if (!entry) throw new Error(`演示数据里没有主题 ${id}`);
      const target = Number(payload.revision);
      const found = entry.history.find((item) => item.revision === target);
      const theme = clone(found?.theme ?? entry.draft);
      entry.draft = clone(theme);
      entry.saved = clone(theme);
      entry.revision += 1;
      entry.history.unshift({ revision: entry.revision, savedAt: Date.now(), label: `恢复到 r${target}`, theme });
      return snapshot(id);
    }
    case "history":
      return { history: entry?.history ?? [] };
    case "preview":
      return drawPreview(
        pickTheme(payload, id),
        String(payload.scene ?? "chat"),
        Number(payload.width) || 1280,
        Number(payload.height) || 800,
        typeof payload.component === "string" ? payload.component : undefined,
        Array.isArray(payload.states) ? (payload.states as string[]) : undefined,
      );
    case "inspect": {
      const theme = pickTheme(payload, id);
      const component = typeof payload.component === "string" ? payload.component : "chat.tool";
      const states = Array.isArray(payload.states) ? (payload.states as string[]) : [];
      const own = (theme.components ?? []).filter((rule) => rule.id === component);
      const rules = own.map((rule) => ({
        selector: `${rule.id}${rule.states?.length ? `:${rule.states.join("+")}` : ""}`,
        styles: effective(theme, component, rule.states ?? []),
        source: rule.shared ? `shared:${rule.shared}` : "component",
        file: "components",
      }));
      const variables: Record<string, string> = {};
      for (const [key, value] of Object.entries({ ...core.defaults(theme.base), ...(theme.tokens ?? {}), ...(theme.variables ?? {}) })) {
        variables[key.startsWith("--") ? key : `--ds-${key}`] = String(value);
      }
      return {
        ok: true,
        styles: { ...effective(theme, component, []), ...(states.length ? effective(theme, component, states) : {}) },
        rules,
        variables,
        diagnostics: compile(theme, {}).diagnostics,
      };
    }
    case "trial":
      return { ok: true, id, trial: true, expiresAt: Date.now() + 15000 };
    case "context": {
      const full = String(payload.text ?? "");
      contextLog = [...contextLog.slice(-20), full];
      const oneLine = full.slice(0, 80).split(String.fromCharCode(10)).join(" ").split(String.fromCharCode(13)).join(" ").split(String.fromCharCode(9)).join(" ");
      const short = `[主题工坊] ${oneLine} · 详见 studio.v2 context（${full.length} 字）`.slice(0, 200);
      return { ok: true, text: short, chars: full.length };
    }
    case "export": {
      if (!entry) throw new Error(`演示数据里没有主题 ${id}`);
      const format = String(payload.format ?? "css");
      const content = format === "css" ? compile(entry.draft, {}).css : JSON.stringify(entry.draft, null, 2);
      return { ok: true, path: `demo://${format}/${id}`, bytes: content.length, entries: 1 };
    }
    case "create": {
      const theme = payload.theme as ThemeV2;
      if (!theme?.id) throw new Error("create 需要 theme.id");
      store.set(theme.id, {
        draft: clone(theme),
        saved: clone(theme),
        revision: 1,
        history: [{ revision: 1, savedAt: Date.now(), label: "创建主题", theme: clone(theme) }],
      });
      return snapshot(theme.id);
    }
    case "fork": {
      const newId = String(payload.newId ?? "");
      if (!entry || !newId) throw new Error("fork 需要 id 与 newId");
      const copy: ThemeV2 = { ...clone(entry.draft), id: newId, label: `${entry.draft.label} 副本`, builtin: undefined };
      store.set(newId, {
        draft: clone(copy),
        saved: clone(copy),
        revision: 1,
        history: [{ revision: 1, savedAt: Date.now(), label: `复制自 ${id}`, theme: clone(copy) }],
      });
      return snapshot(newId);
    }
    case "import": {
      const bytes = payload.bytes as Uint8Array;
      const text = new TextDecoder().decode(bytes);
      const parsed = JSON.parse(text) as ThemeV2;
      if (!parsed?.id) throw new Error("演示导入只接受主题 JSON（含 id）");
      store.set(parsed.id, {
        draft: clone(parsed),
        saved: clone(parsed),
        revision: 1,
        history: [{ revision: 1, savedAt: Date.now(), label: "导入", theme: clone(parsed) }],
      });
      return snapshot(parsed.id);
    }
    case "importAsset": {
      const bytes = payload.bytes as Uint8Array;
      const name = String(payload.name ?? "asset");
      const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "bin";
      const assetId = `demo-${Math.random().toString(16).slice(2, 10)}`;
      assets.unshift({ id: assetId, name, ext, mime: "", bytes: bytes?.length ?? 0, license: "" });
      return { ok: true, id: assetId, name, bytes: bytes?.length ?? 0 };
    }
    case "assets":
      return { assets };
    default:
      throw new Error(`unknown action: ${action}`);
  }
}

function library(): unknown {
  const themes = [...store.values()].map((entry) => ({ ...clone(entry.draft), builtin: false }));
  return {
    pluginId: "pi.theme.studio",
    runtimeApi: { available: true, reason: "" },
    themes,
    active: "demo-aurora",
    applied: "",
    registered: [],
    images: [],
    orphans: [],
    defaults: { dark: core.defaults("dark"), light: core.defaults("light") },
  };
}

function handleInvoke(channel: string, payload: Record<string, unknown>): unknown {
  switch (channel) {
    case "studio.v2":
      return handleV2(payload);
    case "studio.library":
      return library();
    case "studio.theme.save": {
      const theme = payload.theme as ThemeV2;
      if (!theme?.id) throw new Error("theme.id 缺失");
      const existing = store.get(theme.id);
      store.set(theme.id, {
        draft: clone(theme),
        saved: clone(theme),
        revision: (existing?.revision ?? 0) + 1,
        history: existing?.history ?? [],
      });
      return { ok: true, id: theme.id, bytes: JSON.stringify(theme).length };
    }
    case "studio.theme.remove": {
      const id = String(payload.id ?? "");
      store.delete(id);
      return { ok: true, remaining: store.size };
    }
    case "studio.apply":
      return { ok: true, applied: String(payload.id ?? "") };
    case "studio.state.put":
      return { ok: true };
    case "clipboard.writeText": {
      const text = String(payload.text ?? "");
      try {
        void navigator.clipboard?.writeText(text);
      } catch {
        /* 演示模式忽略 */
      }
      return { ok: true };
    }
    case "app.getAppearance":
      return { base: "dark", locale: "zh-CN" };
    case "studio.theme.export":
    case "studio.preview.save":
    case "studio.theme.import":
      return { ok: true, canceled: true };
    case "studio.image.put":
    case "studio.image.remove":
    case "studio.image.prune":
    case "studio.image.drop":
      return { ok: true, id: "", remaining: 0, removed: 0, total: 0 };
    case "studio.image.read":
      return { dataUrl: "" };
    case "view.setLayout": {
      if (payload.mode === "detach" || payload.mode === "redock") {
        throw new Error("INVALID_ARGUMENT: use view.setPlacement");
      }
      return { ok: true };
    }
    case "view.setPlacement": {
      const placement = payload.placement;
      if (placement !== "detached" && placement !== "docked") {
        throw new Error("INVALID_ARGUMENT: placement");
      }
      if (typeof document !== "undefined") {
        document.documentElement?.setAttribute(
          "data-pi-plugin-panel-shape",
          placement === "detached" ? "panel" : "view",
        );
      }
      emitEvent("view:placement", { placement });
      return { ok: true, placement };
    }
    case "view.designContext":
      return { ok: true };
    default:
      throw new Error(`unsupported panel channel: ${channel}`);
  }
}

if (!g.pluginBridge) {
  (g as unknown as { __piDemoBridge?: boolean }).__piDemoBridge = true;
  seed();
  g.pluginBridge = {
    invoke: async (channel: string, payload?: unknown) =>
      handleInvoke(channel, (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>),
    on: (event: string, handler: (...args: unknown[]) => void) => {
      let set = eventListeners.get(event);
      if (!set) {
        set = new Set();
        eventListeners.set(event, set);
      }
      set.add(handler);
      return () => {
        set.delete(handler);
        if (!set.size) eventListeners.delete(event);
      };
    },
    send: () => {},
    getDroppedFilePath: () => null,
  };
}

export const isDemoBridge = Boolean(g.pluginBridge);
