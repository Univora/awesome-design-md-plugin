import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { runSwitch } from '../../src/cmd/switch.js';
import { install } from '../../src/lib/file-manager.js';
import { readProject } from '../../src/lib/state-store.js';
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

function makeSource(sourcesDir: string, slug: string, body: string): DesignMeta {
  const designDir = join(sourcesDir, slug);
  mkdirSync(designDir, { recursive: true });
  const designPath = join(designDir, 'DESIGN.md');
  writeFileSync(designPath, body);
  const sha256 = createHash('sha256').update(readFileSync(designPath)).digest('hex');
  return {
    slug: slug as DesignSlug,
    name: `Design ${slug}`,
    description: '',
    category: 'productivity',
    tags: [],
    sourcePath: designPath,
    sha256,
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d) rmSync(d, { recursive: true, force: true });
  }
});

describe('runSwitch', () => {
  it('switches to a different installed design', async () => {
    const sourcesDir = freshDir('sw-src-');
    const projectRoot = freshDir('sw-');
    const alpha = makeSource(sourcesDir, 'alpha', '# Alpha\n');
    const beta = makeSource(sourcesDir, 'beta', '# Beta\n');
    writeCatalog(sourcesDir, [alpha, beta]);

    install(projectRoot, alpha, sourcesDir);

    const stdout: string[] = [];
    const result = await runSwitch({
      projectRoot,
      sourcesDir,
      slug: 'beta',
      stdout: (s) => stdout.push(s),
    });

    expect(result.from).toBe('alpha');
    expect(result.to.slug).toBe('beta');

    // Old design dir gone, new one present.
    expect(existsSync(join(projectRoot, 'design-md', 'alpha'))).toBe(false);
    expect(existsSync(join(projectRoot, 'design-md', 'beta', 'DESIGN.md'))).toBe(true);
    expect(readFileSync(join(projectRoot, 'design-md', 'beta', 'DESIGN.md'), 'utf8')).toBe(
      '# Beta\n',
    );

    // State now records only beta.
    const state = readProject(projectRoot);
    expect(state.installedDesigns.map((d) => d.slug)).toEqual(['beta']);

    expect(stdout.join('')).toContain('Switched from alpha -> beta');
  });

  it('throws DESIGN_NOT_FOUND for an unknown slug', async () => {
    const sourcesDir = freshDir('sw-src-');
    const projectRoot = freshDir('sw-');
    const alpha = makeSource(sourcesDir, 'alpha', '# Alpha\n');
    writeCatalog(sourcesDir, [alpha]);
    install(projectRoot, alpha, sourcesDir);

    let threw = false;
    try {
      await runSwitch({ projectRoot, sourcesDir, slug: 'nope' });
    } catch (err) {
      threw = true;
      const e = err as Error & { code?: string };
      expect(e.code).toBe('DESIGN_NOT_FOUND');
    }
    expect(threw).toBe(true);
  });

  it('is a no-op when the installed sha256 already matches the catalog sha256', async () => {
    const sourcesDir = freshDir('sw-src-');
    const projectRoot = freshDir('sw-');
    const alpha = makeSource(sourcesDir, 'alpha', '# Alpha\n');
    writeCatalog(sourcesDir, [alpha]);
    install(projectRoot, alpha, sourcesDir);

    const stdout: string[] = [];
    const result = await runSwitch({
      projectRoot,
      sourcesDir,
      slug: 'alpha',
      stdout: (s) => stdout.push(s),
    });

    expect(result.from).toBe('alpha');
    expect(result.to.slug).toBe('alpha');
    expect(stdout.join('')).toContain('Already using alpha');
    expect(existsSync(join(projectRoot, 'design-md', 'alpha', 'DESIGN.md'))).toBe(true);
  });

  it('re-installs when the installed sha256 is stale relative to the catalog', async () => {
    const sourcesDir = freshDir('sw-src-');
    const projectRoot = freshDir('sw-');
    const alpha = makeSource(sourcesDir, 'alpha', '# Alpha v1\n');
    writeCatalog(sourcesDir, [alpha]);
    install(projectRoot, alpha, sourcesDir);

    const updated = makeSource(sourcesDir, 'alpha', '# Alpha v2\n');
    writeCatalog(sourcesDir, [updated]);

    const stdout: string[] = [];
    const result = await runSwitch({
      projectRoot,
      sourcesDir,
      slug: 'alpha',
      stdout: (s) => stdout.push(s),
    });

    expect(result.from).toBe('alpha');
    expect(result.to.sha256).toBe(updated.sha256);
    expect(stdout.join('')).toContain('Switched from alpha -> alpha');
    expect(readFileSync(join(projectRoot, 'design-md', 'alpha', 'DESIGN.md'), 'utf8')).toBe(
      '# Alpha v2\n',
    );
  });
});
