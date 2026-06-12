import { execSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export interface BundleSizeInput {
  previousFiles: number;
  currentFiles: number;
  maxGrowthPct?: number;
}

export interface BundleSizeResult {
  ok: boolean;
  growthPct: number;
  previousFiles: number;
  currentFiles: number;
}

/**
 * Compare current vs previous file counts under `sources/upstream/`
 * and decide whether the growth is within `maxGrowthPct` (default 20).
 *
 * Pure function. The CLI shim below handles git/fetching the
 * previous count.
 */
export function checkBundleSizeDelta(input: BundleSizeInput): BundleSizeResult {
  const { previousFiles, currentFiles, maxGrowthPct = 20 } = input;
  const growthPct =
    previousFiles === 0
      ? currentFiles === 0
        ? 0
        : Infinity
      : ((currentFiles - previousFiles) / previousFiles) * 100;
  return {
    ok: growthPct <= maxGrowthPct,
    growthPct,
    previousFiles,
    currentFiles,
  };
}

export function countFilesUnder(dir: string): number {
  let n = 0;
  function walk(d: string): void {
    let entries: string[];
    try {
      entries = readdirSync(d);
    } catch {
      return;
    }
    for (const e of entries) {
      const p = join(d, e);
      const s = statSync(p);
      if (s.isDirectory()) walk(p);
      else if (e !== 'NOTICE') n++;
    }
  }
  walk(dir);
  return n;
}

function previousFileCount(sourcesDir: string): number {
  try {
    const out = execSync(`git ls-tree -r --name-only HEAD~1 ${sourcesDir}`, {
      encoding: 'utf8',
    });
    return out
      .split('\n')
      .filter((l) => l.length > 0)
      .filter((l) => !l.endsWith('/NOTICE') && l !== 'NOTICE').length;
  } catch {
    return 0;
  }
}

const isDirectInvocation =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] !== undefined &&
  process.argv[1]!.endsWith('verify-bundle-size.ts');

if (isDirectInvocation) {
  const sourcesDir = 'sources/upstream/awesome-design-md';
  const previous = previousFileCount(sourcesDir);
  const current = countFilesUnder(sourcesDir);
  const r = checkBundleSizeDelta({ previousFiles: previous, currentFiles: current });
  if (!r.ok) {
    console.error(
      `Bundle size growth: ${r.previousFiles} -> ${r.currentFiles} files ` +
        `(${r.growthPct === Infinity ? 'inf' : r.growthPct.toFixed(1)}%, limit 20%).`,
    );
    process.exit(1);
  }
  console.log(
    `Bundle size OK: ${r.previousFiles} -> ${r.currentFiles} files ` +
      `(${r.growthPct.toFixed(1)}%).`,
  );
}
