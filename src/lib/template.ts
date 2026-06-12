/**
 * Minimal mustache-like substitution engine.
 *
 * Resolves `{{ key }}` and `{{ key.path }}` placeholders against a flat
 * or nested vars object. Intentionally NOT a template language: no
 * `{{#if}}`, no `{{#each}}`, no HTML escaping. Callers escape if needed.
 *
 * Missing keys are left verbatim in the output AND reported in
 * `missing`, so callers can both render and warn in one pass.
 */

const PLACEHOLDER = /\{\{\s*([\w][\w.-]*)\s*\}\}/g;

/**
 * Walk a dot-separated path against `vars`. Returns `undefined` if any
 * segment is missing or traverses through a non-object.
 */
function resolve(key: string, vars: Record<string, unknown>): unknown {
  if (key in vars) return vars[key];
  if (!key.includes('.')) return undefined;

  const [head, ...rest] = key.split('.');
  if (!head || !(head in vars)) return undefined;
  let cur: unknown = vars[head];
  for (const seg of rest) {
    if (cur && typeof cur === 'object' && seg in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[seg];
    } else {
      return undefined;
    }
  }
  return cur;
}

export interface RenderResult {
  output: string;
  missing: string[];
}

/**
 * Substitute every `{{ var }}` placeholder in `tmpl` with the matching
 * value from `vars`. Unresolved placeholders stay in `output` verbatim
 * and their keys are collected (deduplicated) into `missing`.
 */
export function render(tmpl: string, vars: Record<string, unknown>): RenderResult {
  const missing = new Set<string>();
  const output = tmpl.replace(PLACEHOLDER, (_match, key: string) => {
    const value = resolve(key, vars);
    if (value === undefined) {
      missing.add(key);
      return `{{${key}}}`;
    }
    return String(value);
  });
  return { output, missing: [...missing] };
}
