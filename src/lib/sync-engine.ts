import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createUpstreamAdapter } from './upstream-adapter.js';
import { ensureNotice } from './attribution.js';
import type { DesignMeta, DesignSlug } from './types.js';

export type SyncStatus = 'ok' | 'offline' | 'partial' | 'error';

export interface SyncReport {
  status: SyncStatus;
  added: string[];
  updated: string[];
  removed: string[];
  errors: Array<{ slug?: string; message: string }>;
}

export interface SyncOptions {
  sourcesDir: string;
  offline: boolean;
  token?: string;
  fetch?: typeof fetch;
}

interface MetaOverlayEntry {
  category: string;
  tags: string[];
}

type MetaOverlay = Record<string, MetaOverlayEntry>;

function loadMetaOverlay(sourcesDir: string): MetaOverlay {
  const metaPath = join(sourcesDir, '_meta.json');
  if (!existsSync(metaPath)) return {};
  try {
    const raw = JSON.parse(readFileSync(metaPath, 'utf8')) as Record<string, unknown>;
    const out: MetaOverlay = {};
    for (const [slug, entry] of Object.entries(raw)) {
      if (slug.startsWith('_')) continue;
      const e = entry as { category?: unknown; tags?: unknown };
      out[slug] = {
        category: typeof e.category === 'string' ? e.category : 'other',
        tags: Array.isArray(e.tags)
          ? e.tags.filter((t): t is string => typeof t === 'string')
          : [],
      };
    }
    return out;
  } catch {
    return {};
  }
}

function writeNotice(sourcesDir: string, slug: string): void {
  const noticePath = join(sourcesDir, slug, 'NOTICE');
  if (existsSync(noticePath)) return;
  const body = `awesome-design-md design: ${slug}\nSource: https://github.com/VoltAgent/awesome-design-md\nLicense: MIT (upstream)\nThis NOTICE is auto-generated. See ../NOTICE for project-level attribution.\n`;
  writeFileSync(noticePath, body);
}

function loadPreviousCatalog(sourcesDir: string): DesignMeta[] {
  const path = join(sourcesDir, 'catalog.json');
  if (!existsSync(path)) return [];
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as DesignMeta[];
  } catch {
    return [];
  }
}

function diffCatalog(
  previous: DesignMeta[],
  fetched: DesignMeta[],
): { added: string[]; updated: string[]; removed: string[] } {
  const prevBySlug = new Map(previous.map((d) => [d.slug as string, d]));
  const nextBySlug = new Map(fetched.map((d) => [d.slug as string, d]));
  const added: string[] = [];
  const updated: string[] = [];
  for (const next of fetched) {
    const slug = next.slug as string;
    const prev = prevBySlug.get(slug);
    if (!prev) {
      added.push(slug);
    } else if (prev.sha256 !== next.sha256) {
      updated.push(slug);
    }
  }
  const removed: string[] = [];
  for (const prev of previous) {
    const slug = prev.slug as string;
    if (!nextBySlug.has(slug)) removed.push(slug);
  }
  return { added, updated, removed };
}

function isFetchErrorCode(err: unknown, code: string): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === code
  );
}

export async function sync(opts: SyncOptions): Promise<SyncReport> {
  const { sourcesDir, offline, token, fetch: fetchFn } = opts;

  if (offline) {
    const previous = loadPreviousCatalog(sourcesDir);
    if (previous.length === 0) {
      return {
        status: 'offline',
        added: [],
        updated: [],
        removed: [],
        errors: [{ message: 'OFFLINE_NO_CACHE' }],
      };
    }
    return { status: 'offline', added: [], updated: [], removed: [], errors: [] };
  }

  const adapter = createUpstreamAdapter({ fetch: fetchFn, token });
  const overlay = loadMetaOverlay(sourcesDir);

  let fetchedSkeleton: DesignMeta[];
  try {
    fetchedSkeleton = await adapter.fetchCatalog();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      status: 'partial',
      added: [],
      updated: [],
      removed: [],
      errors: [{ message }],
    };
  }

  const fetched: DesignMeta[] = [];
  const errors: Array<{ slug?: string; message: string }> = [];

  for (const meta of fetchedSkeleton) {
    const slug = meta.slug as string;
    try {
      const body = await adapter.fetchFile(slug, 'DESIGN.md');
      const sha256 = createHash('sha256').update(body, 'utf8').digest('hex');
      const overlayEntry = overlay[slug] ?? { category: 'other', tags: [] };
      const designDir = join(sourcesDir, slug);
      if (!existsSync(designDir)) mkdirSync(designDir, { recursive: true });
      writeFileSync(join(designDir, 'DESIGN.md'), body);
      const designPath = join(designDir, 'DESIGN.md');
      fetched.push({
        slug: slug as DesignSlug,
        name: meta.name,
        description: meta.description,
        category: overlayEntry.category,
        tags: overlayEntry.tags,
        sourcePath: designPath,
        sha256,
      });
    } catch (err: unknown) {
      if (isFetchErrorCode(err, 'UPSTREAM_FETCH_FAILED')) {
        errors.push({ slug, message: err instanceof Error ? err.message : String(err) });
        continue;
      }
      // Non-network errors are still surfaced, but they should not block the whole sync.
      errors.push({ slug, message: err instanceof Error ? err.message : String(err) });
    }
  }

  const previous = loadPreviousCatalog(sourcesDir);
  const { added, updated, removed } = diffCatalog(previous, fetched);

  // Spec: "listed but local kept" — for removed slugs we do NOT delete
  // local files, and we do NOT add them to the new catalog. The
  // downstream catalog reflects only what upstream currently ships.
  const status: SyncStatus = errors.length > 0 ? 'partial' : 'ok';
  const report: SyncReport = { status, added, updated, removed, errors };

  if (fetched.length > 0) {
    // Persist the new catalog only when at least one entry was successfully
    // fetched. If every slug failed, leave the existing snapshot untouched.
    const catalogJson = JSON.stringify(fetched, null, 2) + '\n';
    writeFileSync(join(sourcesDir, 'catalog.json'), catalogJson);
    const upstreamSha = adapter.gitBlobSha1(catalogJson);
    writeFileSync(join(sourcesDir, 'UPSTREAM_SHA'), upstreamSha + '\n');
    ensureNotice(sourcesDir);
  }

  return report;
}
