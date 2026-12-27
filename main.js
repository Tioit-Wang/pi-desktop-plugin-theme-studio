/**
 * 主题工坊 — PI-Desktop 插件 entry.
 *
 * 插件 id: pi.theme.studio
 * 命令 id: themeStudio.open
 * 面板:   renderer/index.html（ui.panel 独立窗口 + contributes.views 停靠视图共用）
 *
 * 走 ADR 0249 的运行时主题通道，因此**不写任何文件**：
 *
 *   pi.themes.upsert({ id, label, base, css })   注册/更新自己的主题
 *   pi.themes.remove(themeId)                     删除自己的主题
 *   pi.themes.list()                              列出自己的主题
 *   pi.app.setTheme(themeId)                      直接把某个主题应用为应用主题
 *
 * 主题库整份存在插件自己的 settings 里（studioState），每次加载时重新注册：
 * 运行时注册表在宿主内存中，插件重载后需要重建，这也让「主题存在 = 插件启用」
 * 成为自然语义。
 *
 * 校验与序列化都复用同目录的 lib/theme-core.js —— 面板预览和落盘注册用的是
 * 同一套 token 表、同一套白名单、同一个序列化实现，两边不可能漂移。
 *
 * 宿主注入全局 `pi`。
 */

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

/*
 * 共享主题模型是 ESM（lib/*.mjs）：渲染层直接 import，插件进程用动态 import
 * 拿同一份实现 —— 单一真相源，面板预览与落盘注册不可能漂移。
 *
 * main.js 自己是 CommonJS（宿主 plugin-host-process.mjs 先 require，失败才退到
 * import），所以这里用 let + 惰性加载，并在 onLoad 里先把它装上。
 */
let core = null;
let presets = null;
let studio;
const studioManifest = require('./manifest.json');

async function loadThemeModel() {
  if (core && presets) return;
  core = await import("./lib/theme-core.mjs");
  presets = await import("./lib/presets.mjs");
}

const COMMAND_ID = "themeStudio.open";
const STATE_KEY = "studioState";

/** 与宿主 THEME_LOCAL_ID_PATTERN 一致。 */
const THEME_ID_PATTERN = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;
const MAX_LABEL = 64;
const MAX_SURFACE_VALUE = 200;

const BUILTIN_PREFERENCES = ["system", "light", "dark"];

/** 承载本地图片的静态主题：路径固定，工坊重写它的 CSS。 */
 const LIVE_THEMES = {
   dark: { id: "live", label: "主题工坊 Live", file: "themes/live.css" },
   light: { id: "live-light", label: "主题工坊 Live (Light)", file: "themes/live-light.css" },
 };

 function liveThemeFor(base) {
   return base === "light" ? LIVE_THEMES.light : LIVE_THEMES.dark;
 }
 /**
  * 上传图片的上限 —— 必须与宿主对齐，**故意保留**这道检查。
  *
  * 宿主对「一个主题声明的资源合计」有 4MB 硬上限，而且它是 bail! 级别的：
  * 超了不是"这张图不生效"，而是 crates/host-core/src/plugins/validation.rs:238
  * 直接判 PLUGIN_INVALID，**整个插件加载不了**，用户还得手动删文件才能恢复。
  * 所以这里提前拦一道，报可读的错；它不限制你，它保护你不要把插件弄坏。
  */
 const MAX_ASSET_BYTES = 4 * 1024 * 1024;
 /** 上传图片的落地目录（相对插件包）。 */
 /** 图片落在插件**数据目录**（不在插件包里）：包内写文件会触发开发监听器重载。 */
const IMG_DIR_NAME = "images";
/** 图片 id 的合法形状：时间戳命名（也兼容旧的 16 位内容哈希）。 */
const IMAGE_ID_RE = /^[0-9A-Za-z][0-9A-Za-z_-]{7,63}$/;

/**
 * 预设随包带来的图片（相对插件根）：assets/presets/<图片 id>.png。
 *
 * 主题 CSS 只认绝对路径（ADR 0255），所以预设引用的贴图必须在加载时落进数据目录 ——
 * 包内文件不会出现在任何 url() 里。
 */
const PRESET_IMAGE_DIR = "assets/presets";

/** 未知面板 channel 会转发到这里；白名单之外一律报错。 */
 const PANEL_HANDLERS = {
   "studio.v2": (payload) => studio.request(payload),
   ...Object.fromEntries(['list','get','save','create','copy','rename','close','activate','events'].map(action =>
     [`studio.canvas.${action}`, payload => studio.request({ ...payload, action: `canvas.${action}` })])),
   "studio.library": () => readLibrary(),
   "studio.theme.save": (payload) => saveTheme(payload),
   "studio.theme.remove": (payload) => removeTheme(payload),
  "studio.theme.import": () => importThemes(),
  "studio.theme.export": (payload) => exportTheme(payload),
  "studio.preview.save": (payload) => savePreview(payload),
   "studio.apply": (payload) => applyTheme(payload),
   "studio.state.put": (payload) => writeState(payload),
   "studio.image.put": (payload) => putImage(payload),
   "studio.image.remove": (payload) => removeImage(payload),
   "studio.image.prune": () => pruneImages(),
  "studio.image.drop": (payload) => dropOrphan(payload),
  "studio.image.read": (payload) => readImageBytes(payload),
 };

/* ---------------------------------------------------------------- 读取 */

async function readState() {
  const settings = await pi.plugin.getSettings();
  const state = settings && settings[STATE_KEY];
  return state && typeof state === "object" ? state : {};
}

/**
 * 首帧的主题库：首次运行时从预设种下去，之后完全由用户数据决定。
 * 只返回面板需要的东西（含一次性下发的 data URL，预览与注册共用同一份）。
 */
async function readLibrary() {
  const state = await readState();
  const themes = Array.isArray(state.themes) && state.themes.length
    ? state.themes
    : presets.clone();
  const registered = await safeList();
  return {
     pluginId: pi.plugin.getId(),
     runtimeApi: await detectRuntimeApi(),
    themes: studio ? studio.list().map(({ id }) => studio.db.read(id).draft) : themes,
    active: typeof state.active === "string" ? state.active : "",
    applied: typeof state.applied === "string" ? state.applied : "",
    registered,
     // 注意：images / live 是库根上的字段，不是 defaults 的属性。
     images: imageList(state),
    // 盘上有、但登记表里没有的文件（见 orphanFiles）。
    orphans: orphanFiles(state.images || {}),
     live: { dark: LIVE_THEMES.dark, light: LIVE_THEMES.light },
     defaults: {
       dark: core.defaults("dark"),
       light: core.defaults("light"),
     },
  };
}

async function safeList() {

  try {
    return await pi.themes.list();
  } catch {
    return [];
  }
}

/**
 * 宿主运行时主题 API（ADR 0249）是否可用。
 *
 * PI-Desktop < 0.14.8 的插件进程里没有 `pi.themes`，直接调用会抛出
 * "Cannot read properties of undefined (reading 'upsert')" —— 对使用者毫无
 * 意义。所以启动时探测一次，之后所有写操作都给出可执行的提示。
 */
let runtimeApi = { available: null, reason: "" };

function missingApiError() {
  return new Error(
    "宿主的运行时主题 API 不可用（pi.themes / pi.app.setTheme）。" +
      "本插件需要 PI-Desktop ≥ 0.14.8；如果应用是从旧代码启动的，请从更新后的代码重启。" +
      (runtimeApi.reason ? " 原始错误：" + runtimeApi.reason : ""),
  );
}

async function detectRuntimeApi() {
  if (runtimeApi.available !== null) return runtimeApi;
  if (!pi.themes || typeof pi.themes.upsert !== "function") {
    runtimeApi = { available: false, reason: "pi.themes 不存在" };
    return runtimeApi;
  }
  try {
    await pi.themes.list();
    runtimeApi = { available: true, reason: "" };
  } catch (error) {
    runtimeApi = { available: false, reason: error.message };
  }
  return runtimeApi;
}

function requireRuntimeApi() {
  if (runtimeApi.available === false) throw missingApiError();
}

/* ------------------------------------------------------------ 校验 */

function themeIdError(id) {
  if (typeof id !== "string" || !THEME_ID_PATTERN.test(id)) {
    return `主题 id 必须是 [a-zA-Z][a-zA-Z0-9_-]{0,63}：${String(id || "(空)")}`;
  }
  return "";
}

/**
 * 校验一个主题设计，返回规范化后的副本。
 * 抛错而不是静默丢弃 —— 面板收到的就是可以直接展示给用户的原因。
 */
function normalizeTheme(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("主题必须是一个对象");
  }
  const idError = themeIdError(raw.id);
  if (idError) throw new Error(idError);

  const base = raw.base === "light" ? "light" : "dark";
  const label = String(raw.label || raw.id).trim().slice(0, MAX_LABEL) || raw.id;

  const tokens = {};
  const rawTokens = raw.tokens && typeof raw.tokens === "object" ? raw.tokens : {};
  for (const [key, value] of Object.entries(rawTokens)) {
    if (value === undefined || value === null || value === "") continue;
    if (typeof value !== "string" || value.length > 220) {
      throw new Error(`--ds-${key} 的值不合法`);
    }
    if (!core.TOKEN_KEYS.includes(key)) {
      throw new Error(`没有这个 token：--ds-${key}`);
    }
    if (!core.isTokenValueAllowed(key, value)) {
      throw new Error(`--ds-${key} 的值不被允许：${value.slice(0, 40)}`);
    }
    tokens[key] = core.normalizeColor(value);
  }

   // 侧边栏背景：结构化三选一（none / gradient / 图片），不接受自由文本。
   const sidebarImage = normalizeSidebarImage(raw.sidebarImage);

   // 背景区域按真实 DOM 层级逐个校验；右栏不接受图片（嵌入的是原生视图）。
   const regions = {};
   const rawRegions = raw.regions && typeof raw.regions === "object" ? raw.regions : {};
   for (const region of core.REGIONS) {
     const value = rawRegions[region.id];
     if (!value || typeof value !== "object") continue;
     regions[region.id] = normalizeRegion(region.id, value, region.fillOnly === true);
   }

   return { id: raw.id, label, base, tokens, sidebarImage, regions };
}

 /** 侧边栏背景 → 结构化三选一（none / gradient / 图片）。 */
 function normalizeSidebarImage(raw) {
   if (!raw || typeof raw !== "object" || raw.on !== true) return { on: false, kind: "none" };
   if (raw.kind === "gradient") {
     const from = core.isColorValue(raw.from) ? core.normalizeColor(raw.from) : "transparent";
     const to = core.isColorValue(raw.to) ? core.normalizeColor(raw.to) : "transparent";
     const angle = Number(raw.angle);
     return {
       on: true,
       kind: "gradient",
       angle: isFinite(angle) ? Math.max(0, Math.min(360, Math.round(angle))) : 160,
       from,
       to,
     };
   }
   // 图片只有「用户选的本地 PNG」这一种：读到哈希就算数，读不到就当没设。
   // 认不出的形状（旧版本的 kind:"builtin" / "slot"）优雅降级成「没有图片」，
   // 降级好过让整个主题加载失败。
   return normalizeImage(raw) || { on: false, kind: "none" };
 }

 /**
  * 一个区域的图片设置。fillOnly 的区域不接受图片。
  *
  * 只有一种输入：面板上传后得到的图片哈希。**没有哈希 = 没有图片**，返回
  * undefined 让调用方跳过 —— 面板上「刚打开开关还没选文件」是正常中间态，
  * 不该让整次保存失败。存在性在 saveTheme 里对着登记表检查（那里才有登记表）。
  */
 function normalizeImage(raw) {
   const id = String(raw.image || "").trim();
   if (!IMAGE_ID_RE.test(id)) return undefined;
   const out = { on: true, image: id };
   out.size = core.BACKGROUND_SIZES.indexOf(raw.size) !== -1 ? raw.size : "cover";
   out.repeat = core.BACKGROUND_REPEATS.indexOf(raw.repeat) !== -1 ? raw.repeat : "no-repeat";
   out.position =
     core.BACKGROUND_POSITIONS.indexOf(raw.position) !== -1 ? raw.position : "center";
   return out;
 }

 /** 一个区域的设置。取值全部走白名单，越界的抛错而不是静默丢弃。 */
 function normalizeRegion(id, raw, fillOnly) {
   const out = {};
   if (raw.fill !== undefined && raw.fill !== "") {
     if (!core.isColorValue(raw.fill)) throw new Error(`${id}.fill 必须是颜色`);
     out.fill = core.normalizeColor(raw.fill);
   }
   if (raw.gradient && raw.gradient.on === true) {
     if (!core.isColorValue(raw.gradient.from) || !core.isColorValue(raw.gradient.to)) {
       throw new Error(`${id}.gradient 的两个色标必须是颜色`);
     }
     const angle = Number(raw.gradient.angle);
     out.gradient = {
       on: true,
       angle: isFinite(angle) ? Math.max(0, Math.min(360, Math.round(angle))) : 160,
       from: core.normalizeColor(raw.gradient.from),
       to: core.normalizeColor(raw.gradient.to),
     };
   }
   if (!fillOnly && raw.image && typeof raw.image === "object") {
     const image = normalizeImage(raw.image);
     if (image) out.image = image;
   }
   const blur = Number(raw.blur);
   if (isFinite(blur) && blur > 0) out.blur = Math.min(core.MAX_BLUR, Math.round(blur));
   if (typeof raw.radius === "string" && raw.radius.trim()) {
     const radius = raw.radius.trim();
     if (!/^\d{1,3}px$/.test(radius)) throw new Error(`${id}.radius 必须形如 12px`);
     out.radius = radius;
   }
   return out;
 }

/* ------------------------------------------------------------ 注册 */

/** 用 lib/theme-core.js 生成 CSS —— 与面板预览完全同一套实现。 */
function buildCss(theme, images) {
  return core.serialize(theme.base, theme, {
    rootSelector: core.selectorFor(theme.base),
    resolveImage: (image) => imagePath(image, images),
    note: `${theme.label} —— 由主题工坊 pi.theme.studio 生成。`,
  });
}

/**
 * 图片怎么落地：用户上传的 PNG → 包内相对路径，由宿主改写成 plugin-asset://。
 * 只有静态贡献的主题能用 —— 运行时注册的 CSS 走的是不带资源解析器的
 * sanitizeThemeCss，url() 只能是 data:（ADR 0249）。
 */
/**
 * 登记表里的这张图现在还能用吗？
 *
 * 登记表（settings 里的 studioState.images）可能比文件活得久：文件被插件之外
 * 的任何东西删掉之后，记录还在。所以「能用」= 有记录 **且** 文件真的在盘上。
 */
function imageUsable(id, images) {
  const entry = images && images[String(id || "")];
  if (!entry) return false;
  try {
    return fs.statSync(entry.path).isFile();
  } catch {
    return false;
  }
}

/**
 * 图片怎么落地：**绝对路径**。
 *
 * 宿主现在允许主题 CSS 直接引用绝对路径（ADR 0255），所以这里不再需要把文件
 * 复制进插件包 —— 路径写进 CSS，宿主按文件系统提供字节。
 */
function imagePath(image, images) {
  if (!image || image.on !== true || !imageUsable(image.image, images)) return "";
  // 正斜杠：CSS 字符串里的 `\` 是转义前缀（`C:\Users` 会变成 `C:Users`），
  // 而宿主与 Node 都接受 `/`。
  return String(images[String(image.image)].path).replace(/\\/g, "/");
}

 /** 这份设计用到了上传的图片吗？（有图片就说明 CSS 里会出现绝对路径） */
function usesImages(theme, images) {
  const sides = [theme && theme.sidebarImage];
  const regions = (theme && theme.regions) || {};
  for (const id of Object.keys(regions)) sides.push(regions[id] && regions[id].image);
  return sides.some((image) => image && image.on === true && imageUsable(image.image, images));
}

 /** 这份设计引用了哪些图片哈希（用于校验与裁剪）。 */
 function referencedImages(theme) {
   const out = new Set();
   const sides = [theme && theme.sidebarImage];
   const regions = (theme && theme.regions) || {};
   for (const id of Object.keys(regions)) sides.push(regions[id] && regions[id].image);
   for (const image of sides) {
     if (image && image.on === true && image.image) {
       out.add(String(image.image));
     }
   }
   return out;
 }

 /**
 * 清掉还没有绝对路径的图片记录。
 *
 * v0.5.0 的登记表存的是包内相对路径（`file`），而包内图片已经不再使用：这些记录既读
 * 不到文件，也没有可用的 path，只会让读取/预览抛错。一并把设计里对它们的引用清成
 * 「没有图片」，主题照常可用。
 */
function migrateImages(state) {
  const images = state.images || {};
  const stale = new Set(
    Object.keys(images).filter((id) => {
      const entry = images[id];
      return !entry || typeof entry.path !== "string" || !entry.path;
    }),
  );
  if (!stale.size) return { changed: false, dropped: 0 };

  const next = {};
  for (const id of Object.keys(images)) {
    if (!stale.has(id)) next[id] = images[id];
  }
  const themes = (Array.isArray(state.themes) ? state.themes : []).map((theme) => {
    let touched = false;
    for (const id of referencedImages(theme)) {
      if (stale.has(id)) touched = true;
    }
    if (!touched) return theme;
    let next2 = theme;
    for (const id of stale) next2 = withImageDetached(next2, id);
    return next2;
  });
  return { changed: true, dropped: stale.size, images: next, themes };
}

/**
 * 重新注册若干主题（图片被删/被换之后调用）。
 *
 * 运行时通道就是消息，不写文件，所以这一步不会重载插件。
 */
async function refreshThemes(themes, images) {
  requireRuntimeApi();
  let refreshed = 0;
  for (const theme of themes) {
    try {
      await registerTheme(normalizeTheme(theme), images);
      refreshed += 1;
    } catch {
      /* 注册不了就跳过，下一次保存会再试 */
    }
  }
  return refreshed;
}

async function registerTheme(theme, images) {
   requireRuntimeApi();
   if (!pi.themes || typeof pi.themes.upsert !== "function") throw missingApiError();
   const css = buildCss(theme, images);
   await pi.themes.upsert({ id: theme.id, label: theme.label, base: theme.base, css });
   return css.length;
 }

/** 宿主只接受「当前已注册」的 id，所以先注册再应用。 */
async function registeredThemeId(localId) {
  const list = await safeList();
  const full = `plugin:${pi.plugin.getId()}:${localId}`;
  for (const row of list) {
    if (row.themeId === localId || row.id === full) return row.id;
  }
  return null;
}

/* ------------------------------------------------------------ 动作 */

 async function saveTheme(payload) {
   const theme = normalizeTheme(payload && payload.theme);
   const state = await readState();
   const themes = Array.isArray(state.themes) && state.themes.length ? state.themes : presets.clone();

   const index = themes.findIndex((entry) => entry && entry.id === theme.id);
   if (index === -1) {
     themes.push(theme);
   } else {
     // 保留 builtin 标记，预设被编辑后仍然是「原本那套预设」。
     themes[index] = { ...theme, ...(themes[index].builtin ? { builtin: true } : {}) };
   }


   // 引用到的图片必须真的存在、且文件还在盘上：主题 CSS 会用绝对路径指向它，
   // 少了这一步，宿主会拿到一个指向空文件的 url()。
   const images = state.images || {};
   for (const hash of referencedImages(theme)) {
     if (!images[hash]) {
       throw new Error(`主题引用了不存在的图片（${hash}）—— 请重新上传那张图`);
     }
     if (!imageUsable(hash, images)) {
       throw new Error(
         `图片文件已不在磁盘上（${images[hash].path}）—— 请重新上传「${images[hash].name || hash}」`,
       );
     }
   }

   // 只有一条通道：运行时注册。宿主现在会解析主题 CSS 里的绝对路径（ADR 0255），
   // 所以图片不再需要复制进插件包，也就不需要静态贡献与 manifest 声明。
   const result = { channel: "runtime", bytes: await registerTheme(theme, images) };
   await persist({ ...state, themes, active: theme.id });
   if (studio) {
     const previous = studio.db.seed(theme);
     if (!previous.draft.builtin) {
       studio.db.patch(theme.id, previous.revision, theme, 'legacy');
       studio.db.save(theme.id);
     }
   }
   const fullId = await registeredThemeId(theme.id);
   return { ok: true, id: theme.id, ...result, fullId };
 }

 

 /* --------------------------------------------------- 图片登记与声明 */

 /** 登记表 → 数组（面板用）。 */
/**
 * 图片登记表 → 数组（面板用）。
 *
 * `id` 是落地文件名去掉扩展名的那一段（时间戳），不是内容哈希：同一张图上传两次
 * 就是两个文件、两条记录 —— 一张图只属于一个主题，删它不必管别人。
 */
function imageList(state) {
  const images = (state && state.images) || {};
  return Object.keys(images)
    .map((id) => ({ ...images[id], id }))
    .sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
}

/** 落地文件名：本地时间戳 + 毫秒 + 4 位随机，肉眼可读且不会重名。 */
function imageStamp() {
  const now = new Date();
  const pad = (value, width) => String(value).padStart(width, "0");
  const stamp =
    `${now.getFullYear()}${pad(now.getMonth() + 1, 2)}${pad(now.getDate(), 2)}` +
    `-${pad(now.getHours(), 2)}${pad(now.getMinutes(), 2)}${pad(now.getSeconds(), 2)}` +
    `-${pad(now.getMilliseconds(), 3)}`;
  const salt = Math.floor(Math.random() * 0xffff).toString(16).padStart(4, "0");
  return `${stamp}-${salt}`;
}

/** 把某个主题里对这张图的引用去掉（区域 + 侧边栏）。 */
function withImageDetached(theme, id) {
  const strip = (image) =>
    image && image.on === true && String(image.image || "") === id
      ? { ...image, on: false, image: "" }
      : image;
  const clone = { ...theme, sidebarImage: strip(theme.sidebarImage) };
  const regions = theme.regions || {};
  const next = {};
  for (const regionId of Object.keys(regions)) {
    const region = regions[regionId] || {};
    next[regionId] = { ...region, image: strip(region.image) };
  }
  clone.regions = next;
  return clone;
}

 /**
 * 登记表 → 真实存在的包内相对路径。
 *
 * manifest 的 assets[] 与静态 CSS 的 url() 必须用同一份判据：声明里出现一个不存在的
 * 文件，宿主会以 PLUGIN_INVALID: asset missing 拒掉**整个插件**，所以只声明真的在盘上的。
 */






/** 把相对路径解析限制在 themes/img 之内。 */
/**
 * 图片在插件数据目录里的绝对路径。
 *
 * 数据目录不在开发插件监听器范围内，所以上传/换图不会再触发插件重载，
 * 也就不会把面板窗口连带关掉。
 */
let imagesDir = "";
async function ensureImagesDir() {
  if (imagesDir) return imagesDir;
  const base = await pi.plugin.getDataPath();
  imagesDir = path.join(base, IMG_DIR_NAME);
  fs.mkdirSync(imagesDir, { recursive: true });
  return imagesDir;
}

/** 登记表里这张图的绝对路径（图片永远在数据目录里）。 */
function imageTarget(id) {
  if (!imagesDir) throw new Error("图片目录尚未初始化");
  return path.join(imagesDir, `${String(id || "")}.png`);
}

 function totalImageBytes(images) {
   let total = 0;
   for (const hash of Object.keys(images || {})) total += Number(images[hash].bytes) || 0;
   return total;
 }

 

/**
 * 上传一张 PNG。
 *
 * 规则：文件名 = 时间戳，每次上传都是新文件（不按内容去重）；一张图只属于一个
 * 主题（owner = 正在编辑的那个）；没有数量上限。唯一的硬限制来自宿主：
 * 单个主题声明的资源合计 ≤ 4MB，而静态贡献只承载当前应用的那个主题。
 */
/**
 * 上传一张 PNG —— 写进插件数据目录，**不碰插件包**。
 *
 * 因此不会触发开发插件监听器重载：上传完面板还在，预览立刻更新。
 * 文件名 = 时间戳，每次上传都是新文件；一张图只属于一个主题（owner）。
 */
async function putImage(payload) {
  const bytes = payload && payload.bytes;
  const length = bytes && typeof bytes.length === "number" ? bytes.length : 0;
  if (!length) throw new Error("图片为空");
  if (length > MAX_ASSET_BYTES) {
    throw new Error(
      `宿主规定单个主题的资源合计不能超过 ${Math.round(MAX_ASSET_BYTES / 1024 / 1024)}MB，` +
        `这张图本身就有 ${(length / 1024 / 1024).toFixed(1)}MB`,
    );
  }
  const isPng =
    length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (!isPng) throw new Error("只接受 PNG（请先转成 .png 再选）");

  await ensureImagesDir();
  const state = await readState();
  const owner = String((payload && payload.themeId) || "").trim();
  const buffer = Buffer.from(bytes);
  const id = imageStamp();
  const target = imageTarget(id);
  fs.writeFileSync(target, buffer);
  const images = { ...(state.images || {}) };
  images[id] = {
    path: target,
    bytes: length,
    name: String((payload && payload.name) || "").trim().slice(0, 120) || `${id}.png`,
    addedAt: Date.now(),
    owner,
  };
  await persist({ ...state, images });
  return {
    ok: true,
    id,
    hash: id,
    path: target,
    name: images[id].name,
    bytes: images[id].bytes,
    owner,
    total: totalImageBytes(images),
  };
}

/**
 * 删除一张图片：文件 + 登记 + 所有设计里对它的引用一起清掉。
 *
 * 一张图只属于一个主题，所以删它不需要先让谁「松手」：引用它的设计会被自动改成
 * 「没有图片」，不会留下引用不到文件的主题。
 */
async function removeImage(payload) {
  const id = String((payload && (payload.id || payload.hash)) || "").trim();
  const state = await readState();
  const images = { ...(state.images || {}) };
  const entry = images[id];
  if (!entry) throw new Error(`图片不存在：${id || "(空)"}`);

  try {
    fs.unlinkSync(entry.path);
  } catch {
    /* 文件可能已经不在了 */
  }
  delete images[id];

  const themes = (Array.isArray(state.themes) ? state.themes : []).map((theme) =>
    referencedImages(theme).has(id) ? withImageDetached(theme, id) : theme,
  );
  await persist({ ...state, images, themes });

  // 引用被清掉的主题要重新注册一次，否则窗口上还挂着那张已经删掉的图。
  await refreshThemes(themes, images);
  return { ok: true, total: totalImageBytes(images) };
}

 /** 清理没有任何设计引用的图片（文件 + 登记 + manifest 声明一起清）。 */
 async function pruneImages() {
   const state = await readState();
   const images = { ...(state.images || {}) };
   const themes = Array.isArray(state.themes) ? state.themes : [];
   const used = new Set();
   for (const theme of themes) {
     for (const hash of referencedImages(theme)) used.add(hash);
   }

   let removed = 0;
   for (const hash of Object.keys(images)) {
     if (used.has(hash)) continue;
     try {
       fs.unlinkSync(images[hash].path);
     } catch {
       /* 已不在 */
     }
     delete images[hash];
     removed += 1;
   }
   if (!removed) return { ok: true, removed: 0, total: totalImageBytes(images) };

   await persist({ ...state, images });
   return { ok: true, removed, total: totalImageBytes(images) };
 }

/**
 * 图片目录里没有登记记录的文件（孤儿）。
 *
 * 典型来源：插件被卸载/重装后登记表被清空，但文件还在盘上。它们既不会被声明、
 * 也不会被任何主题引用，只是白占地方 —— 所以列出来让用户可以自己清掉。
 */
/**
 * 数据目录里没有登记记录的文件（孤儿）。
 *
 * 典型来源：登记表被清空（例如插件被卸载重装）但文件还在。它们不再被任何主题
 * 引用，只是白占地方 —— 列出来让用户自己清。
 */
function orphanFiles(images) {
  if (!imagesDir) return [];
  const registered = new Set(imageList({ images }).map((entry) => entry.path));
  let names = [];
  try {
    names = fs.readdirSync(imagesDir);
  } catch {
    return [];
  }
  const out = [];
  for (const name of names) {
    if (!/\.png$/i.test(name)) continue;
    const full = path.join(imagesDir, name);
    if (registered.has(full)) continue;
    let bytes = 0;
    try {
      bytes = fs.statSync(full).size;
    } catch {
      continue;
    }
    out.push({ path: full, bytes, name });
  }
  return out;
}

/** 删掉一个孤儿文件。只接受 themes/img 下按时间戳命名的图片文件。 */
/** 删掉一个孤儿文件。只接受图片目录里的 .png。 */
async function dropOrphan(payload) {
  const target = String((payload && (payload.path || payload.file)) || "").trim();
  if (!target || !imagesDir) throw new Error(`只能清理图片目录里的文件：${target || "(空)"}`);
  if (path.dirname(target) !== path.resolve(imagesDir)) {
    throw new Error(`只能清理图片目录里的文件：${target}`);
  }
  if (!/\.png$/i.test(target)) throw new Error(`只清理 PNG：${target}`);
  const state = await readState();
  const images = state.images || {};
  if (imageList({ images }).some((entry) => entry.path === target)) {
    throw new Error("这张图还在登记表里，请用「删除文件」而不是「清理未登记文件」");
  }
  try {
    fs.unlinkSync(target);
  } catch {
    /* 已经不在了 */
  }
  return { ok: true, orphans: orphanFiles(images) };
}

/**
 * 把一张图读成 data: URL。面板预览用它兜底：宿主 scheme 在面板会话里不一定可用，
 * 而 data: 一定可用（宿主自己的主题规则也只允许 data:）。
 */
async function readImageBytes(payload) {
  const id = String((payload && (payload.id || payload.hash)) || "").trim();
  const state = await readState();
  const entry = (state.images || {})[id];
  if (!entry) throw new Error(`图片不存在：${id || "(空)"}`);
  if (typeof entry.path !== "string" || !entry.path) {
    throw new Error(`这张图是旧版本的记录（没有绝对路径）：${entry.name || id} —— 请重新上传`);
  }
  const bytes = fs.readFileSync(entry.path);
  return {
    ok: true,
    id,
    mime: "image/png",
    bytes: bytes.length,
    dataUrl: `data:image/png;base64,${bytes.toString("base64")}`,
  };
}

/* ==================================================================== *
 * 导入 / 导出（ZIP）
 *
 *   exportTheme   选一个目录 → 写一个自包含的 zip：主题设计 + 图片字节 + 预览图 + CSS
 *   importThemes  选一个目录 → 找 zip（或解开的同名目录）→ 图片落地 → 主题注册
 *   savePreview   选一个目录 → 只写一张预览图 PNG
 *
 * 三个约束决定了实现形态：
 *
 * 1. **不能引依赖**。插件包安装时不带 node_modules，所以 ZIP 用 Node 自带的
 *    zlib（deflateRaw / inflateRaw）自己拼，几十行就够。
 * 2. **位置由用户指定**。`pi.fs.requestDirectory()` 弹的是宿主的原生目录对话框
 *    （面板调用白名单里有它，注释还写明「选目录这个动作必须是面板能做的」，不需要任何
 *    fs 权限）。拿到路径后用 node:fs 读写 —— 范围只有用户刚指的那一个目录，文件名由
 *    我们固定，不遍历、不递归到别处。
 * 3. **自包含**。主题 CSS 里图片是绝对路径（ADR 0255），所以导出必须把图片字节一起
 *    带上；导入端把它落进本机数据目录并改写引用，换台机器才真的能用。
 * ==================================================================== */

/** 导出清单里的生成器版本：直接读 manifest，免得两处版本漂移。 */
function pluginVersion() {
  try {
    // 用 fs 读而不是 Node 的模块加载：平台的审计规则 SEC003 把「非字面量的模块加载」
    // 判成动态模块加载（BLOCKER）；读一个 JSON 没必要踩它。
    const raw = fs.readFileSync(path.join(__dirname, "manifest.json"), "utf8");
    return String(JSON.parse(raw).version || "unknown");
  } catch {
    return "unknown";
  }
}

/* ---------------------------------------------------------------- ZIP */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** ZIP 的时间戳是 DOS 格式（秒只有 2 秒精度）。 */
function dosDateTime(date) {
  const time =
    (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

/** 一组 {name, data} → zip 字节。压得动就用方法 8，压不动原样存（方法 0）。 */
function zipWrite(entries) {
  const { time, day } = dosDateTime(new Date());
  const parts = [];
  const central = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, "utf8");
    const content = Buffer.isBuffer(entry.data)
      ? entry.data
      : Buffer.from(String(entry.data), "utf8");
    const deflated = zlib.deflateRawSync(content, { level: 6 });
    const compress = deflated.length < content.length;
    const body = compress ? deflated : content;
    const method = compress ? 8 : 0;
    const crc = crc32(content);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // 文件名按 UTF-8
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(content.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    parts.push(local, name, body);

    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(20, 4);
    dir.writeUInt16LE(20, 6);
    dir.writeUInt16LE(0x0800, 8);
    dir.writeUInt16LE(method, 10);
    dir.writeUInt16LE(time, 12);
    dir.writeUInt16LE(day, 14);
    dir.writeUInt32LE(crc, 16);
    dir.writeUInt32LE(body.length, 20);
    dir.writeUInt32LE(content.length, 24);
    dir.writeUInt16LE(name.length, 28);
    dir.writeUInt32LE(offset, 42);
    central.push(dir, name);

    offset += local.length + name.length + body.length;
  }

  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...parts, directory, end]);
}

/** zip 字节 → Map<条目名, Buffer>。方法 0/8 都支持（资源管理器压出来的也是 8）。 */
function zipRead(buffer) {
  let eocd = -1;
  const floor = Math.max(0, buffer.length - 66_000);
  for (let i = buffer.length - 22; i >= floor; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("不是 zip 文件（找不到目录结尾）");

  const total = buffer.readUInt16LE(eocd + 10);
  let cursor = buffer.readUInt32LE(eocd + 16);
  const files = new Map();

  for (let index = 0; index < total; index += 1) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error("zip 目录损坏");
    }
    const method = buffer.readUInt16LE(cursor + 10);
    const size = buffer.readUInt32LE(cursor + 20);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.subarray(cursor + 46, cursor + 46 + nameLength).toString("utf8");

    // 数据起点按**本地头**的长度算（两边可能不一致）。
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const raw = buffer.subarray(start, start + size);

    files.set(name, method === 8 ? zlib.inflateRawSync(raw) : Buffer.from(raw));
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

/* ------------------------------------------------------------ 文件名 */

/** 文件名里不能有的字符 + 长度上限；中文照留。 */
function safeFileName(value, fallback) {
  const cleaned = String(value || "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return cleaned || fallback;
}

function fileStamp() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return (
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
    `-${pad(now.getHours())}${pad(now.getMinutes())}`
  );
}

/** 同名就加 -2 / -3，绝不覆盖用户已有的文件。 */
function uniquePath(dir, base, extension) {
  let candidate = path.join(dir, `${base}${extension}`);
  let index = 2;
  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${base}-${index}${extension}`);
    index += 1;
  }
  return candidate;
}

/** 让用户选一个目录；取消返回 null。 */
async function pickDirectory() {
  if (!pi.fs || typeof pi.fs.requestDirectory !== "function") {
    throw new Error("这个宿主没有 pi.fs.requestDirectory，无法选择导出/导入位置");
  }
  const picked = await pi.fs.requestDirectory();
  return picked && picked.path ? String(picked.path) : null;
}

/* ------------------------------------------------------------ 导出 */

const EXPORT_FORMAT = "pi.theme.studio/theme-export";
const EXPORT_VERSION = 1;

function themeReadme(theme, exportedAt) {
  return [
    "主题工坊 · 主题导出",
    "",
    `主题：${theme.label}（id: ${theme.id}，${theme.base} 基底）`,
    `导出时间：${exportedAt}`,
    "生成者：主题工坊 pi.theme.studio",
    "",
    "目录里有什么",
    "  theme.json    这个主题的完整设计（token 覆盖、各区域背景、左栏底图）。导入认的就是它。",
    "  theme.css     由上面的设计生成的 CSS，可以直接给人手工使用（图片按导出机器的路径引用）。",
    "  preview.png   这个主题在 1280×800 预览里的样子。",
    "  images/       主题用到的 PNG 原图字节。",
    "  manifest.json 清单元信息（版本、文件列表、图片大小）。",
    "",
    "怎么导入",
    "  主题工坊面板 →「导出」→「导入主题…」→ 选中**这个 zip 所在的文件夹**。",
    "  （宿主给插件的只有目录选择对话框，所以选的是文件夹；把 zip 解开放进一个文件夹同样能导入。）",
    "",
    "导入时如果 id 已被占用，会派生成 xxx-2，不会覆盖你已有的主题。",
  ].join("\n");
}

async function exportTheme(payload) {
  const input = payload && typeof payload === "object" ? payload : {};
  const theme = normalizeTheme(input.theme);
  const state = await readState();
  const images = state.images || {};

  // 图片必须真的在盘上：zip 里要放它的字节。
  const imageEntries = [];
  for (const id of referencedImages(theme)) {
    const entry = images[id];
    if (!entry || !imageUsable(id, images)) {
      throw new Error(`主题引用的图片不在磁盘上（${id}），无法导出 —— 请重新上传那张图`);
    }
    imageEntries.push({ id, name: entry.name || `${id}.png`, bytes: entry.bytes || 0 });
  }

  const dir = await pickDirectory();
  if (!dir) return { ok: false, canceled: true };

  const exportedAt = new Date().toISOString();
  const preview = String(input.previewPng || "");
  const previewBytes = /^[A-Za-z0-9+/=]{100,}$/.test(preview) ? Buffer.from(preview, "base64") : null;

  const entries = [
    { name: "theme.json", data: Buffer.from(JSON.stringify(theme, null, 2), "utf8") },
    { name: "theme.css", data: Buffer.from(buildCss(theme, images), "utf8") },
    { name: "README.txt", data: Buffer.from(themeReadme(theme, exportedAt), "utf8") },
    {
      name: "manifest.json",
      data: Buffer.from(
        JSON.stringify(
          {
            format: EXPORT_FORMAT,
            schemaVersion: EXPORT_VERSION,
            exportedAt,
            generator: { plugin: pi.plugin.getId(), version: pluginVersion() },
            theme: { id: theme.id, label: theme.label, base: theme.base },
            images: imageEntries.map((image) => ({
              id: image.id,
              file: `images/${image.id}.png`,
              bytes: image.bytes,
            })),
            hasPreview: Boolean(previewBytes),
            files: [
              "theme.json",
              "theme.css",
              "README.txt",
              "manifest.json",
              ...(previewBytes ? ["preview.png"] : []),
              ...imageEntries.map((image) => `images/${image.id}.png`),
            ],
          },
          null,
          2,
        ),
        "utf8",
      ),
    },
    ...(previewBytes ? [{ name: "preview.png", data: previewBytes }] : []),
    ...imageEntries.map((image) => ({
      name: `images/${image.id}.png`,
      data: fs.readFileSync(images[image.id].path),
    })),
  ];

  const target = uniquePath(dir, `${safeFileName(theme.label, "theme")}-${fileStamp()}`, ".zip");
  const archive = zipWrite(entries);
  fs.writeFileSync(target, archive);

  return {
    ok: true,
    path: target,
    bytes: archive.length,
    entries: entries.length,
    images: imageEntries.length,
    preview: Boolean(previewBytes),
  };
}

/** 只导出预览图。 */
async function savePreview(payload) {
  const input = payload && typeof payload === "object" ? payload : {};
  const png = String(input.png || "");
  if (!/^[A-Za-z0-9+/=]{100,}$/.test(png)) throw new Error("预览图数据不合法");
  const dir = await pickDirectory();
  if (!dir) return { ok: false, canceled: true };
  const target = uniquePath(dir, `${safeFileName(input.label, "theme")}-预览-${fileStamp()}`, ".png");
  const bytes = Buffer.from(png, "base64");
  fs.writeFileSync(target, bytes);
  return { ok: true, path: target, bytes: bytes.length };
}

/* ------------------------------------------------------------ 导入 */

/**
 * 从用户选的目录里读一个导出包。
 *
 * 三种形态都认：
 *   1. 目录里只有一个 .zip     → 读那个 zip
 *   2. 目录里是解开的导出包    → 读 theme.json（+ images/）
 *   3. 目录里有多个 zip        → 报错并列出名字，让用户自己分开
 */
function readExportSource(dir) {
  const names = fs.readdirSync(dir);
  const zips = names.filter((name) => /\.zip$/i.test(name));
  if (zips.length === 1) {
    const zipPath = path.join(dir, zips[0]);
    return { kind: "zip", source: zipPath, files: zipRead(fs.readFileSync(zipPath)) };
  }
  if (zips.length > 1) {
    throw new Error(
      `这个文件夹里有多个 zip，不知道用哪个：${zips.slice(0, 5).join("、")}。请把它们分开。`,
    );
  }
  const themeFile = names.find((name) => /^theme\.json$/i.test(name));
  if (themeFile) {
    const files = new Map();
    files.set("theme.json", fs.readFileSync(path.join(dir, themeFile)));
    const imagesDir = path.join(dir, "images");
    if (fs.existsSync(imagesDir) && fs.statSync(imagesDir).isDirectory()) {
      for (const image of fs.readdirSync(imagesDir)) {
        if (/\.png$/i.test(image)) {
          files.set(`images/${image}`, fs.readFileSync(path.join(imagesDir, image)));
        }
      }
    }
    return { kind: "folder", source: dir, files };
  }
  throw new Error(
    `这个文件夹里既没有 .zip，也没有 theme.json：${names.slice(0, 6).join("、") || "(空)"}`,
  );
}

async function importThemes() {
  const dir = await pickDirectory();
  if (!dir) return { ok: false, canceled: true };

  const { kind, source, files } = readExportSource(dir);
  const themeBytes = files.get("theme.json");
  if (!themeBytes) throw new Error("导出包里没有 theme.json");

  let incoming;
  try {
    incoming = JSON.parse(themeBytes.toString("utf8"));
  } catch (error) {
    throw new Error(`theme.json 解析失败：${error.message}`);
  }
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
    throw new Error("theme.json 不是一个主题对象");
  }

  const state = await readState();
  const themes = Array.isArray(state.themes) && state.themes.length ? state.themes : presets.clone();
  const taken = new Set(themes.map((theme) => theme.id));

  // 图片：按主题引用的 id 去包里找同名文件，落进本机数据目录。
  const idMap = {};
  let imageCount = 0;
  const missing = [];
  for (const oldId of referencedImages(incoming)) {
    const bytes = files.get(`images/${oldId}.png`);
    if (!bytes) {
      missing.push(oldId);
      continue;
    }
    const saved = await putImage({ bytes, name: `${oldId}.png`, themeId: "import" });
    idMap[oldId] = saved.id;
    imageCount += 1;
  }

  const theme = JSON.parse(JSON.stringify(incoming));
  if (typeof theme.label !== "string" || !theme.label.trim()) theme.label = "导入的主题";
  const base = THEME_ID_PATTERN.test(String(theme.id || "")) ? String(theme.id) : "imported";
  let id = base;
  let suffix = 2;
  while (taken.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  const renamed = id !== base ? `${base} → ${id}` : "";
  theme.id = id;

  // 引用换成新 id；包里缺的那张就当没设（不因为少一张图毁掉整个导入）。
  const fix = (image) => {
    if (!image || image.on !== true || !image.image) return image;
    const next = idMap[image.image];
    return next ? { ...image, image: next } : { ...image, on: false, image: "" };
  };
  if (theme.sidebarImage && theme.sidebarImage.on === true && theme.sidebarImage.kind === "image") {
    theme.sidebarImage = fix(theme.sidebarImage);
  }
  const regions = {};
  for (const regionId of Object.keys(theme.regions || {})) {
    regions[regionId] = { ...theme.regions[regionId], image: fix(theme.regions[regionId].image) };
  }
  theme.regions = regions;

  const result = await saveTheme({ theme });
  return {
    ok: true,
    kind,
    source,
    imported: { id: theme.id, label: theme.label, bytes: result.bytes },
    renamed: renamed ? [renamed] : [],
    images: imageCount,
    missingImages: missing,
  };
}

async function removeTheme(payload) {
  return studio.remove(payload?.id, payload?.baseRevision);
}

async function applyTheme(payload) {
   requireRuntimeApi();
   const raw = String((payload && payload.id) || "").trim();
  if (BUILTIN_PREFERENCES.indexOf(raw) !== -1) {
     if (!pi.app || typeof pi.app.setTheme !== "function") throw missingApiError();
     await pi.app.setTheme(raw);
    const state = await readState();
    await persist({ ...state, applied: raw });
    return { ok: true, applied: raw };
  }

   // 主题可能以两种方式存在，而且不一定叫它自己的名字：
   //   没有图片 → 运行时注册，宿主 id 是 plugin:<插件>:<主题 id>
   //   有图片   → 写进静态贡献的 live.css，宿主 id 是 plugin:<插件>:live（或 live-light）
   // 还有一层时序：插件刚重载完时运行时注册表还是空的。所以这里按通道解析，
   // 解析不到就现注册一次，而不是直接报「尚未注册」。
   const current = await readState();
   const known = Array.isArray(current.themes) && current.themes.length
     ? current.themes
     : presets.clone();
   const theme = known.find((entry) => entry && entry.id === raw);
   const images = current.images || {};

   // 主题一定以它自己的 id 在运行时注册表里（现在只有这一条通道）。
   let full = await registeredThemeId(raw);
   if (!full && theme) {
     await registerTheme(theme, images);
     full = await registeredThemeId(raw);
   }
   if (!full) {
     throw new Error(`应用失败：宿主里找不到主题 ${raw}（保存一次后重试）`);
   }
   if (!pi.app || typeof pi.app.setTheme !== "function") throw missingApiError();
   await pi.app.setTheme(full);
   await persist({ ...current, applied: raw, themes: known });
   return { ok: true, applied: raw, fullId: full };
}

/* ------------------------------------------------------------ 持久化 */

async function persist(state) {
  // 不设自加的大小上限：宿主对插件设置没有限制，用户想存多少主题就存多少。
  const encoded = JSON.stringify(state);
  await pi.plugin.setSettings({ [STATE_KEY]: state });
  return encoded.length;
}

async function writeState(payload) {
  const next = payload && payload.state;
  if (!next || typeof next !== "object" || Array.isArray(next)) {
    throw new Error("state 必须是一个对象");
  }
  const state = await readState();
  const merged = { ...state, ...next };
  return { ok: true, bytes: await persist(merged) };
}

﻿/* ==================================================================== *
 * Agent 工具
 *
 * 让 Agent 直接按用户的一句话生成/修改主题，例如
 * 「把 C:\pics\bg.png 作为整窗背景，内容区透出来」「左栏换成冷紫渐变」。
 *
 * 四个工具，覆盖「看一眼 → 传图 → 写 → 删」：
 *   theme_studio_list          结构总览（有多少个主题 / 哪个在用 / 区域表 / token 目录）
 *   theme_studio_import_image  把用户给的 PNG 路径导入图片库，得到一个 id
 *   theme_studio_write         新建或修改一个主题（tokens / 区域 / 左侧底图 / 透出）
 *   theme_studio_delete        删除主题（可选顺带清理没用到的图片）
 *
 * 为什么这么少：schema 每一轮都要进模型的上下文，工具越多越贵；而一次 write 就能同时
 * 改 token、区域、图片与透明，所以常见需求一轮就够。
 *
 * 语义是**声明式合并**，不是「一步步操作」：args 里出现哪个字段就改哪个，没出现的保持
 * 原样。同一个工具因此既能新建也能微调，Agent 不用记两套语义。
 *
 * 与 manifest.json 的 contributes.agentTools 必须保持一致（宿主先按 manifest 声明
 * 授权，运行时再按这里的描述注册）。两处都改了才算改完。
 * ==================================================================== */

/** 工具名（宿主会自动加插件前缀，这里用短名）。 */
const AGENT_TOOL = {
  list: "theme_studio_list",
  importImage: "theme_studio_import_image",
  write: "theme_studio_write",
  remove: "theme_studio_delete",
};

/**
 * 每个工具的 execute 都套这一层：校验失败返回 `{ok:false,error}` 而不是抛异常。
 *
 * 抛异常时模型只看到一句 "tool failed"，而结构化错误里带着 key/值/可用集合，它能自己
 * 改对再试一次。四个工具在这件事上保持一致。
 */
function guarded(handler) {
  return async (args, ctx) => {
    try {
      ctx?.signal?.throwIfAborted();
      if (['plan', 'goal'].includes(ctx?.mode) && handler !== toolList) throw Error('只读模式不允许修改');
      return await handler(args, ctx);
    } catch (error) {
      return { ok: false, error: String((error && error.message) || error), code: error.code, revision: error.revision, conflicts: error.paths };
    }
  };
}

/** 区域表：给 Agent 一个稳定的 id 列表，省得它去猜选择器。 */
function regionCatalog() {
  return core.REGIONS.map((region) => ({
    id: region.id,
    label: region.label,
    depth: region.depth,
    note: region.note,
    acceptsImage: region.fillOnly !== true,
  }));
}

function regionDef(id) {
  return core.REGIONS.find((region) => region.id === id) || null;
}

/** token 目录：key / 中文名 / 类型 / 分组，够 Agent 挑出该改哪几个。 */
function tokenCatalog() {
  const rows = [];
  for (const group of core.TOKEN_GROUPS) {
    for (const token of group.tokens) {
      rows.push({ key: token.key, name: token.name, type: token.type, group: group.label });
    }
  }
  return rows;
}

/**
 * 接受 `bg-primary` 与 `--ds-bg-primary` 两种写法。
 *
 * 认不出的 key 直接抛错而不是悄悄丢掉：Agent 会照着返回的报错自己改对。
 */
function normalizeTokenKey(raw) {
  const key = String(raw == null ? "" : raw).trim().replace(/^--ds-/, "");
  if (!core.TOKEN_KEYS.includes(key)) {
    throw new Error(`没有这个 token：--ds-${key || "(空)"}`);
  }
  return key;
}

/**
 * 从 label 派生一个合法的主题 id。
 *
 * label 是纯中文时派生不出 slug，退回 `custom-N` —— 和面板里新建主题的命名一致，用户
 * 在两边看到的是同一套 id。模型想指定 id 可以直接传。
 */
function deriveThemeId(label, taken) {
  const slug = String(label || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  if (/^[a-z]/.test(slug)) {
    if (!taken.has(slug)) return slug;
    let copy = 2;
    while (taken.has(`${slug}-${copy}`)) copy += 1;
    return `${slug}-${copy}`;
  }
  let index = 1;
  while (taken.has(`custom-${index}`)) index += 1;
  return `custom-${index}`;
}

function themeSummary(theme, applied) {
  const regions = theme.regions || {};
  return {
    id: theme.id,
    label: theme.label,
    base: theme.base,
    builtin: theme.builtin === true,
    applied: applied === theme.id,
    tokenCount: core.overriddenKeys(theme).length,
    regions: Object.keys(regions).filter((id) => !core.surfaceIsEmpty(regions[id])),
    sidebar: theme.sidebarImage && theme.sidebarImage.on === true ? theme.sidebarImage.kind : "none",
  };
}

/**
 * 「把这一块上面的东西透出来」。
 *
 * 宿主每一层都有自己的不透明底色（.app-shell / .sidebar / .composer-shell …），底图放
 * 上去看不见是常态 —— 这一步按 DOM 层级把上层区域的底色设成透明；整窗还要连三个来源
 * token 一起放开。与面板里的「一键透出」是同一套规则。
 */
function revealUpperInto(theme, regionId) {
  const definition = regionDef(regionId);
  if (!definition) throw new Error(`没有这个区域：${regionId}`);
  const upper = core.REGIONS.filter((region) => region.depth > definition.depth);
  const regions = { ...(theme.regions || {}) };
  for (const region of upper) {
    regions[region.id] = { ...(regions[region.id] || {}), fill: "transparent" };
  }
  theme.regions = regions;
  if (definition.id === "shell") {
    const tokens = { ...(theme.tokens || {}) };
    tokens["bg-primary"] = "transparent";
    tokens["bg-sidebar"] = "transparent";
    tokens["bg-composer"] = "transparent";
    theme.tokens = tokens;
  }
  return upper.map((region) => region.id);
}

/**
 * 用户给的 PNG 路径 → 图片库里的条目。
 *
 * 只接受**绝对路径**（用户说的「这张图」几乎总是绝对路径），并且按魔数确认是 PNG、
 * 不超过宿主给单个主题的 4MB 预算。写盘复用面板上传那条通道（putImage），所以两边的
 * 校验、命名、登记完全一致。
 */
async function importImageFromPath(filePath, themeId) {
  const raw = String(filePath || "").trim();
  if (!raw) throw new Error("imagePath 是空的");
  if (!path.isAbsolute(raw)) {
    throw new Error(`imagePath 必须是绝对路径（收到的是相对路径：${raw}）`);
  }
  let stat;
  try {
    stat = fs.statSync(raw);
  } catch (error) {
    throw new Error(`读不到这个文件：${raw}（${error.code || error.message}）`);
  }
  if (!stat.isFile()) throw new Error(`这不是一个文件：${raw}`);
  if (stat.size > MAX_ASSET_BYTES) {
    throw new Error(
      `图片 ${(stat.size / 1024 / 1024).toFixed(1)}MB，超过宿主给单个主题的 ` +
        `${Math.round(MAX_ASSET_BYTES / 1024 / 1024)}MB 上限`,
    );
  }
  const bytes = fs.readFileSync(raw);
  const isPng =
    bytes.length > 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;
  if (!isPng) {
    throw new Error(`只接受 PNG：${path.basename(raw)} 不是 PNG（其它格式请先转成 .png）`);
  }
  const saved = await putImage({ bytes, name: path.basename(raw), themeId: themeId || "" });
  return { id: saved.id, name: saved.name, bytes: saved.bytes };
}

/** 把一份「区域补丁」合进主题。返回做了什么，供工具回报给模型。 */
async function applyRegionPatch(theme, entry) {
  const id = String((entry && entry.region) || "").trim();
  const definition = regionDef(id);
  if (!definition) {
    const known = core.REGIONS.map((region) => region.id).join(" / ");
    throw new Error(`没有这个区域：${id || "(空)"}（可用：${known}）`);
  }
  const regions = { ...(theme.regions || {}) };
  const region = { ...(regions[id] || {}) };
  const changes = [];

  if (entry.clearFill === true) {
    delete region.fill;
    changes.push("底色已恢复默认");
  } else if (entry.fill !== undefined && entry.fill !== null) {
    if (entry.fill === "") delete region.fill;
    else region.fill = String(entry.fill);
    changes.push(`底色=${region.fill || "默认"}`);
  }

  if (entry.clearGradient === true) {
    delete region.gradient;
    changes.push("渐变已移除");
  } else if (entry.gradient) {
    region.gradient = {
      on: true,
      angle: Number(entry.gradient.angle),
      from: entry.gradient.from,
      to: entry.gradient.to,
    };
    changes.push(`渐变 ${entry.gradient.from} → ${entry.gradient.to}`);
  }

  if (entry.clearImage === true) {
    region.image = core.emptyImage();
    changes.push("图片已移除");
  } else if (entry.imagePath || entry.imageId) {
    if (definition.fillOnly === true) {
      throw new Error(
        `${definition.label}不接受背景图片：内嵌的插件视图是原生视图，永远画在渲染进程之上，图片盖不住它。只给它 fill 底色。`,
      );
    }
    if (definition.id === "sidebar") {
      // 两条路都能画左栏，但只有 sidebar 字段是宿主真正消费的位置 —— 只留一条，
      // 免得 Agent（和人）在两处之间反复试。
      throw new Error(
        "左栏背景图请用顶层 sidebar 字段：{ sidebar: { kind: \"image\", imagePath } }。" +
          "regions 里的 sidebar 只用于底色 / 模糊 / 圆角（它对应左栏列表那一块，不是整列）。",
      );
    }
    const image = entry.imagePath
      ? await importImageFromPath(entry.imagePath, theme.id)
      : { id: String(entry.imageId).trim(), name: entry.imageId };
    region.image = {
      on: true,
      image: image.id,
      size: entry.imageSize || "cover",
      repeat: entry.imageRepeat || "no-repeat",
      position: entry.imagePosition || "center",
    };
    changes.push(`图片=${image.name || image.id}`);
  }

  if (entry.blur !== undefined && entry.blur !== null) {
    const blur = Number(entry.blur);
    if (!isFinite(blur) || blur <= 0) delete region.blur;
    else region.blur = Math.min(core.MAX_BLUR, Math.round(blur));
    changes.push(`模糊=${region.blur || 0}`);
  }

  if (entry.radius !== undefined && entry.radius !== null) {
    const radius = String(entry.radius).trim();
    if (!radius) delete region.radius;
    else region.radius = radius;
    changes.push(`圆角=${region.radius || "默认"}`);
  }

  if (core.surfaceIsEmpty(region)) delete regions[id];
  else regions[id] = region;
  theme.regions = regions;

  let revealed = [];
  if (entry.reveal === true) {
    revealed = revealUpperInto(theme, id);
    changes.push(`已把上层透出（${revealed.join("、")}）`);
  }
  return { id, label: definition.label, changes, revealed };
}

/**
 * 目标解析：`id` 可以是字面量 id，也可以是 `applied`（当前应用中的）/ `active`
 * （面板里正在编辑的）两个别名 —— 别名只在库里没有同名 id 时才生效。
 */
function resolveTargetId(rawId, themes, state) {
  const literal = themes.find((theme) => theme.id === rawId);
  if (literal) return literal.id;
  if (rawId === "applied" || rawId === "active") {
    const key = rawId === "applied" ? "applied" : "active";
    const current = String(state[key] || "").trim();
    const theme = current ? themes.find((item) => item.id === current) : null;
    if (theme) return theme.id;
    throw new Error(
      rawId === "applied"
        ? "现在没有应用中的插件主题（用的是宿主自带配色）。先调 theme_studio_list 拿 id。"
        : "面板里还没有正在编辑的主题。先调 theme_studio_list 拿 id。",
    );
  }
  const known = themes.map((theme) => theme.id).join(" / ");
  throw new Error(`主题不存在：${rawId}。现有：${known}（要新建就别传 id）`);
}

// Compatibility writes use the same draft as the panel, never upsert a live theme.
function withRemovals(before, after) {
  if (!after || typeof after !== 'object' || Array.isArray(after)) return after;
  return Object.fromEntries([...new Set([...Object.keys(before || {}), ...Object.keys(after)])]
    .map(key => [key, Object.hasOwn(after, key) ? withRemovals(before?.[key], after[key]) : null]));
}
async function writeThemeFromSpec(args, ctx) {
  const input = args && typeof args === "object" ? args : {};
  const state = await readState();
  const themes = studio.db.list().map(({ id }) => studio.db.read(id).draft);
  const taken = new Set(themes.map((theme) => theme.id));

  const requestedId = String(input.id || "").trim();
  const report = {
    tokensSet: [],
    tokensCleared: [],
    regions: [],
    revealed: [],
    images: [],
    sidebar: "",
  };
  let theme;
  let created = false;
  let original;
  let copiedFrom = "";

  if (requestedId) {
    const targetId = resolveTargetId(requestedId, themes, state);
    original = studio.db.read(targetId);
    if (!original.draft.builtin && original.revision !== input.baseRevision)
      return { ok: false, code: 'CONFLICT', revision: original.revision, error: '请先读取最新版本并传 baseRevision' };
    const source = themes.find((item) => item.id === targetId);
    if (source.builtin === true) {
      // 内置预设是用户挑颜色时的参照物：改它等于把参照物也改了。这里先复制一份，
      // 把改动落在副本上，并在返回值里说清来源（用户想的就是「改这套预设」）。
      created = true;
      copiedFrom = source.id;
      // label 用「Contrast 副本」，于是 id 派生成 contrast-2 —— 一眼看得出它从哪来。
      const label = String(input.label || "").trim().slice(0, 64) || `${source.label} 副本`;
      theme = {
        ...JSON.parse(JSON.stringify(source)),
        id: deriveThemeId(label, taken),
        label,
        builtin: false,
      };
    } else {
      theme = JSON.parse(JSON.stringify(source));
    }
  } else {
    created = true;
    const label = String(input.label || "").trim().slice(0, 64) || "Agent 主题";
    theme = {
      id: deriveThemeId(input.label || "", taken),
      label,
      base: input.base === "light" ? "light" : "dark",
      tokens: {},
      sidebarImage: { on: false, kind: "none" },
      regions: {},
    };
  }

  if (input.label && !created) {
    theme.label = String(input.label).trim().slice(0, 64) || theme.label;
  }
  if (input.base === "light" || input.base === "dark") theme.base = input.base;

  // token：值给 null / 空串 = 恢复宿主默认（删掉覆盖）。
  const tokens = { ...(theme.tokens || {}) };
  for (const [rawKey, value] of Object.entries(input.tokens || {})) {
    const key = normalizeTokenKey(rawKey);
    if (value === null || value === undefined || value === "") {
      delete tokens[key];
      report.tokensCleared.push(`--ds-${key}`);
      continue;
    }
    const text = String(value);
    if (!core.isTokenValueAllowed(key, text)) {
      throw new Error(`--ds-${key} 不接受这个值：${text.slice(0, 60)}`);
    }
    tokens[key] = core.normalizeColor(text);
    report.tokensSet.push(`--ds-${key}=${tokens[key]}`);
  }
  theme.tokens = tokens;

  // 左栏底图走专用 token（--ds-bg-sidebar-image）：这是宿主真正消费的位置，也是唯一
  // 开箱可见的底图位。
  if (input.sidebar) {
    const sidebar = input.sidebar;
    if (sidebar.kind === "none") {
      theme.sidebarImage = { on: false, kind: "none" };
      report.sidebar = "已设为纯色";
    } else if (sidebar.kind === "gradient") {
      theme.sidebarImage = {
        on: true,
        kind: "gradient",
        angle: Number(sidebar.angle),
        from: sidebar.from,
        to: sidebar.to,
      };
      report.sidebar = `渐变 ${sidebar.from} → ${sidebar.to}`;
    } else if (sidebar.kind === "image") {
      if (!sidebar.imagePath && !sidebar.imageId) {
        throw new Error(
          'sidebar.kind="image" 需要 imagePath（用户给的 PNG 绝对路径）或 imageId（图片库 id）',
        );
      }
      const image = sidebar.imagePath
        ? await importImageFromPath(sidebar.imagePath, theme.id)
        : { id: String(sidebar.imageId).trim(), name: sidebar.imageId };
      theme.sidebarImage = { on: true, kind: "image", image: image.id };
      if (image.name) report.images.push(image.name);
      report.sidebar = `图片=${image.name || image.id}`;
    } else {
      throw new Error('sidebar.kind 只能是 "none" / "gradient" / "image"');
    }
  }

  for (const entry of input.regions || []) {
    report.regions.push(await applyRegionPatch(theme, entry));
  }
  for (const region of report.regions) for (const id of region.revealed) report.revealed.push(id);

  // 对比度不足仍然允许保存；实际应用需用户确认试用。
  const auditFailures = core.auditDesign(theme, theme.base);
  if (auditFailures.length > 0) report.audit = auditFailures;

  const images = (await readState()).images || {};
  ctx?.signal?.throwIfAborted();
  const cssBytes = Buffer.byteLength(studio.build(theme, images).css);
  if (created && studio.exists(theme.id)) throw Error('主题 ID 已被占用，请重试');
  if (!created && studio.db.read(theme.id).revision !== original.revision) throw Error('项目版本冲突，请重新读取');
  const project = await studio.request(created ? { action: 'create', theme } : {
    action: 'patch', id: theme.id, baseRevision: original.revision, changes: withRemovals(original.draft, theme),
  }, 'AI', ctx);
  studio.db.save(theme.id);
  const applied = input.apply === true && (await studio.request({ action: 'trial', id: theme.id, baseRevision: project.revision }, 'AI', ctx)).confirmed;

  return {
    ok: true,
    created,
    copiedFrom: copiedFrom || undefined,
    id: theme.id,
    label: theme.label,
    base: theme.base,
    cssBytes, revision: project.revision,
    applied,
    report,
    hint: applied
      ? ""
      : '已保存，未切换。仅在用户要求时调用 theme_studio_manage 的 trial，等待宿主确认。',
  };
}

/* ---------------------------------------------------------------- 工具实现 */

async function toolList(args) {
  const input = args && typeof args === "object" ? args : {};
  const state = await readState();
  const projects = studio.list();
  const themes = projects.map(({ id }) => studio.db.read(id).draft);
  const applied = typeof state.applied === "string" ? state.applied : "";
  const images = imageList(state);
  const result = {
    ok: true,
    count: themes.length,
    applied,
    themes: themes.map((theme, i) => ({ ...themeSummary(theme, applied), revision: projects[i].revision })),
    images: images.map((image) => ({
      id: image.id,
      name: image.name,
      bytes: image.bytes,
      usedBy: themes
        .filter((theme) => referencedImages(theme).has(image.id))
        .map((theme) => theme.id),
    })),
    regions: regionCatalog(),
    tokens: tokenCatalog(),
    notes: [
      "整窗（shell）是最底层：放底图后通常要 reveal: true 把上层透出来，否则看不见。",
      "左栏底图用顶层 sidebar 字段（宿主消费 --ds-bg-sidebar-image）；左栏整体配色改 token bg-sidebar；regions 里的 sidebar 只用于底色/模糊/圆角。",
      "右栏（dock）只接受底色：内嵌的插件视图是原生视图，图片盖不住它。",
      "颜色支持 #rrggbb / #rrggbbaa / transparent；transparent = 让下层透出来。",
      "改内置预设会先复制一份再改（预设保持原样），返回值里的 copiedFrom 说明来源。",
    ],
  };
  const want = String(input.defaults || "none");
  if (want === "dark" || want === "both") result.defaultsDark = core.defaults("dark");
  if (want === "light" || want === "both") result.defaultsLight = core.defaults("light");
  return result;
}

async function toolImportImage(args) {
  const input = args && typeof args === "object" ? args : {};
  const saved = await importImageFromPath(input.path, String(input.themeId || ""));
  return {
    ok: true,
    id: saved.id,
    name: saved.name,
    bytes: saved.bytes,
    hint: `在 ${AGENT_TOOL.write} 里用 imageId: "${saved.id}" 复用这张图`,
  };
}

async function toolDelete() {
  // Risk level and model-supplied booleans are not a user confirmation channel.
  return { ok: false, code: 'CONFIRMATION_REQUIRED', error: '宿主没有可信的删除确认接口，请用户在面板自行确认删除。未删除主题或图片。' };
}

/**
 * 注册工具。
 *
 * 老宿主没有 pi.agent（或没有 registerTool）时只记一条日志 —— 面板照常可用，工具缺位
 * 不该让插件加载失败。
 */
async function registerAgentTools() {
  if (!pi.agent || typeof pi.agent.registerTool !== "function") {
    console.warn("[theme-studio] 这个宿主没有 pi.agent.registerTool，Agent 工具未注册");
    return;
  }
  const descriptors = [
    ...studio.toolDescriptors(studioManifest),
    {
      name: AGENT_TOOL.list,
      description:
        "主题工坊：列出所有主题（数量、id、名字、基底、是否在用）、图片库、可设置的区域 id，以及全部可改的 token。要动主题之前先调它，别猜 id 和区域名。",
      risk: "low",
      schema: {
        type: "object",
        properties: {
          defaults: {
            type: "string",
            enum: ["none", "dark", "light", "both"],
            description: "是否连带返回宿主的默认取值（挑颜色/尺寸时有用）：none（默认）/ dark / light / both",
          },
        },
      },
      execute: guarded(toolList),
    },
    {
      name: AGENT_TOOL.importImage,
      description:
        "主题工坊：把用户给的 PNG **绝对路径**导入图片库，得到一个 imageId。只接受 PNG（按魔数校验）且不超过 4MB。" +
        "只在要把同一张图用在多处时才需要单独调它 —— 只用在某一处时，直接在 theme_studio_write 里给 imagePath 更省一步。",
      risk: "medium",
      schema: {
        type: "object",
        properties: {
          path: { type: "string", description: "PNG 的绝对路径，例如 C:\\\\pics\\\\bg.png" },
          themeId: { type: "string", description: "可选的归属主题 id，仅用于展示" },
        },
        required: ["path"],
      },
      execute: guarded(toolImportImage),
    },
    {
      name: AGENT_TOOL.write,
      description:
        "主题工坊：新建或修改一个主题。**只改传进来的字段，其余原样保留**；不传 id 就是新建（返回值里的 id 之后用来引用）。" +
        "一次调用可以同时设 token、给区域设底色/渐变/图片/模糊/圆角，并用 reveal 把上层透出来让底图可见。\n" +
        "用户的说法对应关系：整窗/全局背景图 → regions[{region:\"shell\", imagePath, reveal:true}]；" +
        "左栏背景图 → sidebar:{kind:\"image\", imagePath}；左栏整体配色（「左栏压暗」）→ tokens:{bg-sidebar}；" +
        "某一块的背景 → regions[{region:\"main\"|\"dock\"|\"titlebar\"|\"thread\"|\"composer\", …}]；" +
        "「要透明/透出来」→ 区域 fill:\"transparent\"，整窗 tokens:{bg-primary:\"transparent\", bg-sidebar:\"transparent\", bg-composer:\"transparent\"}；" +
        "「图放了看不见」→ 该区域 reveal:true。\n" +
        "改内置预设（builtin:true）会先自动复制一份再改，预设保持原样（返回值 copiedFrom 说明来源）。" +
        "修改已有项目必须传 baseRevision。仅在用户要求时传 apply:true 发起保护试用，需用户在宿主确认。",
      risk: "high",
      schema: {
        type: "object",
        properties: {
          id: {
            type: "string",
            description:
              "要修改的主题 id；也接受 applied（当前应用中的）/ active（面板里正在编辑的）。不传则新建。",
          },
          label: { type: "string", description: "主题名；新建时用（纯中文名会得到 custom-N 这样的 id）" },
          base: { type: "string", enum: ["dark", "light"], description: "基底配色，新建时默认 dark" },
          baseRevision: { type: 'integer', minimum: 1 },
          apply: { type: "boolean", description: "发起保护试用，不可代替用户确认" },
          tokens: {
            type: "object",
            additionalProperties: { type: "string" },
            description:
              "要覆盖的 --ds-* token。key 可带或不带 --ds- 前缀（bg-primary / --ds-accent）；值给 null 或空串 = 恢复宿主默认。" +
              '例：{"accent":"#7fb0ff","bg-primary":"transparent"}',
          },
          sidebar: {
            type: "object",
            description: "左栏底图（走 --ds-bg-sidebar-image，唯一开箱可见的底图位）",
            properties: {
              kind: { type: "string", enum: ["none", "gradient", "image"] },
              angle: { type: "integer", minimum: 0, maximum: 360 },
              from: { type: "string", description: "渐变起始色，如 #22305a" },
              to: { type: "string", description: "渐变结束色" },
              imagePath: { type: "string", description: "PNG 绝对路径（kind=image 时）" },
              imageId: { type: "string", description: "图片库里的 id（kind=image 时）" },
            },
            required: ["kind"],
          },
          regions: {
            type: "array",
            description: "按区域改背景。一块区域一条，只写要改的字段。",
            items: {
              type: "object",
              properties: {
                region: {
                  type: "string",
                  enum: ["shell", "sidebar", "main", "dock", "titlebar", "thread", "composer"],
                  description:
                    "shell=整窗（最底层）/ sidebar=左栏 / main=中栏 / dock=右栏 / titlebar=标题栏 / thread=会话区 / composer=输入栏",
                },
                fill: {
                  type: "string",
                  description: "底色：#rrggbb / #rrggbbaa / transparent（透出下层）；空串 = 不设",
                },
                clearFill: { type: "boolean", description: "恢复这块区域的底色为默认" },
                gradient: {
                  type: "object",
                  properties: {
                    angle: { type: "integer", minimum: 0, maximum: 360 },
                    from: { type: "string" },
                    to: { type: "string" },
                  },
                  required: ["from", "to"],
                },
                clearGradient: { type: "boolean" },
                imagePath: {
                  type: "string",
                  description: "PNG 绝对路径：导入后即作为这块区域的背景图（左栏请改用顶层 sidebar）",
                },
                imageId: { type: "string", description: "已在图片库里的 id" },
                imageSize: { type: "string", enum: ["cover", "contain", "auto"] },
                imagePosition: { type: "string", enum: ["center", "top", "bottom", "left", "right"] },
                imageRepeat: { type: "string", enum: ["no-repeat", "repeat", "repeat-x", "repeat-y"] },
                clearImage: { type: "boolean", description: "移除这块区域的背景图" },
                blur: {
                  type: "integer",
                  minimum: 0,
                  maximum: 40,
                  description: "背景模糊（backdrop-filter），0 = 关闭",
                },
                radius: { type: "string", description: "圆角，形如 14px" },
                reveal: {
                  type: "boolean",
                  description:
                    "把盖在这块区域上面的区域底色设为透明 —— 放了底图却看不见时用；整窗还会连带放开 bg-primary / bg-sidebar / bg-composer",
                },
              },
              required: ["region"],
            },
          },
        },
      },
      execute: guarded(writeThemeFromSpec),
    },
    {
      name: AGENT_TOOL.remove,
      description:
        "兼容入口：无可信删除确认通道，拒绝删除和清理，请用户在面板操作。",
      risk: "high",
      schema: {
        type: "object",
        properties: {
          id: { type: "string", description: "要删除的主题 id" },
          pruneImages: { type: "boolean", description: "同时清理不再被引用的图片文件" },
        },
        required: ["id"],
      },
      execute: guarded(toolDelete),
    },
  ];

  for (const descriptor of descriptors) {
    await pi.agent.registerTool(descriptor);
  }
  console.log(`[theme-studio] 已注册 ${descriptors.length} 个 Agent 工具`);
}

async function unregisterAgentTools() {
  if (!pi.agent || typeof pi.agent.unregisterTool !== "function") return;
  for (const { name } of studioManifest.contributes.agentTools) {
    try {
      await pi.agent.unregisterTool(name);
    } catch {
      /* 已经不在注册表里也无所谓 */
    }
  }
}

/* ------------------------------------------------- 内置预设的并库与随包资源 */

/** 与键顺序无关的 JSON 文本：判断两份设计是不是同一份时用。 */
function stableStringify(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value === undefined ? null : value);
  }
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
    .join(",")}}`;
}

/** 两份设计是否一致 —— 只比设计，不比 id / label / builtin 这些元数据。 */
function sameDesign(a, b) {
  if (!a || !b) return false;
  if ((a.base || "dark") !== (b.base || "dark")) return false;
  return (
    stableStringify(a.tokens || null) === stableStringify(b.tokens || null) &&
    stableStringify(a.regions || null) === stableStringify(b.regions || null) &&
    stableStringify(a.sidebarImage || null) === stableStringify(b.sidebarImage || null)
  );
}

/**
 * 把新版本里新增的内置预设并进用户已有的主题库。
 *
 * 预设只在「库为空」时整份种下去（首次运行），之后库完全属于用户 —— 所以后来新增
 * 的预设必须主动并进来。三条规则：
 *
 *   1. 库里没有这个 id             → 加进去，并记进 state.presetIds。
 *   2. 库里已有同 id、设计完全一样 → 认领成预设（builtin:true）：不重复添加、不动设计。
 *      用户完全可能先自己做出这套配色（Agent 工具按 label 生成 slug 当 id，很容易撞），
 *      我们后来才把它收进预设 —— 内容一模一样，那就是同一套。
 *   3. 记过账、但库里没有         → 用户删过它，不复活。
 */
function mergePresetThemes(state, themes) {
  const seeded = new Set(Array.isArray(state.presetIds) ? state.presetIds : []);
  const list = themes.slice();
  const byId = new Map(list.map((theme) => [theme && theme.id, theme]));
  let added = 0;
  let adopted = 0;
  let updated = 0;

  for (const presetTheme of presets.PRESETS) {
    const id = presetTheme.id;
    const existing = byId.get(id);
    if (existing) {
      if (existing.builtin !== true && sameDesign(existing, presetTheme)) {
        list[list.indexOf(existing)] = { ...existing, builtin: true };
        adopted += 1;
      } else if (existing.builtin === true && !sameDesign(existing, presetTheme)) {
        // 内置预设只读，本地不可能有用户改动；设计对不上只可能是插件升级
        // 带来的预设修订（比如修好的对比度）—— 刷新本地副本，让新配色真正
        // 落到用户库里，而不是永远停在装插件那天的值。
        list[list.indexOf(existing)] = {
          ...JSON.parse(JSON.stringify(presetTheme)),
          id: existing.id,
          builtin: true,
        };
        updated += 1;
      }
      seeded.add(id);
      continue;
    }
    if (seeded.has(id)) continue;
    const copy = JSON.parse(JSON.stringify(presetTheme));
    list.push(copy);
    byId.set(id, copy);
    seeded.add(id);
    added += 1;
  }

  return {
    themes: list,
    presetIds: Array.from(seeded),
    added,
    adopted,
    changed: added > 0 || adopted > 0 || updated > 0 || !Array.isArray(state.presetIds),
  };
}

/**
 * 把预设引用的随包贴图落进数据目录并登记。
 *
 * 主题 CSS 是绝对路径（ADR 0255），指向数据目录里的文件；预设的图不在那里，所以要
 * 复制过去 —— 否则宿主拿到的是指向空文件的 url()，整个主题会被跳过。
 *
 * 只补「预设还引用它、但登记或文件缺了」的那些：用户删掉一张图时引用会被一起清掉
 * （removeImage → withImageDetached），所以这里不会把它硬塞回来。
 */
async function seedPresetImages(state, themes) {
  const images = { ...(state.images || {}) };
  const presetIds = new Set(presets.PRESETS.map((item) => item.id));
  const wanted = new Map();
  for (const theme of themes) {
    if (!theme || theme.builtin !== true || !presetIds.has(theme.id)) continue;
    for (const id of referencedImages(theme)) if (!wanted.has(id)) wanted.set(id, theme.id);
  }

  let added = 0;
  let missing = 0;
  for (const [id, owner] of wanted) {
    if (imageUsable(id, images)) continue;
    const source = path.join(__dirname, PRESET_IMAGE_DIR, `${id}.png`);
    if (!fs.existsSync(source)) {
      missing += 1;
      continue;
    }
    try {
      await ensureImagesDir();
      const target = imageTarget(id);
      fs.copyFileSync(source, target);
      images[id] = {
        path: target,
        bytes: fs.statSync(target).size,
        name: `${id}.png`,
        addedAt: Date.now(),
        owner,
      };
      added += 1;
    } catch (error) {
      missing += 1;
      console.warn(`[theme-studio] 预设贴图 ${id} 落盘失败：${error.message}`);
    }
  }
  if (missing) {
    console.warn(`[theme-studio] ${missing} 张预设贴图在包里找不到（${PRESET_IMAGE_DIR}/）`);
  }
  return { images, added, changed: added > 0 };
}

/* ------------------------------------------------------------ 生命周期 */

async function onLoad() {
  // 主题模型是 ESM，先装上：后面每一个 handler 都依赖它。
  await loadThemeModel();
  const { createStudio } = await import('./lib/v2/studio.mjs');
  studio = createStudio({ pi, dataDir: await pi.plugin.getDataPath(), readState, persist, pickDirectory, imagePath, deriveThemeId });
  // Agent 工具注册失败（例如宿主还没授权 agent.tool.register）不该让整个插件加载失败：
  // 面板与主题注册照常，只是少一组工具。
  try {
    await registerAgentTools();
  } catch (error) {
    console.warn(`[theme-studio] Agent 工具注册失败：${error.message}`);
  }
  await pi.commands.register({
    id: COMMAND_ID,
    title: "主题工坊：打开",
    keywords: ["theme", "studio", "主题", "工坊", "配色", "外观", "渐变", "背景"],
    category: "Appearance",
    run: async () => {
      if (pi.ui.revealView) return pi.ui.revealView({ viewId: 'studio' });
      await pi.ui.openPanel({ title: "主题工坊" });
    },
  });

   // 先确认宿主的运行时主题 API 在不在：不在就没必要逐个主题去撞同一面墙，
   // 直接给一条能照着做的日志。
   // 图片目录要先建好：登记表里存的是绝对路径，缺失时读取会失败。
   // 老宿主的 pi.plugin 里没有 getDataPath，此时图片功能不可用（主题本身照常注册）。
   try {
     await ensureImagesDir();
   } catch (error) {
     console.warn(`[theme-studio] 图片功能不可用：${error.message}`);
   }

   const api = await detectRuntimeApi();
   if (!api.available) {
    console.warn(
      `[theme-studio] 运行时主题 API 不可用，本次不注册主题（${api.reason}）。` +
        "需要 PI-Desktop ≥ 0.14.8；若应用是从旧代码启动的，请从更新后的代码重启。",
    );
    return;
  }

   // 重建运行时注册表。宿主的内存注册表随插件卸载清空，所以每次加载都要重新注册，
   // 这也让「主题存在 = 插件启用」成为自然语义。
   let state = await readState();
   const migration = migrateImages(state);
   if (migration.changed) {
     state = { ...state, images: migration.images, themes: migration.themes };
     await persist(state);
     console.log(`[theme-studio] 已清理 ${migration.dropped} 条没有绝对路径的旧图片记录`);
   }
    // 内置预设：首次运行整份种下去，之后库完全属于用户；新版本里新增的预设在这里
    // 并进来（mergePresetThemes），预设自带的贴图在这里落进数据目录（seedPresetImages）。
    const fresh = !(Array.isArray(state.themes) && state.themes.length);
    const merged = fresh
      ? {
          themes: presets.clone(),
          presetIds: presets.PRESETS.map((item) => item.id),
          added: 0,
          adopted: 0,
          changed: false,
        }
      : mergePresetThemes(state, state.themes);
    const seededImages = await seedPresetImages(state, merged.themes);
    if (fresh || merged.changed || seededImages.changed) {
      state = {
        ...state,
        themes: merged.themes,
        images: seededImages.images,
        presetIds: merged.presetIds,
      };
      await persist(state);
      if (merged.added) console.log(`[theme-studio] 并进 ${merged.added} 套新增的内置预设`);
      if (merged.adopted) console.log(`[theme-studio] 认领 ${merged.adopted} 套同设计的用户主题为预设`);
      if (merged.updated) console.log(`[theme-studio] 刷新 ${merged.updated} 套内置预设到当前版本的设计`);
      if (seededImages.added) console.log(`[theme-studio] 预设贴图已落盘 ${seededImages.added} 张`);
    }
    const themes = merged.themes;
    await studio.load({ ...state, themes, images: seededImages.images });
    const images = seededImages.images;

   // 全部走运行时注册：宿主会解析 CSS 里的绝对路径（ADR 0255），所以这里不写任何
   // 插件包内文件 —— 也就不会触发开发监听器重载。
   let viaRuntime = 0;
   let failed = 0;
   for (const theme of themes) {
     if (!studio.visible(theme)) continue;
     try {
       await registerTheme(normalizeTheme(theme), images);
       viaRuntime += 1;
     } catch (error) {
       failed += 1;
       console.warn(`[theme-studio] 跳过无法注册的主题 ${theme && theme.id}: ${error.message}`);
     }
   }
   console.log(
     `[theme-studio] 运行时注册 ${viaRuntime} 个主题` +
       (failed ? `，跳过 ${failed} 个` : ""),
   );
 }

async function onUnload() {
  studio?.dispose();
  // 运行时主题由宿主在插件卸载时一并清理；这里只需摘掉命令。
  await unregisterAgentTools();
  await pi.commands.unregister(COMMAND_ID);
}

async function onPanelInvoke(channel, payload) {
  if (!core) throw new Error("theme model not loaded yet");
  const handler = PANEL_HANDLERS[channel];
  if (!handler) throw new Error(`unsupported panel channel: ${channel}`);
  return handler(payload || {});
}

module.exports = { onLoad, onUnload, onPanelInvoke };
