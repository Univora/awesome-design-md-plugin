import { describe, it, expect, vi } from 'vitest';
import { createUpstreamAdapter } from '../../src/lib/upstream-adapter.js';

const REPO = 'VoltAgent/awesome-design-md';
const API = `https://api.github.com/repos/${REPO}`;
const RAW = `https://raw.githubusercontent.com/${REPO}/main`;

/** Encode a string the way GitHub's contents API does: base64 with embedded newlines. */
function b64(s: string): string {
  return Buffer.from(s, 'utf8').toString('base64');
}

/** Build a minimal valid DESIGN.md payload (frontmatter + body). */
function designMd(name: string, description: string): string {
  return `---\nname: ${name}\ndescription: ${description}\n---\n# ${name} body\n`;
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

describe('upstream-adapter', () => {
  it('fetchCatalog lists the tree, then fetches each DESIGN.md and returns sorted DesignMeta[]', async () => {
    const tree = [
      { name: 'zeta', path: 'zeta', type: 'dir', sha: 's1' },
      { name: 'README.md', path: 'README.md', type: 'file', sha: 's2' },
      { name: 'alpha', path: 'alpha', type: 'dir', sha: 's3' },
      { name: '_meta.json', path: '_meta.json', type: 'file', sha: 's4' },
    ];
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(tree))
      .mockResolvedValueOnce(
        jsonResponse({
          name: 'DESIGN.md',
          path: 'alpha/DESIGN.md',
          content: b64(designMd('Alpha', 'Alpha inspired design')),
          encoding: 'base64',
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          name: 'DESIGN.md',
          path: 'zeta/DESIGN.md',
          content: b64(designMd('Zeta', 'Zeta inspired design')),
          encoding: 'base64',
        }),
      );

    const adapter = createUpstreamAdapter({ fetch: fetchMock });
    const cat = await adapter.fetchCatalog();

    expect(cat.map((d) => d.slug)).toEqual(['alpha', 'zeta']);
    expect(cat[0]!.name).toBe('Alpha');
    expect(cat[0]!.description).toBe('Alpha inspired design');
    expect(cat[1]!.name).toBe('Zeta');

    // Tree call + 2 per-slug calls.
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0]![0]).toBe(`${API}/contents/`);
    expect(fetchMock.mock.calls[1]![0]).toBe(`${API}/contents/alpha/DESIGN.md`);
    expect(fetchMock.mock.calls[2]![0]).toBe(`${API}/contents/zeta/DESIGN.md`);
  });

  it('fetchFile returns the raw body from raw.githubusercontent.com', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(textResponse('hello world\n'));
    const adapter = createUpstreamAdapter({ fetch: fetchMock });

    const body = await adapter.fetchFile('alpha', 'DESIGN.md');

    expect(body).toBe('hello world\n');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![0]).toBe(`${RAW}/alpha/DESIGN.md`);
  });

  it('throws UPSTREAM_FETCH_FAILED on a 404 response', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Not Found', { status: 404 }));
    const adapter = createUpstreamAdapter({ fetch: fetchMock });

    await expect(adapter.fetchFile('does-not-exist', 'DESIGN.md')).rejects.toMatchObject({
      code: 'UPSTREAM_FETCH_FAILED',
    });
  });

  it('throws UPSTREAM_FETCH_FAILED on a rate-limit (403 with x-ratelimit-remaining=0) response', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response('rate limit exceeded', {
        status: 403,
        headers: { 'x-ratelimit-remaining': '0' },
      }),
    );
    const adapter = createUpstreamAdapter({ fetch: fetchMock });

    await expect(adapter.fetchCatalog()).rejects.toMatchObject({
      code: 'UPSTREAM_FETCH_FAILED',
    });
  });

  it('gitBlobSha1 returns the well-known empty-blob SHA1 for an empty string', () => {
    const adapter = createUpstreamAdapter();
    // git's empty blob hash, verified via `git hash-object --stdin < /dev/null`
    expect(adapter.gitBlobSha1('')).toBe('e69de29bb2d1d6434b8b29ae775ad8c2e48c5391');
  });

  it('gitBlobSha1 handles a Buffer input using byte length, not character length', () => {
    const adapter = createUpstreamAdapter();
    // Same 5 bytes the string "hello\n" contains — should hash identically.
    const strHash = adapter.gitBlobSha1('hello\n');
    const bufHash = adapter.gitBlobSha1(Buffer.from('hello\n', 'utf8'));
    expect(strHash).toBe(bufHash);
    // And it must match the git blob hash for "hello\n":
    //   printf 'hello\n' | git hash-object --stdin
    expect(strHash).toBe('ce013625030ba8dba906f756967f9e9ca394464a');
  });
});
