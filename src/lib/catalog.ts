import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { parseFrontmatter } from './frontmatter.js';
import type { DesignMeta, DesignSlug } from './types.js';

type MetaOverlay = Record<string, { category: string; tags: string[] }>;

export function loadMetaOverlay(sourcesDir: string): MetaOverlay {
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
  } catch (err) {
    console.warn(`[catalog] failed to parse ${metaPath}; falling back to empty overlay:`, err);
    return {};
  }
}

export function buildCatalog(sourcesDir: string): DesignMeta[] {
  const out: DesignMeta[] = [];
  if (!existsSync(sourcesDir)) return out;
  const overlay = loadMetaOverlay(sourcesDir);
  for (const entry of readdirSync(sourcesDir).sort()) {
    const full = join(sourcesDir, entry);
    if (!statSync(full).isDirectory()) continue;
    if (entry.startsWith('.')) continue;
    const designPath = join(full, 'DESIGN.md');
    if (!existsSync(designPath)) continue;
    const raw = readFileSync(designPath, 'utf8');
    const { meta, body } = parseFrontmatter(raw);
    let name = typeof meta.name === 'string' ? meta.name.trim() : '';
    if (!name) {
      // Fallback: pull from the first H1 in the body. Some upstream
      // designs (tesla, spotify, mastercard, ...) ship without a
      // frontmatter block, just `# Design System Inspired by <Name>`.
      const h1 = /^#\s+(.+?)\s*$/m.exec(body);
      if (h1) name = h1[1]!.trim();
    }
    if (!name) continue;
    const sha256 = createHash('sha256').update(raw).digest('hex');
    const overlayEntry = overlay[entry] ?? { category: 'other', tags: [] };
    out.push({
      slug: entry as DesignSlug,
      name,
      description: typeof meta.description === 'string' ? meta.description : '',
      category: overlayEntry.category,
      tags: overlayEntry.tags,
      sourcePath: designPath,
      sha256,
    });
  }
  return out;
}

export function writeCatalog(meta: DesignMeta[], snapshotPath: string): void {
  writeFileSync(snapshotPath, JSON.stringify(meta, null, 2) + '\n');
}

export function loadCatalog(snapshotPath: string): DesignMeta[] {
  if (!existsSync(snapshotPath)) return [];
  try {
    return JSON.parse(readFileSync(snapshotPath, 'utf8')) as DesignMeta[];
  } catch (err) {
    const e = new Error(
      `Failed to parse catalog snapshot at ${snapshotPath}: ${(err as Error).message}`,
    ) as Error & { code: 'STATE_CORRUPT'; cause: unknown };
    e.code = 'STATE_CORRUPT';
    e.cause = err;
    throw e;
  }
}
