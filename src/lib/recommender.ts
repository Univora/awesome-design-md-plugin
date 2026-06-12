import type { DesignMeta, UserPreferences } from './types.js';

export interface ProjectContext {
  framework?: string;
  category?: string;
  keywords?: string[];
}

/**
 * Deterministic scorer. Higher score = better match.
 *
 * - Baseline: 50
 * - +40 if ctx.framework appears in design.tags
 * - +15 if ctx.category matches design.category
 * - +10 if design.tags includes "versatile"
 * - +5 per keyword hit (case-insensitive substring in description)
 * - +20 if slug is prefs.recentSlugs[0]
 * - +30 if slug is prefs.defaultSlug
 *
 * Pure function. No I/O. No LLM. Always returns up to n designs; if
 * the catalog has fewer than n entries, returns all of them. Ties
 * broken by slug ascending.
 */
export function recommend(
  ctx: ProjectContext,
  prefs: UserPreferences,
  catalog: DesignMeta[],
  n: number = 4,
): DesignMeta[] {
  const recent = prefs.recentSlugs?.[0];
  const keywords = (ctx.keywords ?? []).map((k) => k.toLowerCase());

  const scored = catalog.map((d) => {
    let score = 50;

    if (ctx.framework && d.tags.includes(ctx.framework)) {
      score += 40;
    }
    if (ctx.category && d.category === ctx.category) {
      score += 15;
    }
    if (d.tags.includes('versatile')) {
      score += 10;
    }
    if (keywords.length > 0) {
      const desc = d.description.toLowerCase();
      for (const k of keywords) {
        if (desc.includes(k)) {
          score += 5;
        }
      }
    }
    if (recent && d.slug === recent) {
      score += 20;
    }
    if (prefs.defaultSlug && d.slug === prefs.defaultSlug) {
      score += 30;
    }

    return { d, score };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.d.slug.localeCompare(b.d.slug);
  });

  return scored.slice(0, n).map((s) => s.d);
}
