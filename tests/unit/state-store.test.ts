import { describe, it, expect, afterEach } from 'vitest';
import { readProject, writeProject, readGlobal, writeGlobal } from '../../src/lib/state-store.js';
import { mkdtempSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ProjectState, UserPreferences } from '../../src/lib/types.js';

const tempDirs: string[] = [];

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

describe('state-store', () => {
  it('readProject on a missing file returns a default ProjectState', () => {
    const root = freshDir('state-');
    const state = readProject(root);
    expect(state).toEqual({ schemaVersion: 1, installedDesigns: [] });
  });

  it('writeProject is atomic via tmp+rename and round-trips via readProject', () => {
    const root = freshDir('state-');
    const designDir = mkdirSync(join(root, '.design-md'), { recursive: true });
    void designDir;
    const state: ProjectState = {
      schemaVersion: 1,
      installedDesigns: [
        {
          slug: 'tesla' as ProjectState['installedDesigns'][number]['slug'],
          name: 'Tesla',
          installedAt: '2026-06-12T00:00:00.000Z',
          sourceSha256: 'abc123',
          path: 'design-md/',
        },
      ],
    };
    writeProject(root, state);
    const reloaded = readProject(root);
    expect(reloaded).toEqual(state);
    // No tmp files should linger
    const dirEntries = readdirSync(join(root, '.design-md'));
    const tmpLeftovers = dirEntries.filter((e) => e.startsWith('state.json.tmp-'));
    expect(tmpLeftovers).toEqual([]);
  });

  it('readProject throws STATE_CORRUPT on malformed JSON and moves the file aside', () => {
    const root = freshDir('state-');
    const designDir = join(root, '.design-md');
    mkdirSync(designDir, { recursive: true });
    const statePath = join(designDir, 'state.json');
    writeFileSync(statePath, '{not valid json');
    try {
      readProject(root);
      throw new Error('expected readProject to throw');
    } catch (err) {
      const e = err as Error & { code?: string };
      expect(e.code).toBe('STATE_CORRUPT');
    }
    // A .corrupt-<timestamp> sibling should exist
    const entries = readdirSync(designDir);
    const corruptFiles = entries.filter((e) => e.startsWith('state.json.corrupt-'));
    expect(corruptFiles.length).toBe(1);
  });

  it('readProject throws STATE_CORRUPT when schemaVersion is missing or wrong, and moves the file aside', () => {
    const root = freshDir('state-');
    const designDir = join(root, '.design-md');
    mkdirSync(designDir, { recursive: true });
    const statePath = join(designDir, 'state.json');
    // Valid JSON but missing schemaVersion
    writeFileSync(statePath, JSON.stringify({ installedDesigns: [] }));
    try {
      readProject(root);
      throw new Error('expected readProject to throw');
    } catch (err) {
      const e = err as Error & { code?: string };
      expect(e.code).toBe('STATE_CORRUPT');
    }
    const entries = readdirSync(designDir);
    const corruptFiles = entries.filter((e) => e.startsWith('state.json.corrupt-'));
    expect(corruptFiles.length).toBe(1);
  });

  it('project state and global state are isolated from each other', () => {
    const root = freshDir('state-');
    const globalPath = join(freshDir('state-'), 'state.json');
    const projState: ProjectState = {
      schemaVersion: 1,
      installedDesigns: [],
      preferences: { defaultSlug: 'tesla' as never },
    };
    const globalPrefs: UserPreferences = {
      recentSlugs: ['spotify' as never, 'tesla' as never],
    };
    writeProject(root, projState);
    writeGlobal(globalPrefs, globalPath);
    const reloadedProj = readProject(root);
    const reloadedGlobal = readGlobal(globalPath);
    expect(reloadedProj).toEqual(projState);
    expect(reloadedGlobal).toEqual(globalPrefs);
    // The project file is at <root>/.design-md/state.json, not at globalPath
    const projectStatePath = join(root, '.design-md', 'state.json');
    // global and project paths must differ
    expect(projectStatePath).not.toBe(globalPath);
  });
});
