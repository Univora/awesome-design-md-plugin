import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runList } from '../../src/cmd/list.js';
import type { DesignMeta, DesignSlug } from '../../src/lib/types.js';

const tempDirs: string[] = [];

function freshDir(prefix: string): string {
  const d = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(d);
  return d;
}

function writeCatalog(dir: string, entries: DesignMeta[]): void {
  writeFileSync(join(dir, 'catalog.json'), JSON.stringify(entries, null, 2) + '\n');
}

function makeMeta(slug: string, name: string, category: string, tags: string[]): DesignMeta {
  return {
    slug: slug as DesignSlug,
    name,
    description: `${name} inspired design`,
    category,
    tags,
    sourcePath: `/abs/${slug}/DESIGN.md`,
    sha256: 'a'.repeat(64),
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d) rmSync(d, { recursive: true, force: true });
  }
});

describe('runList', () => {
  it('lists all designs in the catalog with name, category, and tags', async () => {
    const sourcesDir = freshDir('list-');
    writeCatalog(sourcesDir, [
      makeMeta('zeta', 'Zeta', 'productivity', ['dark', 'editorial']),
      makeMeta('alpha', 'Alpha', 'commerce', ['warm', 'photographic']),
    ]);

    const captured: string[] = [];
    const result = await runList({
      sourcesDir,
      stdout: (s) => captured.push(s),
    });

    expect(result.count).toBe(2);
    const out = captured.join('');
    expect(out).toContain('Available designs (2)');
    expect(out).toContain('- zeta');
    expect(out).toContain('- alpha');
    expect(out).toContain('productivity');
    expect(out).toContain('commerce');
    expect(out).toContain('Zeta');
    expect(out).toContain('Alpha');
    expect(out).toContain('dark, editorial');
    expect(out).toContain('warm, photographic');
  });

  it('prints a "no designs found" message when the catalog is empty', async () => {
    const sourcesDir = freshDir('list-');
    writeCatalog(sourcesDir, []);

    const stdout: string[] = [];
    const stderr: string[] = [];
    const result = await runList({
      sourcesDir,
      stdout: (s) => stdout.push(s),
      stderr: (s) => stderr.push(s),
    });

    expect(result.count).toBe(0);
    expect(stdout.join('')).not.toContain('Available designs');
    expect(stderr.join('')).toMatch(/no designs found/i);
  });
});
