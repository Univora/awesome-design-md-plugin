import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { runRemove } from '../../src/cmd/remove.js';
import { install } from '../../src/lib/file-manager.js';
import { readProject } from '../../src/lib/state-store.js';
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
  const sha256 = createHash('sha256').update(body).digest('hex');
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

describe('runRemove', () => {
  it('removes an installed design', async () => {
    const sourcesDir = freshDir('rm-src-');
    const projectRoot = freshDir('rm-');
    const alpha = makeSource(sourcesDir, 'alpha', '# Alpha\n');
    install(projectRoot, alpha, sourcesDir);

    expect(existsSync(join(projectRoot, 'design-md', 'alpha'))).toBe(true);
    const stdout: string[] = [];
    const result = await runRemove({
      projectRoot,
      slug: 'alpha',
      stdout: (s) => stdout.push(s),
    });

    expect(result.removed).toBe('alpha');
    expect(existsSync(join(projectRoot, 'design-md', 'alpha'))).toBe(false);
    const state = readProject(projectRoot);
    expect(state.installedDesigns).toHaveLength(0);
    expect(stdout.join('')).toContain('Removed alpha');
  });

  it('throws DESIGN_NOT_FOUND for an un-installed slug', async () => {
    const projectRoot = freshDir('rm-');
    let threw = false;
    try {
      await runRemove({ projectRoot, slug: 'nope' });
    } catch (err) {
      threw = true;
      const e = err as Error & { code?: string };
      expect(e.code).toBe('DESIGN_NOT_FOUND');
    }
    expect(threw).toBe(true);
  });

  it('forwards LOCAL_EDITED when the local copy was modified', async () => {
    const sourcesDir = freshDir('rm-src-');
    const projectRoot = freshDir('rm-');
    const alpha = makeSource(sourcesDir, 'alpha', '# Alpha\n');
    install(projectRoot, alpha, sourcesDir);

    // Tamper with the local copy so the sha mismatches.
    writeFileSync(join(projectRoot, 'design-md', 'alpha', 'DESIGN.md'), '# Alpha EDITED\n');

    let threw = false;
    try {
      await runRemove({ projectRoot, slug: 'alpha' });
    } catch (err) {
      threw = true;
      const e = err as Error & { code?: string };
      expect(e.code).toBe('LOCAL_EDITED');
    }
    expect(threw).toBe(true);
  });
});
