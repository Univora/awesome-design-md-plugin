import { createHash } from 'node:crypto';
import { parseFrontmatter } from './frontmatter.js';
import type { DesignMeta, DesignSlug, ErrorCode } from './types.js';

export interface UpstreamAdapter {
  fetchCatalog(): Promise<DesignMeta[]>;
  fetchFile(slug: string, path: string): Promise<string>;
  gitBlobSha1(content: string | Buffer): string;
}

export interface UpstreamAdapterOptions {
  fetch?: typeof fetch;
  token?: string;
}

const REPO = 'VoltAgent/awesome-design-md';
const BRANCH = 'main';
const API_ROOT = `https://api.github.com/repos/${REPO}`;
const RAW_ROOT = `https://raw.githubusercontent.com/${REPO}/${BRANCH}`;

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

function resolveFetch(injected?: typeof fetch): FetchFn {
  if (injected) return injected as unknown as FetchFn;
  // The global `fetch` is available on Node 20+. We deliberately don't
  // import node-fetch or any extra dependency.
  return ((...args: Parameters<typeof fetch>) =>
    (globalThis as { fetch: typeof fetch }).fetch(...args)) as unknown as FetchFn;
}

function resolveToken(provided?: string): string | undefined {
  return provided ?? process.env.GITHUB_TOKEN;
}

async function ghFetch(
  fetchFn: FetchFn,
  url: string,
  token: string | undefined,
): Promise<Response> {
  const headers: Record<string, string> = {
    accept: 'application/vnd.github+json',
  };
  if (token) headers.authorization = `Bearer ${token}`;
  return fetchFn(url, { headers });
}

function fail(status: number, url: string, message: string): Error & { code: ErrorCode } {
  const err = new Error(`Upstream fetch failed (${status}) for ${url}: ${message}`) as Error & {
    code: ErrorCode;
  };
  err.code = 'UPSTREAM_FETCH_FAILED';
  return err;
}

interface GhContentEntry {
  name: string;
  path: string;
  type: 'file' | 'dir' | 'symlink' | 'submodule';
  sha: string;
  size?: number;
  content?: string;
  encoding?: string;
}

export function createUpstreamAdapter(opts: UpstreamAdapterOptions = {}): UpstreamAdapter {
  const fetchFn = resolveFetch(opts.fetch);
  const token = resolveToken(opts.token);

  async function fetchCatalog(): Promise<DesignMeta[]> {
    const treeUrl = `${API_ROOT}/contents/`;
    const treeRes = await ghFetch(fetchFn, treeUrl, token);
    if (!treeRes.ok) {
      throw fail(treeRes.status, treeUrl, await safeText(treeRes));
    }
    const tree = (await treeRes.json()) as GhContentEntry[];
    const slugs = tree
      .filter((e) => e.type === 'dir' && !e.name.startsWith('_') && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();

    const out: DesignMeta[] = [];
    for (const slug of slugs) {
      const fileUrl = `${API_ROOT}/contents/${encodeURIComponent(slug)}/DESIGN.md`;
      const res = await ghFetch(fetchFn, fileUrl, token);
      if (!res.ok) {
        // Skip entries without a DESIGN.md rather than failing the whole
        // catalog — the sync engine can decide whether to flag drift.
        continue;
      }
      const entry = (await res.json()) as GhContentEntry;
      if (!entry.content) continue;
      const decoded = Buffer.from(entry.content, 'base64').toString('utf8');
      const { meta } = parseFrontmatter(decoded);
      const name = typeof meta.name === 'string' ? meta.name.trim() : '';
      if (!name) continue;
      const description = typeof meta.description === 'string' ? meta.description : '';
      out.push({
        slug: slug as DesignSlug,
        name,
        description,
        // The catalog built from the bundled snapshot has category/tags
        // pulled from _meta.json; the fresh-fetch path doesn't have that
        // and downstream consumers (sync-engine) are expected to overlay
        // it. Default here keeps the shape consistent.
        category: 'other',
        tags: [],
        // No local file path on the fresh-fetch path; the sync engine
        // writes DESIGN.md to disk and patches sourcePath before saving.
        sourcePath: '',
        sha256: '',
      });
    }
    return out;
  }

  async function fetchFile(slug: string, path: string): Promise<string> {
    const url = `${RAW_ROOT}/${encodeURIComponent(slug)}/${path}`;
    const res = await ghFetch(fetchFn, url, token);
    if (!res.ok) {
      throw fail(res.status, url, await safeText(res));
    }
    return res.text();
  }

  function gitBlobSha1(content: string | Buffer): string {
    // git blob format: "blob <size>\0<content>" where <size> is the byte
    // length of the content. Using Buffer.byteLength on a string gives the
    // byte length, while a Buffer already holds raw bytes.
    const size = typeof content === 'string' ? Buffer.byteLength(content, 'utf8') : content.length;
    const header = Buffer.from(`blob ${size}\0`, 'utf8');
    const body = typeof content === 'string' ? Buffer.from(content, 'utf8') : content;
    return createHash('sha1')
      .update(Buffer.concat([header, body]))
      .digest('hex');
  }

  return { fetchCatalog, fetchFile, gitBlobSha1 };
}

async function safeText(res: Response): Promise<string> {
  try {
    return (await res.text()).slice(0, 200);
  } catch {
    return '';
  }
}
