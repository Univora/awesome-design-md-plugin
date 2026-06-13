/**
 * Public entry point for the awesome-design-md-plugin plugin.
 *
 * L3 modules and L2 command run* functions are re-exported from here so
 * that user-facing `commands/*.md` files (and any other consumers) can
 * import everything from a single module path.
 */
export * from './lib/catalog.js';
export * from './lib/recommender.js';
export * from './lib/sync-engine.js';
export * from './lib/file-manager.js';
export * from './lib/state-store.js';
export * from './lib/template.js';
export * from './lib/derive.js';
export { parseFrontmatter as parseFrontmatterRaw } from './lib/frontmatter.js';
export * from './lib/schema.js';
export * from './lib/attribution.js';
export * from './lib/upstream-adapter.js';
export { DesignMeta, DesignSlug, ProjectState, UserPreferences, ErrorCode } from './lib/types.js';

export { runList } from './cmd/list.js';
export { runInfo } from './cmd/info.js';
export { runAdd } from './cmd/add.js';
export { runSwitch } from './cmd/switch.js';
export { runRemove } from './cmd/remove.js';
export { runUpdate } from './cmd/update.js';
