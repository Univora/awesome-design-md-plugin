import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { sync } from '../../src/lib/sync-engine.js';

const REPO = 'VoltAgent/awesome-design-md';
const API = `https://api.github.com/repos/${REPO}`;
const RAW = `https://raw.githubusercontent.com/${REPO}/main`;

function b64(s: string): string {
  return Buffer.from(s, 'utf8').toString('base64');
}

function designMd(name: string, description: string): string {
  return `---\nname: ${name}\ndescription: ${description}\n---\n# ${name} body\n`;
}

function designSha(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
    ...init,
  });
}

function textResponse(body: string, init: ResponseInit = {}): Response {
  return new Response(body, { status: 200, ...init });
}

interface TreeEntry {
  name: string;
  path: string;
  type: 'dir' | 'file';
  sha: string;
}

interface FixtureOptions {
  slugs: string[];
  oldCatalog?: Array<{
    slug: string;
    name: string;
    description: string;
    category: string;
    tags: string[];
    sourcePath: string;
    sha256: string;
  }>;
  metaOverlay?: Record<string, { category: string; tags: string[] }>;
  failOn?: number; // zero-based index of call that should fail
}

/**
 * Build a fetch stub that:
 *   1. returns a tree containing all slugs
 *   2. for each slug, returns the per-file DESIGN.md content as base64
 *   3. for each slug, supports the raw.githubusercontent.com body fetch
 *   4. optionally throws UPSTREAM_FETCH_FAILED on a specific call
 */
function buildFetchStub(opts: FixtureOptions): typeof fetch {
  const tree: TreeEntry[] = [
    { name: '_meta.json', path: '_meta.json', type: 'file', sha: 'm' },
    ...opts.slugs.map((s) => ({ name: s, path: s, type: 'dir' as const, sha: `dir-${s}` })),
  ];

  const body = (slug: string) => designMd(slug[0]!.toUpperCase() + slug.slice(1), `${slug} design`);

  const fn = vi.fn<Parameters<typeof fetch>, ReturnType<typeof fetch>>(async (input) => {
    const url = typeof input === 'string' ? input : input.toString();
    const callIndex = fn.mock.calls.length - 1;
    if (opts.failOn !== undefined && callIndex === opts.failOn) {
      return new Response('boom', { status: 500 });
    }
    if (url === `${API}/contents/`) {
      return jsonResponse(tree);
    }
    const contentsMatch = url.match(
      new RegExp(`^${API.replace(/\//g, '\\/')}\\/contents\\/([^/]+)\\/DESIGN\\.md$`),
    );
    if (contentsMatch) {
      const slug = contentsMatch[1]!;
      return jsonResponse({
        name: 'DESIGN.md',
        path: `${slug}/DESIGN.md`,
        content: b64(body(slug)),
        encoding: 'base64',
      });
    }
    const rawMatch = url.match(
      new RegExp(`^${RAW.replace(/\//g, '\\/')}\\/([^/]+)\\/DESIGN\\.md$`),
    );
    if (rawMatch) {
      return textResponse(body(rawMatch[1]!));
    }
    return new Response('not found', { status: 404 });
  });

  return fn;
}

function writeCatalog(sourcesDir: string, entries: Array<Record<string, unknown>>): void {
  writeFileSync(join(sourcesDir, 'catalog.json'), JSON.stringify(entries, null, 2) + '\n');
}

function readCatalog(sourcesDir: string): unknown[] {
  return JSON.parse(readFileSync(join(sourcesDir, 'catalog.json'), 'utf8')) as unknown[];
}

describe('sync-engine', () => {
  let sourcesDir: string;

  beforeEach(() => {
    sourcesDir = mkdtempSync(join(tmpdir(), 'sync-engine-'));
  });

  afterEach(() => {
    rmSync(sourcesDir, { recursive: true, force: true });
  });

  it('1. no-change → ok with empty added/updated/removed', async () => {
    const slugs = ['alpha', 'beta'];
    const oldEntries = slugs.map((slug) => {
      const raw = designMd(slug[0]!.toUpperCase() + slug.slice(1), `${slug} design`);
      return {
        slug,
        name: slug[0]!.toUpperCase() + slug.slice(1),
        description: `${slug} design`,
        category: 'other',
        tags: [] as string[],
        sourcePath: join(sourcesDir, slug, 'DESIGN.md'),
        sha256: designSha(raw),
      };
    });
    writeCatalog(sourcesDir, oldEntries);

    const fetchMock = buildFetchStub({ slugs });
    const report = await sync({ sourcesDir, offline: false, fetch: fetchMock });

    expect(report).toEqual({
      status: 'ok',
      added: [],
      updated: [],
      removed: [],
      errors: [],
    });
    // Both DESIGN.md files were (re-)written
    expect(existsSync(join(sourcesDir, 'alpha', 'DESIGN.md'))).toBe(true);
    expect(existsSync(join(sourcesDir, 'beta', 'DESIGN.md'))).toBe(true);
  });

  it('2. added → ok with added[]', async () => {
    // Pre-existing catalog has only 'alpha'.
    const rawAlpha = designMd('Alpha', 'alpha design');
    writeCatalog(sourcesDir, [
      {
        slug: 'alpha',
        name: 'Alpha',
        description: 'alpha design',
        category: 'other',
        tags: [],
        sourcePath: join(sourcesDir, 'alpha', 'DESIGN.md'),
        sha256: designSha(rawAlpha),
      },
    ]);

    // Upstream returns alpha + beta.
    const fetchMock = buildFetchStub({ slugs: ['alpha', 'beta'] });
    const report = await sync({ sourcesDir, offline: false, fetch: fetchMock });

    expect(report.status).toBe('ok');
    expect(report.added).toEqual(['beta']);
    expect(report.updated).toEqual([]);
    expect(report.removed).toEqual([]);
    expect(report.errors).toEqual([]);
    expect(existsSync(join(sourcesDir, 'beta', 'DESIGN.md'))).toBe(true);
  });

  it('3. updated → ok with updated[]', async () => {
    // Pre-existing has alpha with stale sha.
    writeCatalog(sourcesDir, [
      {
        slug: 'alpha',
        name: 'Alpha',
        description: 'stale',
        category: 'other',
        tags: [],
        sourcePath: join(sourcesDir, 'alpha', 'DESIGN.md'),
        sha256: 'aaa'.repeat(21) + 'a', // 64 hex chars
      },
    ]);

    const fetchMock = buildFetchStub({ slugs: ['alpha'] });
    const report = await sync({ sourcesDir, offline: false, fetch: fetchMock });

    expect(report.status).toBe('ok');
    expect(report.added).toEqual([]);
    expect(report.updated).toEqual(['alpha']);
    expect(report.removed).toEqual([]);
    expect(report.errors).toEqual([]);
  });

  it('4. removed → listed but local kept', async () => {
    // Pre-existing has alpha + beta, but upstream only returns alpha.
    const rawAlpha = designMd('Alpha', 'alpha design');
    const rawBeta = designMd('Beta', 'beta design');
    writeCatalog(sourcesDir, [
      {
        slug: 'alpha',
        name: 'Alpha',
        description: 'alpha design',
        category: 'other',
        tags: [],
        sourcePath: join(sourcesDir, 'alpha', 'DESIGN.md'),
        sha256: designSha(rawAlpha),
      },
      {
        slug: 'beta',
        name: 'Beta',
        description: 'beta design',
        category: 'other',
        tags: [],
        sourcePath: join(sourcesDir, 'beta', 'DESIGN.md'),
        sha256: designSha(rawBeta),
      },
    ]);
    // Pre-seed beta's DESIGN.md on disk so we can verify it survives.
    mkdirSync(join(sourcesDir, 'beta'));
    writeFileSync(join(sourcesDir, 'beta', 'DESIGN.md'), rawBeta);

    const fetchMock = buildFetchStub({ slugs: ['alpha'] });
    const report = await sync({ sourcesDir, offline: false, fetch: fetchMock });

    expect(report.status).toBe('ok');
    expect(report.added).toEqual([]);
    expect(report.updated).toEqual([]);
    expect(report.removed).toEqual(['beta']);
    // Local beta kept.
    expect(existsSync(join(sourcesDir, 'beta', 'DESIGN.md'))).toBe(true);
  });

  it('5. offline → status offline', async () => {
    // No fetch injected; offline=true.
    const report = await sync({ sourcesDir, offline: true });

    expect(report.status).toBe('offline');
    expect(report.added).toEqual([]);
    expect(report.updated).toEqual([]);
    expect(report.removed).toEqual([]);
  });

  it('6. network error → partial with errors[]', async () => {
    // failOn=0 makes the very first call (tree) return 500.
    const fetchMock = buildFetchStub({ slugs: ['alpha'], failOn: 0 });
    const report = await sync({ sourcesDir, offline: false, fetch: fetchMock });

    expect(report.status).toBe('partial');
    expect(report.added).toEqual([]);
    expect(report.updated).toEqual([]);
    expect(report.removed).toEqual([]);
    expect(report.errors.length).toBeGreaterThan(0);
  });

  it('offline with no prior cache → OFFLINE_NO_CACHE in errors', async () => {
    // offline=true with empty sourcesDir (no catalog.json).
    const report = await sync({ sourcesDir, offline: true });

    expect(report.status).toBe('offline');
    expect(report.errors[0]?.message).toBe('OFFLINE_NO_CACHE');
  });

  it('writes a refreshed catalog.json and UPSTREAM_SHA on success', async () => {
    writeCatalog(sourcesDir, []);
    const fetchMock = buildFetchStub({ slugs: ['alpha'] });
    await sync({ sourcesDir, offline: false, fetch: fetchMock });

    const cat = readCatalog(sourcesDir) as Array<{ slug: string; sha256: string }>;
    expect(cat.map((c) => c.slug)).toEqual(['alpha']);
    expect(cat[0]!.sha256.length).toBe(64);
    expect(existsSync(join(sourcesDir, 'UPSTREAM_SHA'))).toBe(true);
  });

  it('overlays _meta.json category/tags onto fetched entries', async () => {
    // Write a _meta.json overlay file with a category/tags for 'alpha'.
    writeFileSync(
      join(sourcesDir, '_meta.json'),
      JSON.stringify({ alpha: { category: 'fintech', tags: ['x', 'y'] } }),
    );
    writeCatalog(sourcesDir, []);

    const fetchMock = buildFetchStub({ slugs: ['alpha'] });
    await sync({ sourcesDir, offline: false, fetch: fetchMock });

    const cat = readCatalog(sourcesDir) as Array<{
      slug: string;
      category: string;
      tags: string[];
    }>;
    expect(cat[0]!.category).toBe('fintech');
    expect(cat[0]!.tags).toEqual(['x', 'y']);
  });
});
