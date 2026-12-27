/**
 * v2 引擎（lib/v2/compiler.mjs）的再导出：catalog、compile、variableGroups、
 * references、migrateTheme、detachShared 都只有一份实现，渲染层直接复用。
 */
export * from "../../lib/v2/compiler.mjs";
