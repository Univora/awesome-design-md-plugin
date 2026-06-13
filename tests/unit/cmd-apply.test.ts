import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { runApply } from '../../src/cmd/apply.js';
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
    description: `${slug} inspired design`,
    category: 'productivity',
    tags: ['dark', 'versatile'],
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

describe('runApply', () => {
  it('full happy path: detects, recommends, confirms, installs, writes state and global prefs', async () => {
    const sourcesDir = freshDir('apply-src-');
    const projectRoot = freshDir('apply-');
    const globalPath = join(freshDir('apply-glob-'), 'prefs.json');
    const alpha = makeSource(sourcesDir, 'alpha', '# Alpha\n');
    const beta = makeSource(sourcesDir, 'beta', '# Beta\n');
    writeCatalog(sourcesDir, [alpha, beta]);

    const stdout: string[] = [];
    const stderr: string[] = [];
    const result = await runApply({
      projectRoot,
      sourcesDir,
      ctx: { category: 'productivity' },
      stdout: (s) => stdout.push(s),
      stderr: (s) => stderr.push(s),
      confirm: async () => true,
      globalPath,
    });

    expect(result.installed?.slug).toBe('alpha');
    expect(result.top).toHaveLength(2);
    // Installed file exists
    expect(existsSync(join(projectRoot, 'design-md', 'alpha', 'DESIGN.md'))).toBe(true);
    // State updated
    const state = readProject(projectRoot);
    expect(state.installedDesigns).toHaveLength(1);
    expect(state.installedDesigns[0]!.slug).toBe('alpha');
    // Global prefs written
    expect(existsSync(globalPath)).toBe(true);
    const prefs = JSON.parse(readFileSync(globalPath, 'utf8')) as {
      defaultSlug: string;
      recentSlugs: string[];
    };
    expect(prefs.defaultSlug).toBe('alpha');
    expect(prefs.recentSlugs).toContain('alpha');
    // Output includes "Recommended:" and the "Next:" line
    expect(stdout.join('')).toContain('Recommended:');
    expect(stdout.join('')).toContain('Next: open design-md/alpha/preview.html');
  });

  it('conflict path: throws INSTALL_CONFLICT when project already has a design', async () => {
    const sourcesDir = freshDir('apply-src-');
    const projectRoot = freshDir('apply-');
    const alpha = makeSource(sourcesDir, 'alpha', '# Alpha\n');
    const beta = makeSource(sourcesDir, 'beta', '# Beta\n');
    writeCatalog(sourcesDir, [alpha, beta]);

    // Pre-install alpha so the project is not empty.
    const { install } = await import('../../src/lib/file-manager.js');
    install(projectRoot, alpha, sourcesDir);

    let threw = false;
    try {
      await runApply({
        projectRoot,
        sourcesDir,
        ctx: {},
        confirm: async () => true,
      });
    } catch (err) {
      threw = true;
      const e = err as Error & { code?: string };
      expect(e.code).toBe('INSTALL_CONFLICT');
    }
    expect(threw).toBe(true);
  });

  it('cancel path: no installs when user declines the recommendation', async () => {
    const sourcesDir = freshDir('apply-src-');
    const projectRoot = freshDir('apply-');
    const alpha = makeSource(sourcesDir, 'alpha', '# Alpha\n');
    writeCatalog(sourcesDir, [alpha]);

    const stdout: string[] = [];
    const result = await runApply({
      projectRoot,
      sourcesDir,
      ctx: {},
      confirm: async () => false,
      stdout: (s) => stdout.push(s),
    });

    expect(result.installed).toBeNull();
    expect(result.top).toHaveLength(1);
    expect(existsSync(join(projectRoot, 'design-md'))).toBe(false);
    const state = readProject(projectRoot);
    expect(state.installedDesigns).toHaveLength(0);
    expect(stdout.join('')).toContain('Cancelled');
  });

  it('empty catalog path: returns null and emits a helpful stderr message', async () => {
    const sourcesDir = freshDir('apply-src-');
    const projectRoot = freshDir('apply-');
    writeCatalog(sourcesDir, []);

    const stderr: string[] = [];
    const result = await runApply({
      projectRoot,
      sourcesDir,
      ctx: {},
      confirm: async () => true,
      stderr: (s) => stderr.push(s),
    });

    expect(result.installed).toBeNull();
    expect(result.top).toHaveLength(0);
    expect(stderr.join('')).toContain('pnpm sync');
  });
});
