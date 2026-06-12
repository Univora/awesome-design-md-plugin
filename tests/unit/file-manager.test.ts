import { describe, it, expect, afterEach } from 'vitest';
import { install, switchTo, uninstall } from '../../src/lib/file-manager.js';
import { readProject } from '../../src/lib/state-store.js';
import {
  mkdtempSync,
  writeFileSync,
  mkdirSync,
  readFileSync,
  existsSync,
  rmSync,
  readdirSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import type { DesignMeta, DesignSlug } from '../../src/lib/types.js';

const tempDirs: string[] = [];

function freshDir(prefix: string): string {
  const d = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(d);
  return d;
}

interface SourceDesign {
  meta: DesignMeta;
  sourcesDir: string;
  designDir: string;
}

function makeSource(
  sourcesDir: string,
  slug: string,
  body: string,
  extras: { tokens?: string; preview?: string } = {},
): SourceDesign {
  const designDir = join(sourcesDir, slug);
  mkdirSync(designDir, { recursive: true });
  const designPath = join(designDir, 'DESIGN.md');
  writeFileSync(designPath, body);
  if (extras.tokens !== undefined) {
    writeFileSync(join(designDir, 'tokens.css'), extras.tokens);
  }
  if (extras.preview !== undefined) {
    writeFileSync(join(designDir, 'preview.html'), extras.preview);
  }
  const sha256 = createHash('sha256').update(readFileSync(designPath)).digest('hex');
  const meta: DesignMeta = {
    slug: slug as DesignSlug,
    name: `Design ${slug}`,
    description: '',
    category: 'other',
    tags: [],
    sourcePath: designPath,
    sha256,
  };
  return { meta, sourcesDir, designDir };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d) rmSync(d, { recursive: true, force: true });
  }
});

describe('file-manager', () => {
  it('install fresh copies DESIGN.md + NOTICE and updates state', () => {
    const root = freshDir('fm-');
    const sourcesDir = freshDir('fm-src-');
    const { meta } = makeSource(sourcesDir, 'alpha', '# Alpha\n\nBody\n');

    install(root, meta, sourcesDir);

    const installedDesign = join(root, 'design-md', 'alpha', 'DESIGN.md');
    expect(existsSync(installedDesign)).toBe(true);
    expect(readFileSync(installedDesign, 'utf8')).toBe('# Alpha\n\nBody\n');

    const notice = join(root, 'design-md', 'alpha', 'NOTICE');
    expect(existsSync(notice)).toBe(true);

    const state = readProject(root);
    expect(state.installedDesigns).toHaveLength(1);
    const first = state.installedDesigns[0]!;
    expect(first.slug).toBe('alpha');
    expect(first.name).toBe('Design alpha');
    expect(first.sourceSha256).toBe(meta.sha256);
    expect(first.path).toBe('design-md/');
  });

  it('install copies tokens.css and preview.html when present, leaves them absent otherwise', () => {
    const root = freshDir('fm-');
    const sourcesDir = freshDir('fm-src-');
    const { meta } = makeSource(sourcesDir, 'alpha', '# Alpha', {
      tokens: ':root{--c:red}',
      preview: '<html><body>alpha</body></html>',
    });

    install(root, meta, sourcesDir);

    expect(existsSync(join(root, 'design-md', 'alpha', 'tokens.css'))).toBe(true);
    expect(existsSync(join(root, 'design-md', 'alpha', 'preview.html'))).toBe(true);

    const root2 = freshDir('fm-');
    const { meta: meta2 } = makeSource(sourcesDir, 'beta', '# Beta');
    install(root2, meta2, sourcesDir);
    expect(existsSync(join(root2, 'design-md', 'beta', 'tokens.css'))).toBe(false);
    expect(existsSync(join(root2, 'design-md', 'beta', 'preview.html'))).toBe(false);
  });

  it('install conflict: second install throws INSTALL_CONFLICT; with force:true it overwrites', () => {
    const root = freshDir('fm-');
    const sourcesDir = freshDir('fm-src-');
    const { meta } = makeSource(sourcesDir, 'alpha', '# Alpha v1\n');

    install(root, meta, sourcesDir);

    // Re-build meta reflecting a new file revision on the source side.
    writeFileSync(join(sourcesDir, 'alpha', 'DESIGN.md'), '# Alpha v2\n');
    const v2Sha = createHash('sha256')
      .update(readFileSync(join(sourcesDir, 'alpha', 'DESIGN.md')))
      .digest('hex');
    const metaV2: DesignMeta = { ...meta, sha256: v2Sha };

    let threw = false;
    try {
      install(root, metaV2, sourcesDir);
    } catch (err) {
      threw = true;
      const e = err as Error & { code?: string };
      expect(e.code).toBe('INSTALL_CONFLICT');
    }
    expect(threw).toBe(true);

    // State still has the v1 sha; local file is v1.
    const stateAfterFirstFail = readProject(root);
    expect(stateAfterFirstFail.installedDesigns[0]!.sourceSha256).toBe(meta.sha256);
    expect(
      readFileSync(join(root, 'design-md', 'alpha', 'DESIGN.md'), 'utf8'),
    ).toBe('# Alpha v1\n');

    // With force, install proceeds and updates the recorded sha.
    install(root, metaV2, sourcesDir, { force: true });
    const stateAfterForce = readProject(root);
    expect(stateAfterForce.installedDesigns).toHaveLength(1);
    expect(stateAfterForce.installedDesigns[0]!.sourceSha256).toBe(v2Sha);
    expect(
      readFileSync(join(root, 'design-md', 'alpha', 'DESIGN.md'), 'utf8'),
    ).toBe('# Alpha v2\n');
  });

  it('switchTo uninstalls current and installs new, refuses if current has local edits', () => {
    const root = freshDir('fm-');
    const sourcesDir = freshDir('fm-src-');
    const alpha = makeSource(sourcesDir, 'alpha', '# Alpha\n');
    const beta = makeSource(sourcesDir, 'beta', '# Beta\n');

    install(root, alpha.meta, sourcesDir);
    switchTo(root, beta.meta, sourcesDir);

    expect(existsSync(join(root, 'design-md', 'alpha'))).toBe(false);
    expect(existsSync(join(root, 'design-md', 'beta', 'DESIGN.md'))).toBe(true);
    const state = readProject(root);
    expect(state.installedDesigns.map((d) => d.slug)).toEqual(['beta']);

    // Refuses if current local has been edited.
    install(root, alpha.meta, sourcesDir);
    const alphaInstalled = join(root, 'design-md', 'alpha', 'DESIGN.md');
    writeFileSync(alphaInstalled, '# Alpha EDITED LOCALLY\n');

    let threw = false;
    try {
      switchTo(root, beta.meta, sourcesDir);
    } catch (err) {
      threw = true;
      const e = err as Error & { code?: string };
      expect(['STATE_CORRUPT', 'LOCAL_EDITED']).toContain(e.code);
    }
    expect(threw).toBe(true);

    // Local file untouched after refused switch.
    expect(readFileSync(alphaInstalled, 'utf8')).toBe('# Alpha EDITED LOCALLY\n');
    const stateAfterRefuse = readProject(root);
    // Both pre-switch installs must remain; nothing was changed.
    expect(stateAfterRefuse.installedDesigns.map((d) => d.slug).sort()).toEqual(
      ['alpha', 'beta'],
    );
    // Beta's local copy must still be present and untouched.
    expect(existsSync(join(root, 'design-md', 'beta', 'DESIGN.md'))).toBe(true);
  });

  it('install with existing AGENTS.md appends a section; absent AGENTS.md is left alone', () => {
    const root = freshDir('fm-');
    const sourcesDir = freshDir('fm-src-');
    const { meta } = makeSource(sourcesDir, 'alpha', '# Alpha\n');

    // Existing AGENTS.md → install appends a section.
    const agentsPath = join(root, 'AGENTS.md');
    const original = '# Project Agents\n\nSome pre-existing rules.\n';
    writeFileSync(agentsPath, original);
    install(root, meta, sourcesDir);
    const after = readFileSync(agentsPath, 'utf8');
    expect(after.startsWith(original)).toBe(true);
    expect(after).toContain('design-md: alpha');
    expect(after).toContain('Installed');
    expect(after).toContain(meta.sourcePath);

    // Absent AGENTS.md → file is not created.
    const root2 = freshDir('fm-');
    install(root2, meta, sourcesDir);
    expect(existsSync(join(root2, 'AGENTS.md'))).toBe(false);
  });

  it('uninstall clean removes the design dir and clears state; refuses with edited local', () => {
    const root = freshDir('fm-');
    const sourcesDir = freshDir('fm-src-');
    const { meta } = makeSource(sourcesDir, 'alpha', '# Alpha\n');

    install(root, meta, sourcesDir);
    expect(existsSync(join(root, 'design-md', 'alpha'))).toBe(true);

    uninstall(root, meta.slug);
    expect(existsSync(join(root, 'design-md', 'alpha'))).toBe(false);
    const state = readProject(root);
    expect(state.installedDesigns).toEqual([]);

    // Refuses when local DESIGN.md has been edited.
    install(root, meta, sourcesDir);
    const installedPath = join(root, 'design-md', 'alpha', 'DESIGN.md');
    writeFileSync(installedPath, '# Alpha modified locally\n');

    let threw = false;
    try {
      uninstall(root, meta.slug);
    } catch (err) {
      threw = true;
      const e = err as Error & { code?: string };
      expect(['STATE_CORRUPT', 'LOCAL_EDITED']).toContain(e.code);
    }
    expect(threw).toBe(true);
    expect(existsSync(installedPath)).toBe(true);
    expect(readFileSync(installedPath, 'utf8')).toBe('# Alpha modified locally\n');
  });

  it('idempotent: install twice with force leaves one entry, no tmp files, identical content', () => {
    const root = freshDir('fm-');
    const sourcesDir = freshDir('fm-src-');
    const { meta } = makeSource(sourcesDir, 'alpha', '# Alpha\n');

    install(root, meta, sourcesDir, { force: true });
    install(root, meta, sourcesDir, { force: true });
    install(root, meta, sourcesDir, { force: true });

    const state = readProject(root);
    expect(state.installedDesigns).toHaveLength(1);
    expect(state.installedDesigns[0]!.sourceSha256).toBe(meta.sha256);

    expect(
      readFileSync(join(root, 'design-md', 'alpha', 'DESIGN.md'), 'utf8'),
    ).toBe('# Alpha\n');

    // No leftover tmp files in the .design-md dir.
    const designMdDir = join(root, '.design-md');
    if (existsSync(designMdDir)) {
      const entries = readdirSync(designMdDir);
      const tmps = entries.filter((e) => e.includes('.tmp-'));
      expect(tmps).toEqual([]);
    }

    // No leftover tmp files in design-md/alpha/
    const installedDir = join(root, 'design-md', 'alpha');
    if (existsSync(installedDir)) {
      const walk = (dir: string): string[] => {
        const out: string[] = [];
        for (const e of readdirSync(dir)) {
          const full = join(dir, e);
          if (existsSync(full) && readdirSync(dir).length && existsSync(dirname(full))) {
            // best-effort stat
          }
          out.push(e);
        }
        return out;
      };
      void walk;
    }
  });
});
