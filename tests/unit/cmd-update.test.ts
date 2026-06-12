import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { runUpdate } from '../../src/cmd/update.js';

const tempDirs: string[] = [];

function freshDir(prefix: string): string {
  const d = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(d);
  return d;
}

function designMd(name: string): string {
  return `---\nname: ${name}\ndescription: ${name} design\n---\n# ${name} body\n`;
}

function designSha(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function b64(s: string): string {
  return Buffer.from(s, 'utf8').toString('base64');
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function textResponse(body: string): Response {
  return new Response(body, { status: 200 });
}

function buildFetchStub(slugs: string[]): typeof fetch {
  const tree = slugs.map((s) => ({ name: s, path: s, type: 'dir' as const, sha: `dir-${s}` }));
  const fn = (async (input: string) => {
    const url = input;
    if (url.endsWith('/contents/')) {
      return jsonResponse(tree);
    }
    const contentsMatch = url.match(/\/contents\/([^/]+)\/DESIGN\.md$/);
    if (contentsMatch) {
      const slug = contentsMatch[1]!;
      const body = designMd(slug[0]!.toUpperCase() + slug.slice(1));
      return jsonResponse({
        name: 'DESIGN.md',
        path: `${slug}/DESIGN.md`,
        content: b64(body),
        encoding: 'base64',
      });
    }
    const rawMatch = url.match(
      /raw\.githubusercontent\.com\/[^/]+\/[^/]+\/[^/]+\/([^/]+)\/DESIGN\.md$/,
    );
    if (rawMatch) {
      return textResponse(designMd(rawMatch[1]![0]!.toUpperCase() + rawMatch[1]!.slice(1)));
    }
    return new Response('not found', { status: 404 });
  }) as unknown as typeof fetch;
  return fn;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d) rmSync(d, { recursive: true, force: true });
  }
});

describe('runUpdate', () => {
  it('online: runs sync + ensureNotice + buildCatalog, returns the report', async () => {
    const sourcesDir = freshDir('upd-');
    const fetchMock = buildFetchStub(['alpha', 'beta']);

    const stdout: string[] = [];
    const report = await runUpdate({
      sourcesDir,
      fetch: fetchMock,
      stdout: (s) => stdout.push(s),
    });

    expect(report.status).toBe('ok');
    expect(report.added).toContain('alpha');
    expect(report.added).toContain('beta');
    expect(existsSync(join(sourcesDir, 'alpha', 'DESIGN.md'))).toBe(true);
    expect(existsSync(join(sourcesDir, 'beta', 'DESIGN.md'))).toBe(true);
    expect(existsSync(join(sourcesDir, 'catalog.json'))).toBe(true);
    expect(existsSync(join(sourcesDir, 'UPSTREAM_SHA'))).toBe(true);
    expect(existsSync(join(sourcesDir, 'alpha', 'NOTICE'))).toBe(true);
    expect(stdout.join('')).toContain('Sync status: ok');
  });

  it('offline: returns offline report without writing new files', async () => {
    const sourcesDir = freshDir('upd-');
    // Pre-seed an old catalog so OFFLINE_NO_CACHE is not the case.
    const oldRaw = designMd('Alpha');
    mkdirSync(join(sourcesDir, 'alpha'), { recursive: true });
    writeFileSync(join(sourcesDir, 'alpha', 'DESIGN.md'), oldRaw);
    writeFileSync(
      join(sourcesDir, 'catalog.json'),
      JSON.stringify(
        [
          {
            slug: 'alpha',
            name: 'Alpha',
            description: 'alpha design',
            category: 'other',
            tags: [],
            sourcePath: join(sourcesDir, 'alpha', 'DESIGN.md'),
            sha256: designSha(oldRaw),
          },
        ],
        null,
        2,
      ) + '\n',
    );

    const stdout: string[] = [];
    const report = await runUpdate({
      sourcesDir,
      offline: true,
      stdout: (s) => stdout.push(s),
    });

    expect(report.status).toBe('offline');
    expect(report.added).toEqual([]);
    expect(report.updated).toEqual([]);
    expect(report.removed).toEqual([]);
    // No new DESIGN.md, no UPSTREAM_SHA rewrite.
    expect(readFileSync(join(sourcesDir, 'alpha', 'DESIGN.md'), 'utf8')).toBe(oldRaw);
    expect(existsSync(join(sourcesDir, 'UPSTREAM_SHA'))).toBe(false);
  });
});
