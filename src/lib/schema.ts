import { z } from 'zod';
import { parseFrontmatter as parseRawFrontmatter } from './frontmatter.js';

/**
 * Known top-level frontmatter keys from upstream DESIGN.md files.
 * Upstream values vary in shape (strings, block scalars, inline lists),
 * so each optional field is typed loosely with `z.unknown()` and
 * narrowed by callers as needed. `.passthrough()` keeps unknown keys
 * (e.g. `experimental_thing`) so we don't drop forward-compat data.
 */
export const DesignFrontmatterSchema = z
  .object({
    version: z.unknown().optional(),
    name: z.string().min(1),
    description: z.unknown().optional(),
    colors: z.unknown().optional(),
    typography: z.unknown().optional(),
    rounded: z.unknown().optional(),
    spacing: z.unknown().optional(),
    components: z.unknown().optional(),
  })
  .passthrough();

export type DesignFrontmatter = z.infer<typeof DesignFrontmatterSchema>;

const KNOWN_KEYS = new Set([
  'version',
  'name',
  'description',
  'colors',
  'typography',
  'rounded',
  'spacing',
  'components',
]);

export interface ParseResult {
  meta: DesignFrontmatter;
  body: string;
  warnings: string[];
}

/**
 * Parse + validate a DESIGN.md file's frontmatter.
 *
 * Delegates raw splitting to `./frontmatter.js` (a hand-rolled parser
 * tuned to upstream's quirky multi-line unquoted scalars), then runs
 * the result through `DesignFrontmatterSchema`. Any top-level keys
 * that aren't in the known set are reported via `warnings` rather
 * than dropped, so callers can surface forward-compat drift.
 */
export function parseFrontmatter(raw: string): ParseResult {
  const { meta, body } = parseRawFrontmatter(raw);
  const validated = DesignFrontmatterSchema.parse(meta) as DesignFrontmatter;
  const warnings: string[] = [];
  for (const key of Object.keys(meta)) {
    if (!KNOWN_KEYS.has(key)) {
      warnings.push(`unknown frontmatter key: ${key}`);
    }
  }
  return { meta: validated, body, warnings };
}
