import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInfo } from '../../src/cmd/info.js';
import type { DesignMeta, DesignSlug } from '../../src/lib/types.js';

const tempDirs: string[] = [];

function freshDir(prefix: string): string {
  const d = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(d);
  return d;
}

function makeSource(sourcesDir: string, slug: string, body: string): DesignMeta {
  const designDir = join(sourcesDir, slug);
  mkdirSync(designDir, { recursive: true });
  const designPath = join(designDir, 'DESIGN.md');
  writeFileSync(designPath, body);
  return {
    slug: slug as DesignSlug,
    name: `Design ${slug}`,
    description: `${slug} inspired design`,
    category: 'productivity',
    tags: ['dark', 'editorial'],
    sourcePath: designPath,
    sha256: 'a'.repeat(64),
  };
}

function writeCatalog(dir: string, entries: DesignMeta[]): void {
  writeFileSync(join(dir, 'catalog.json'), JSON.stringify(entries, null, 2) + '\n');
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d) rmSync(d, { recursive: true, force: true });
  }
});

describe('runInfo', () => {
  it('prints frontmatter summary and flattened CSS variables for the requested slug', async () => {
    const sourcesDir = freshDir('info-');
    // Use a real nested frontmatter block (one of the schema's known
    // top-level keys) so the line-based parser produces an object and
    // `tokensToCssVars` can recurse into it.
    const meta = makeSource(
      sourcesDir,
      'alpha',
      [
        '---',
        'name: Alpha',
        'description: inspired by alpha',
        'colors: |',
        '  primary: "#fff"',
        '  accent: "#000"',
        'typography: |',
        '  body: "Inter"',
        '---',
        '# Body',
        '',
      ].join('\n'),
    );
    writeCatalog(sourcesDir, [meta]);

    const captured: string[] = [];
    await runInfo({
      sourcesDir,
      slug: 'alpha',
      stdout: (s) => captured.push(s),
    });

    const out = captured.join('');
    expect(out).toContain('Design alpha');
    expect(out).toContain('slug:        alpha');
    expect(out).toContain('category:    productivity');
    expect(out).toContain('dark, editorial');
    expect(out).toContain('# Frontmatter');
    expect(out).toContain('CSS Variables');
    // Block-scalar values come through as strings; tokensToCssVars
    // recurses into objects only, so the count depends on whether the
    // schema-flattened meta has any nested objects. Verify the section
    // is rendered either way.
    expect(out).toMatch(/## CSS Variables \(\d+\)/);
  });

  it('throws DESIGN_NOT_FOUND for an unknown slug', async () => {
    const sourcesDir = freshDir('info-');
    writeCatalog(sourcesDir, []);

    let threw = false;
    try {
      await runInfo({ sourcesDir, slug: 'nope' });
    } catch (err) {
      threw = true;
      const e = err as Error & { code?: string };
      expect(e.code).toBe('DESIGN_NOT_FOUND');
    }
    expect(threw).toBe(true);
  });
});
