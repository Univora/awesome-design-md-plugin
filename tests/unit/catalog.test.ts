import { describe, it, expect, afterEach } from 'vitest';
import { buildCatalog, writeCatalog, loadCatalog } from '../../src/lib/catalog.js';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tempDirs: string[] = [];

function makeDesign(dir: string, slug: string, name: string) {
  const sub = join(dir, slug);
  mkdirSync(sub, { recursive: true });
  writeFileSync(
    join(sub, 'DESIGN.md'),
    `---
name: ${name}
description: ${name} inspired design
---
# ${name} body
`,
  );
}

function writeMeta(dir: string, meta: Record<string, { category: string; tags: string[] }>) {
  writeFileSync(join(dir, '_meta.json'), JSON.stringify(meta));
}

function freshDir(prefix: string): string {
  const d = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(d);
  return d;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d) rmSync(d, { recursive: true, force: true });
  }
});

describe('catalog', () => {
  it('walks sources, joins _meta.json, and returns sorted DesignMeta[]', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    makeDesign(dir, 'zeta', 'Zeta');
    makeDesign(dir, 'alpha', 'Alpha');
    makeDesign(dir, 'mid', 'Mid');
    writeMeta(dir, {
      zeta: { category: 'productivity', tags: ['dark', 'editorial'] },
      alpha: { category: 'commerce', tags: ['warm', 'photographic'] },
      mid: { category: 'developer-tool', tags: ['monospace'] },
    });
    const cat = buildCatalog(dir);
    expect(cat.map((d) => d.slug)).toEqual(['alpha', 'mid', 'zeta']);
    const first = cat[0]!;
    expect(first.name).toBe('Alpha');
    expect(first.category).toBe('commerce');
    expect(first.tags).toEqual(['warm', 'photographic']);
  });

  it('ignores non-design directories, _meta.json, and root files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    makeDesign(dir, 'good', 'Good');
    writeFileSync(join(dir, 'README.md'), '# upstream readme');
    writeFileSync(join(dir, 'UPSTREAM_SHA'), 'abc\n');
    writeMeta(dir, { good: { category: 'productivity', tags: ['a'] } });
    expect(buildCatalog(dir).map((d) => d.slug)).toEqual(['good']);
  });

  it('handles empty sources dir', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    expect(buildCatalog(dir)).toEqual([]);
  });

  it('round-trips through writeCatalog and loadCatalog', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    makeDesign(dir, 'a', 'A');
    writeMeta(dir, { a: { category: 'productivity', tags: ['x'] } });
    const meta = buildCatalog(dir);
    const snap = join(dir, 'catalog.json');
    writeCatalog(meta, snap);
    const reloaded = loadCatalog(snap);
    expect(reloaded).toEqual(meta);
  });

  it('falls back to the H1 heading when frontmatter has no name', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    const sub = join(dir, 'broken');
    mkdirSync(sub, { recursive: true });
    writeFileSync(join(sub, 'DESIGN.md'), '---\nversion: alpha\n---\n# Tesla\n');
    writeMeta(dir, { broken: { category: 'other', tags: [] } });
    const cat = buildCatalog(dir);
    expect(cat).toHaveLength(1);
    const only = cat[0]!;
    expect(only.name).toBe('Tesla');
  });

  it('skips dirs that have neither frontmatter name nor an H1', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    const sub = join(dir, 'broken');
    mkdirSync(sub, { recursive: true });
    writeFileSync(join(sub, 'DESIGN.md'), '---\nversion: alpha\n---\nbody with no heading\n');
    writeMeta(dir, { broken: { category: 'other', tags: [] } });
    expect(buildCatalog(dir)).toEqual([]);
  });

  it('falls back to category="other"/tags=[] when _meta.json is missing or has no entry', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    makeDesign(dir, 'new', 'New');
    const cat = buildCatalog(dir);
    expect(cat).toHaveLength(1);
    const only = cat[0]!;
    expect(only.category).toBe('other');
    expect(only.tags).toEqual([]);
  });

  it('loadCatalog throws a STATE_CORRUPT error when snapshot JSON is invalid', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    const snap = join(dir, 'catalog.json');
    writeFileSync(snap, '{not valid json');
    try {
      loadCatalog(snap);
      throw new Error('expected loadCatalog to throw');
    } catch (err) {
      const e = err as Error & { code?: string };
      expect(e.code).toBe('STATE_CORRUPT');
    }
  });
});
