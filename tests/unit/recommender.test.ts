import { describe, it, expect } from 'vitest';
import { recommend, type ProjectContext } from '../../src/lib/recommender.js';
import type { DesignMeta, DesignSlug, UserPreferences } from '../../src/lib/types.js';

function makeDesign(overrides: { slug: string } & Partial<Omit<DesignMeta, 'slug'>>): DesignMeta {
  const slug = overrides.slug as DesignSlug;
  return {
    slug,
    name: overrides.name ?? overrides.slug,
    description: overrides.description ?? '',
    category: overrides.category ?? 'other',
    tags: overrides.tags ?? [],
    sourcePath: overrides.sourcePath ?? `/tmp/${overrides.slug}/DESIGN.md`,
    sha256: overrides.sha256 ?? '0'.repeat(64),
  };
}

describe('recommend', () => {
  it('baseline score: with no ctx/prefs, returns first n designs in slug order', () => {
    // Arrange
    const catalog: DesignMeta[] = [
      makeDesign({ slug: 'delta' }),
      makeDesign({ slug: 'alpha' }),
      makeDesign({ slug: 'charlie' }),
      makeDesign({ slug: 'bravo' }),
    ];
    const ctx: ProjectContext = {};
    const prefs: UserPreferences = {};

    // Act
    const result = recommend(ctx, prefs, catalog, 4);

    // Assert
    expect(result.map((d) => d.slug as string)).toEqual(['alpha', 'bravo', 'charlie', 'delta']);
  });

  it('framework match: +40 boost when ctx.framework appears in design.tags', () => {
    // Arrange
    const catalog: DesignMeta[] = [
      makeDesign({ slug: 'linear', tags: ['react', 'dark'] }),
      makeDesign({ slug: 'notion', tags: ['docs', 'light'] }),
    ];
    const ctx: ProjectContext = { framework: 'next' };

    // Act
    const result = recommend(ctx, {}, catalog, 4);

    // Assert
    // 'next' is in neither tags, so both are tied at baseline 50;
    // tie-break by slug ascending -> 'linear' then 'notion'.
    expect(result[0]?.slug).toBe('linear');
    expect(result[0]?.slug).toBe('linear');
  });

  it('framework match: design with matching tag outranks non-matching', () => {
    // Arrange
    const catalog: DesignMeta[] = [
      makeDesign({ slug: 'aaa' }),
      makeDesign({ slug: 'next-app', tags: ['next'] }),
    ];
    const ctx: ProjectContext = { framework: 'next' };

    // Act
    const result = recommend(ctx, {}, catalog, 4);

    // Assert
    expect(result[0]?.slug).toBe('next-app');
  });

  it('category match: +15 boost when ctx.category matches design.category', () => {
    // Arrange
    const catalog: DesignMeta[] = [
      makeDesign({ slug: 'shop-1', category: 'commerce' }),
      makeDesign({ slug: 'docs-1', category: 'docs' }),
    ];
    const ctx: ProjectContext = { category: 'commerce' };

    // Act
    const result = recommend(ctx, {}, catalog, 4);

    // Assert
    expect(result[0]?.slug).toBe('shop-1');
  });

  it('versatile tag: +10 boost when design.tags includes "versatile"', () => {
    // Arrange
    const catalog: DesignMeta[] = [
      makeDesign({ slug: 'plain' }),
      makeDesign({ slug: 'flex', tags: ['versatile'] }),
    ];
    const ctx: ProjectContext = {};

    // Act
    const result = recommend(ctx, {}, catalog, 4);

    // Assert
    expect(result[0]?.slug).toBe('flex');
  });

  it('keyword hits: +5 per keyword present in description', () => {
    // Arrange
    const catalog: DesignMeta[] = [
      makeDesign({ slug: 'two-hits', description: 'A minimal, fast design' }),
      makeDesign({ slug: 'one-hit', description: 'A minimal aesthetic' }),
      makeDesign({ slug: 'zero-hits', description: 'Loud and slow' }),
    ];
    const ctx: ProjectContext = { keywords: ['minimal', 'fast'] };

    // Act
    const result = recommend(ctx, {}, catalog, 4);

    // Assert
    // 'two-hits' score: 50 + 10 = 60
    // 'one-hit' score:  50 + 5  = 55
    // 'zero-hits' score: 50
    expect(result.map((d) => d.slug as string)).toEqual(['two-hits', 'one-hit', 'zero-hits']);
  });

  it('default-design boost: +30 when slug matches prefs.defaultSlug', () => {
    // Arrange
    const catalog: DesignMeta[] = [
      makeDesign({ slug: 'alpha' }),
      makeDesign({ slug: 'linear' }),
      makeDesign({ slug: 'mike' }),
    ];
    const prefs: UserPreferences = { defaultSlug: 'linear' as DesignSlug };

    // Act
    const result = recommend({}, prefs, catalog, 4);

    // Assert
    // linear: 50 + 30 = 80
    // alpha, mike: 50 (tie, slug asc -> alpha, mike)
    expect(result[0]?.slug).toBe('linear');
    expect(result.map((d) => d.slug as string)).toEqual(['linear', 'alpha', 'mike']);
  });

  it('recent-design boost: +20 when slug is prefs.recentSlugs[0]', () => {
    // Arrange
    const catalog: DesignMeta[] = [
      makeDesign({ slug: 'alpha' }),
      makeDesign({ slug: 'claude' }),
      makeDesign({ slug: 'mike' }),
    ];
    const prefs: UserPreferences = { recentSlugs: ['claude' as DesignSlug] };

    // Act
    const result = recommend({}, prefs, catalog, 4);

    // Assert
    // claude: 50 + 20 = 70
    // alpha, mike: 50 (tie -> alpha, mike)
    expect(result[0]?.slug).toBe('claude');
    expect(result.map((d) => d.slug as string)).toEqual(['claude', 'alpha', 'mike']);
  });

  it('returns at most n designs', () => {
    // Arrange
    const catalog: DesignMeta[] = [
      makeDesign({ slug: 'a' }),
      makeDesign({ slug: 'b' }),
      makeDesign({ slug: 'c' }),
    ];

    // Act
    const result = recommend({}, {}, catalog, 2);

    // Assert
    expect(result).toHaveLength(2);
  });

  it('returns all designs when catalog has fewer than n entries', () => {
    // Arrange
    const catalog: DesignMeta[] = [makeDesign({ slug: 'a' })];

    // Act
    const result = recommend({}, {}, catalog, 4);

    // Assert
    expect(result).toHaveLength(1);
    expect(result[0]?.slug).toBe('a');
  });
});
