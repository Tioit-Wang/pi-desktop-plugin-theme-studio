import test from "node:test";
import assert from "node:assert/strict";

import {
  colorEquals,
  compositeOver,
  contrastReport,
  extractColors,
  formatColor,
  parseColor,
  resolveColor,
  resolveCssVariables,
} from "../src/features/v2/inspector/color.ts";

import {
  buildReducedMotionBlock,
  findKeyframes,
  formatCubicBezier,
  moveBackgroundLayer,
  parseAnimationShorthand,
  parseBackgroundLayers,
  parseBoxShorthand,
  parseCubicBezier,
  parseShadowList,
  parseTransitionShorthand,
  sampleBezier,
  serializeAnimationShorthand,
  serializeBackgroundLayers,
  serializeBoxShorthand,
  serializeShadowLayers,
  serializeTransitionShorthand,
  setBoxSide,
  shadowWithNumber,
  toggleBackgroundLayerVisibility,
  updateGradientLayer,
  upsertManagedBlock,
} from "../src/features/v2/inspector/css-values.ts";

import {
  aggregateProperties,
  analyzeProperty,
  buildVariablesCss,
  collectColorCandidates,
  collectVarNames,
  computedDiffers,
  countVariableRefs,
  detectVariableCycles,
  groupVariables,
  INSPECTOR_GROUPS,
  isColorPropertyName,
  isIconTarget,
  iconStyleMode,
  looseValueEqual,
  resolveVariableValue,
  suggestVariableKey,
  VARIABLE_TYPE_LABEL,
  variableGroup,
  variableType,
} from "../src/features/v2/inspector/analysis.ts";

const close = (a, b, tolerance = 1.5) =>
  Math.abs(a - b) <= tolerance;

test("color: parses HEX / RGB / HSL / OKLCH and preserves native expressions", () => {
  assert.deepEqual(parseColor("#0f9d76"), { r: 15, g: 157, b: 118, a: 1 });
  const alpha = parseColor("#0f9d7680");
  assert.ok(alpha && Math.abs(alpha.a - 0x80 / 255) < 1e-6);
  assert.deepEqual(parseColor("rgb(15, 157, 118)"), { r: 15, g: 157, b: 118, a: 1 });
  assert.deepEqual(parseColor("rgb(15 157 118 / 50%)"), { r: 15, g: 157, b: 118, a: 0.5 });
  assert.deepEqual(parseColor("rgba(15, 157, 118, 0.25)"), { r: 15, g: 157, b: 118, a: 0.25 });
  assert.deepEqual(parseColor("#fff"), { r: 255, g: 255, b: 255, a: 1 });
  assert.equal(parseColor("transparent")?.a, 0);
  assert.deepEqual(parseColor("white"), { r: 255, g: 255, b: 255, a: 1 });
  const hsl = parseColor("hsl(163, 83%, 34%)");
  assert.ok(hsl && close(hsl.r, 15, 3) && close(hsl.g, 157, 3) && close(hsl.b, 118, 3));
  const oklch = parseColor("oklch(0.627 0.258 29.2)");
  assert.ok(oklch && close(oklch.r, 255, 3) && close(oklch.g, 0, 3) && close(oklch.b, 0, 3));
  assert.equal(parseColor("var(--accent)"), null);
  assert.equal(parseColor("color-mix(in oklab, red 20%, transparent)"), null);
  assert.equal(parseColor("not-a-color"), null);
});

test("color: formats round-trip and keep alpha", () => {
  const base = { r: 15, g: 157, b: 118, a: 1 };
  assert.equal(formatColor(base, "hex"), "#0f9d76");
  assert.equal(formatColor(base, "rgb"), "rgb(15, 157, 118)");
  assert.ok(formatColor(base, "hsl").startsWith("hsl("));
  assert.ok(formatColor(base, "oklch").startsWith("oklch("));
  for (const format of ["hex", "rgb", "hsl", "oklch"]) {
    const back = parseColor(formatColor(base, format));
    assert.ok(back, `${format} round-trips`);
    assert.ok(
      close(back.r, base.r, 4) && close(back.g, base.g, 4) && close(back.b, base.b, 4),
      `${format} channels: ${JSON.stringify(back)}`,
    );
  }
  const half = { r: 15, g: 157, b: 118, a: 0.5 };
  assert.equal(formatColor(half, "hex"), "#0f9d7680");
  assert.equal(formatColor(half, "rgb"), "rgba(15, 157, 118, 0.5)");
  assert.equal(formatColor(half, "oklch").includes("/ 0.5"), true);
  const backHex = parseColor(formatColor(half, "hex"));
  assert.ok(backHex && Math.abs(backHex.a - 0.5) < 0.01);
});

test("color: variable resolution, compositing and contrast", () => {
  const vars = { "--a": "var(--b)", "--b": "#ffffff", "--c": "rgb(0 0 0 / 50%)" };
  assert.equal(resolveCssVariables("var(--a)", vars), "#ffffff");
  assert.equal(resolveCssVariables("var(--missing, #123456)", vars), "#123456");
  assert.equal(resolveCssVariables("var(--missing)", vars), "var(--missing)");
  assert.ok(colorEquals(resolveColor("var(--a)", vars), { r: 255, g: 255, b: 255, a: 1 }, 0.001));
  const blended = compositeOver({ r: 255, g: 255, b: 255, a: 0.5 }, { r: 0, g: 0, b: 0, a: 1 });
  assert.ok(close(blended.r, 127.5, 1));
  const bw = contrastReport({ r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 });
  assert.ok(bw && close(bw.ratio, 21, 0.01));
  assert.equal(bw.normal.aaa, true);
  const gray = contrastReport(parseColor("#777777"), { r: 255, g: 255, b: 255, a: 1 });
  assert.ok(gray && gray.ratio > 4.4 && gray.ratio < 4.6);
  assert.equal(gray.normal.aa, false);
  assert.equal(gray.large.aa, true);
  assert.deepEqual(extractColors("1px solid #fff, 2px rgba(0, 0, 0, 0.5) var(--x)"), ["#fff", "rgba(0, 0, 0, 0.5)"]);
});

test("css-values: box shorthand and shadows", () => {
  assert.deepEqual(parseBoxShorthand("8px"), { top: "8px", right: "8px", bottom: "8px", left: "8px" });
  assert.deepEqual(parseBoxShorthand("8px 10px"), { top: "8px", right: "10px", bottom: "8px", left: "10px" });
  assert.deepEqual(parseBoxShorthand("1px 2px 3px 4px"), { top: "1px", right: "2px", bottom: "3px", left: "4px" });
  assert.equal(parseBoxShorthand("8px / 12px"), null);
  assert.equal(serializeBoxShorthand({ top: "8px", right: "10px", bottom: "8px", left: "10px" }), "8px 10px");
  assert.equal(serializeBoxShorthand({ top: "1px", right: "2px", bottom: "3px", left: "2px" }), "1px 2px 3px");
  assert.equal(setBoxSide("8px 10px", "bottom", "14px"), "8px 10px 14px");
  assert.equal(setBoxSide("", "top", "4px"), "4px");

  const shadows = parseShadowList("0 2px 8px rgba(0, 0, 0, 0.3), inset 0 0 0 1px #fff");
  assert.equal(shadows?.length, 2);
  assert.equal(shadows[0].blur, "8px");
  assert.equal(shadows[1].inset, true);
  assert.equal(serializeShadowLayers(shadows), "0 2px 8px rgba(0, 0, 0, 0.3), inset 0 0 0 1px #fff");
  const changed = shadowWithNumber(shadows[0], "blur", "12px");
  assert.equal(changed.blur, "12px");
  assert.equal(changed.raw, undefined);
  assert.equal(parseShadowList("var(--shadow) inset"), null);
});

test("css-values: multi-layer backgrounds and gradients", () => {
  const input =
    "linear-gradient(180deg, rgba(127, 176, 255, 0.55) 0%, #101214 100%), radial-gradient(circle at center, red 20%, blue), conic-gradient(from 45deg at center, #fff 0%, #000 100%), url(theme-asset://hero)";
  const layers = parseBackgroundLayers(input);
  assert.equal(layers.length, 4);
  assert.equal(layers[0].type, "gradient");
  assert.equal(layers[0].kind, "linear");
  assert.equal(layers[1].type, "gradient");
  assert.equal(layers[1].kind, "radial");
  assert.equal(layers[1].head, "circle at center");
  assert.equal(layers[2].type, "gradient");
  assert.equal(layers[2].kind, "conic");
  assert.equal(layers[3].type, "url");
  assert.equal(serializeBackgroundLayers(layers), input);

  // 原生表达式 / 插值提示 / image-set 保留原文
  const raw = "image-set(url(a.png) 1x, url(a@2x.png) 2x), linear-gradient(90deg, red 0%, 50%, blue 100%)";
  const rawLayers = parseBackgroundLayers(raw);
  assert.equal(rawLayers[0].type, "raw");
  assert.equal(rawLayers[1].type, "raw");
  assert.equal(serializeBackgroundLayers(rawLayers), raw);

  // 排序 / 隐藏 / 恢复
  const reordered = moveBackgroundLayer(layers, 0, 1);
  assert.equal(reordered[0].kind, "radial");
  assert.equal(reordered[1].kind, "linear");
  const hidden = toggleBackgroundLayerVisibility(layers, 0);
  assert.equal(serializeBackgroundLayers(hidden).split(",")[0].trim(), "none");
  assert.ok(hidden.some((layer) => layer.type === "none" && layer.hidden));
  assert.equal(serializeBackgroundLayers(toggleBackgroundLayerVisibility(hidden, 0)), input);

  // var() 色标保留
  const native = "linear-gradient(90deg, var(--a) 0%, color-mix(in oklab, red 20%, blue) 100%)";
  const nativeLayers = parseBackgroundLayers(native);
  assert.equal(nativeLayers[0].type, "gradient");
  assert.equal(nativeLayers[0].stops[0].color, "var(--a)");
  assert.equal(serializeBackgroundLayers(nativeLayers), native);
  const edited = updateGradientLayer(nativeLayers[0], { head: "45deg" });
  assert.equal(edited.raw, undefined);
  assert.equal(
    serializeBackgroundLayers([edited]),
    "linear-gradient(45deg, var(--a) 0%, color-mix(in oklab, red 20%, blue) 100%)",
  );
});

test("css-values: animation / transition shorthand and bezier sampling", () => {
  const spec = parseAnimationShorthand("fade 200ms cubic-bezier(0.22, 1, 0.36, 1) 50ms 2 alternate both paused");
  assert.deepEqual(spec, {
    name: "fade",
    duration: "200ms",
    timing: "cubic-bezier(0.22, 1, 0.36, 1)",
    delay: "50ms",
    iteration: "2",
    direction: "alternate",
    fill: "both",
    play: "paused",
  });
  assert.equal(
    serializeAnimationShorthand(spec),
    "fade 200ms cubic-bezier(0.22, 1, 0.36, 1) 50ms 2 alternate both paused",
  );
  assert.equal(parseAnimationShorthand("a 1s, b 2s"), null);
  assert.equal(parseAnimationShorthand("none"), null);

  const transition = parseTransitionShorthand("background-color 200ms ease-out 40ms");
  assert.deepEqual(transition, { property: "background-color", duration: "200ms", timing: "ease-out", delay: "40ms" });
  assert.equal(serializeTransitionShorthand(transition), "background-color 200ms ease-out 40ms");
  assert.equal(parseTransitionShorthand("all 0.2s")?.timing, "");

  const cubic = parseCubicBezier("cubic-bezier(0.25, 0.1, 0.25, 1)");
  assert.deepEqual(cubic, [0.25, 0.1, 0.25, 1]);
  assert.equal(formatCubicBezier(cubic), "cubic-bezier(0.25, 0.1, 0.25, 1)");
  const points = sampleBezier(0.25, 0.1, 0.25, 1, 20);
  assert.equal(points.length, 21);
  assert.equal(points[0].x, 0);
  assert.equal(points[points.length - 1].x, 1);
  assert.ok(points[10].y > 0.5 && points[10].y < 0.95);
  assert.ok(points.every((point, index) => index === 0 || point.x >= points[index - 1].x));
});

test("css-values: keyframes and managed reduced-motion blocks", () => {
  const files = {
    "a.css": "/* head */\n@keyframes pulse {\n  50% { opacity: .2 }\n}\n@-webkit-keyframes spin { to { transform: rotate(1turn) } }\n",
  };
  const keyframes = findKeyframes(files);
  assert.deepEqual(keyframes, [
    { name: "pulse", file: "a.css", line: 2 },
    { name: "spin", file: "a.css", line: 5 },
  ]);

  const selector = ".tool-row";
  const marker = "chat.tool||";
  const block = buildReducedMotionBlock(marker, selector);
  assert.match(block, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(block, /animation-duration: 0\.001ms !important/);
  const base = ".foo { color: red; }\n";
  const added = upsertManagedBlock(base, marker, block);
  assert.match(added, /\.foo \{ color: red; \}/);
  assert.match(added, /prefers-reduced-motion/);
  assert.equal(upsertManagedBlock(added, marker, block), added);
  const replaced = upsertManagedBlock(added, marker, buildReducedMotionBlock(marker, ".other"));
  assert.match(replaced, /\.other/);
  assert.doesNotMatch(replaced, /\.tool-row/);
  assert.equal(upsertManagedBlock(replaced, marker, null), base);
});

test("analysis: variable typing, grouping, resolution and cycles", () => {
  const vars = {
    "--ink-main": "#124",
    "--ink-muted": "var(--ink-main)",
    "--space-sm": "12px",
    "--motion-fast": "200ms",
    "--font-body": '"Segoe UI", sans-serif',
    "--shadow-card": "0 2px 8px rgba(0, 0, 0, 0.3)",
    "--loop-a": "var(--loop-b)",
    "--loop-b": "var(--loop-a)",
    "--self": "var(--self)",
    "--missing": "var(--nope)",
  };
  assert.equal(variableType("#124", vars), "color");
  assert.equal(variableType("rgb(0 0 0 / 50%)", vars), "color");
  assert.equal(variableType("12px", vars), "length");
  assert.equal(variableType("200ms", vars), "duration");
  assert.equal(variableType("0.5", vars), "number");
  assert.equal(variableType("var(--ink-main)", vars), "color");
  assert.equal(variableType("var(--nope)", vars), "alias");
  assert.equal(variableType('"Segoe UI", sans-serif', vars), "font");
  assert.equal(variableType("0 2px 8px rgba(0, 0, 0, 0.3)", vars), "shadow");
  assert.equal(VARIABLE_TYPE_LABEL.color, "颜色");

  assert.equal(variableGroup("--ink-main"), "ink");
  assert.equal(variableGroup("--other"), "other");
  const groups = groupVariables(Object.keys(vars), vars);
  assert.deepEqual(groups.map((group) => group.id), [...groups.map((group) => group.id)].sort());
  assert.deepEqual(groups.find((group) => group.id === "ink")?.keys, ["--ink-main", "--ink-muted"]);
  assert.deepEqual(groupVariables(["--not-in-map"], vars), []);

  assert.equal(resolveVariableValue("--ink-muted", vars).value, "#124");
  assert.deepEqual(resolveVariableValue("--ink-muted", vars).chain, ["--ink-muted", "--ink-main"]);
  assert.equal(resolveVariableValue("--loop-a", vars).cycle, true);
  assert.equal(resolveVariableValue("--missing", vars).missing, true);

  const cycles = detectVariableCycles(vars);
  assert.equal(cycles.length, 2);
  assert.ok(cycles.some((cycle) => cycle.includes("--loop-a") && cycle.includes("--loop-b")));
  assert.ok(cycles.some((cycle) => cycle.join() === "--self"));
  assert.deepEqual(detectVariableCycles({ "--a": "#fff" }), []);

  assert.equal(collectVarNames("var(--a) 0%, var(--b, 1px)").length, 2);
  const counts = countVariableRefs({
    variables: vars,
    shared: { card: { color: "var(--ink-main)" } },
    components: [{ id: "composer", styles: { border: "1px solid var(--ink-main)" } }],
    files: { "a.css": ".x { color: var(--space-sm); }" },
  });
  assert.equal(counts["--ink-main"], 3);
  assert.equal(counts["--space-sm"], 1);

  assert.equal(buildVariablesCss({ "--b": "2", "--a": "1" }), ":root {\n  --a: 1;\n  --b: 2;\n}");
  assert.equal(buildVariablesCss({}), ":root {}");
  assert.equal(suggestVariableKey("chat.tool.header", "font-size", { "--header-font-size": "1" }), "--header-font-size-2");
});

test("analysis: loose equality vs declared/computed comparison", () => {
  assert.equal(looseValueEqual("#0f9d76", "rgb(15, 157, 118)"), true);
  assert.equal(looseValueEqual("#0f9d7680", "rgba(15, 157, 118, 0.5)"), true);
  assert.equal(looseValueEqual("0", "0px"), true);
  assert.equal(looseValueEqual("red", "blue"), false);

  const vars = { "--accent": "#0f9d76" };
  assert.equal(computedDiffers("var(--accent)", "rgb(15, 157, 118)", vars), false);
  assert.equal(computedDiffers("#ff0000", "rgb(0, 0, 255)"), true);
  assert.equal(computedDiffers("8px", "12px"), true);
  assert.equal(computedDiffers("100%", "240px"), false);
  assert.equal(computedDiffers("1.5", "18px"), false);
  assert.equal(computedDiffers("1px solid #fff", "1px solid rgb(255, 255, 255)"), false);
  assert.equal(computedDiffers("0 2px 8px rgba(0, 0, 0, 0.3)", "rgba(0, 0, 0, 0.3) 0px 2px 8px 0px"), false);
  assert.equal(computedDiffers("oklch(0.7 0.1 200)", "rgb(0, 120, 130)"), false);
});

test("analysis: declaration sources, overrides and conflicts", () => {
  const theme = {
    variables: { "--radius": "10px", "--ink": "#111" },
    shared: { card: { padding: "10px", color: "var(--ink)", "border-radius": "var(--radius)" } },
    components: [
      { id: "composer", shared: "card", styles: { padding: "12px", border: "1px solid #fff" }, important: ["padding"] },
      { id: "composer", states: ["hover"], styles: { padding: "14px" } },
    ],
    files: {},
  };
  const inspect = {
    styles: { padding: "8px", color: "#111111", background: "rgb(0, 0, 0)" },
    rules: [
      { selector: ".composer-shell", styles: { padding: "10px", color: "var(--ink)" }, file: "theme.css", line: 10 },
      { selector: ".composer-shell:hover", styles: { padding: "14px" }, source: "component" },
    ],
    variables: {},
  };
  const analysis = analyzeProperty(theme, "composer", [], "padding", inspect, { "--radius": "10px", "--ink": "#111" });
  assert.equal(analysis.local, "12px");
  assert.equal(analysis.shared, "10px");
  assert.equal(analysis.declared, "12px");
  assert.equal(analysis.inherited, undefined);
  assert.equal(analysis.override, true);
  assert.equal(analysis.important, true);
  assert.equal(analysis.computedMismatch, true);
  assert.equal(analysis.conflict, true);
  assert.equal(analysis.otherStates.length, 1);
  assert.equal(analysis.otherStates[0].value, "14px");
  assert.equal(analysis.inspectDecls.length, 2);
  assert.deepEqual(analysis.sources.map((source) => source.kind), ["local", "shared", "other-state", "inspect", "inspect"]);
  assert.equal(analysis.inspectDecls[0].file, "theme.css");

  const colorAnalysis = analyzeProperty(theme, "composer", [], "color", inspect, { "--ink": "#111" });
  assert.equal(colorAnalysis.local, undefined);
  assert.equal(colorAnalysis.shared, "var(--ink)");
  assert.equal(colorAnalysis.declared, "var(--ink)");
  assert.equal(colorAnalysis.inherited, "var(--ink)");
  assert.equal(colorAnalysis.computedMismatch, false);
});

test("analysis: aggregate mixed values across components", () => {
  const mixed = aggregateProperties([
    { id: "composer", styles: { color: "#fff", padding: "8px", opacity: "1" } },
    { id: "chat.tool", styles: { color: "#000", padding: "8px" } },
  ]);
  const color = mixed.find((item) => item.property === "color");
  const padding = mixed.find((item) => item.property === "padding");
  const opacity = mixed.find((item) => item.property === "opacity");
  assert.equal(color.mixed, true);
  assert.equal(color.color, true);
  assert.equal(color.present, 2);
  assert.equal(color.common, undefined);
  assert.equal(padding.mixed, false);
  assert.equal(padding.common, "8px");
  assert.equal(opacity.mixed, true);
  assert.equal(opacity.present, 1);
  assert.ok(mixed.findIndex((item) => item.property === "padding") < mixed.findIndex((item) => item.property === "color"));
});

test("analysis: color candidates, icon detection and metadata integrity", () => {
  const theme = {
    variables: { "--accent": "#7fb0ff" },
    tokens: { accent: "#3366ff" },
    shared: {},
    components: [],
    files: {},
  };
  const candidates = collectColorCandidates(theme, {
    variables: { "--ds-bg": "#181818", "--accent": "#7fb0ff" },
    styles: { color: "#fff", "background-color": "#000", opacity: "0.5" },
  });
  assert.ok(candidates.some((item) => item.label === "--ds-bg" && item.source === "variable"));
  assert.ok(candidates.some((item) => item.value === "#3366ff" && item.source === "theme"));
  assert.ok(candidates.some((item) => item.source === "ui" && item.value === "#fff"));
  assert.ok(!candidates.some((item) => item.value === "0.5"));

  assert.equal(isIconTarget({ id: "dom:.composer-icon" }), true);
  assert.equal(isIconTarget({ id: "chat.tool", kind: "icon" }), true);
  assert.equal(isIconTarget({ id: "chat.tool", styles: { "mask-image": "url(theme-asset://x)" } }), true);
  assert.equal(isIconTarget({ id: "chat.tool", styles: { color: "#fff" } }), false);
  assert.equal(iconStyleMode({ "mask-image": "url(x)" }), "mask");
  assert.equal(iconStyleMode({ "background-image": "url(x)" }), "background");
  assert.equal(iconStyleMode({ fill: "currentColor" }), "svg");
  assert.equal(iconStyleMode({}), null);

  assert.equal(isColorPropertyName("background-color"), true);
  assert.equal(isColorPropertyName("border-top-color"), true);
  assert.equal(isColorPropertyName("color"), true);
  assert.equal(isColorPropertyName("width"), false);

  const allProps = INSPECTOR_GROUPS.flatMap((group) => group.props);
  assert.equal(new Set(allProps).size, allProps.length, "inspector groups have no duplicate properties");
});
