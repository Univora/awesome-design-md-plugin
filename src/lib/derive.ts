/**
 * Pure helpers for downstream derivation of slug/CSS/category from
 * parsed frontmatter signals. No filesystem or template I/O.
 */

/**
 * Convert a string to a URL-safe slug.
 *
 * - Lowercases
 * - NFKD-normalizes and strips combining marks (diacritics)
 * - Replaces any run of non-alphanumeric characters with a single `-`
 * - Trims leading/trailing `-`
 */
export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Recursively flatten a nested frontmatter `meta` object into a flat
 * CSS custom-property map. Top-level primitives and arrays are
 * skipped (arrays are not flattened, primitives have no child keys).
 * Leaves are coerced via `String(v)`.
 *
 * Example:
 *   { colors: { primary: "#fff" }, tags: ["a"] }
 *   => { "--colors-primary": "#fff" }
 */
export function tokensToCssVars(
  meta: Record<string, unknown>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [group, value] of Object.entries(meta)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flatten(`--${group}`, value as Record<string, unknown>, out);
    }
  }
  return out;
}

function flatten(
  prefix: string,
  value: unknown,
  out: Record<string, string>,
): void {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      flatten(`${prefix}-${k}`, v, out);
    }
  } else if (value !== undefined && value !== null) {
    out[prefix] = String(value);
  }
}

/**
 * Infer a coarse project category from heuristic signals. Order is
 * shop > dashboard > docs, so a shop signal wins ties against the
 * others. Returns `undefined` when no signal matches.
 */
export function inferProjectCategory(signals: {
  hasDocs?: boolean;
  hasShop?: boolean;
  hasDashboard?: boolean;
}): string | undefined {
  if (signals.hasShop) return 'commerce';
  if (signals.hasDashboard) return 'productivity';
  if (signals.hasDocs) return 'docs';
  return undefined;
}
