import { statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export interface FreshnessResult {
  ok: boolean;
  ageDays: number;
  missing?: boolean;
}

/**
 * Check whether `shaPath` (an UPSTREAM_SHA file) was modified within
 * `thresholdDays`. Returns a structured result so callers (tests and
 * the CLI shim below) can decide what to do.
 *
 * - Missing file → `{ ok: false, ageDays: 0, missing: true }`
 * - File present and young → `{ ok: true, ageDays: <days since mtime> }`
 * - File present and stale → `{ ok: false, ageDays: <days since mtime> }`
 */
export function checkUpstreamFresh(shaPath: string, thresholdDays: number = 21): FreshnessResult {
  if (!existsSync(shaPath)) {
    return { ok: false, ageDays: 0, missing: true };
  }
  const mtime = statSync(shaPath).mtimeMs;
  const ageDays = (Date.now() - mtime) / 86400_000;
  return { ok: ageDays <= thresholdDays, ageDays };
}

const isDirectInvocation =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] !== undefined &&
  process.argv[1]!.endsWith('verify-upstream-fresh.ts');

if (isDirectInvocation) {
  const shaPath = join(process.cwd(), 'sources/upstream/awesome-design-md/UPSTREAM_SHA');
  const r = checkUpstreamFresh(shaPath);
  if (r.missing) {
    console.error('UPSTREAM_SHA not found at', shaPath);
    process.exit(2);
  }
  if (!r.ok) {
    console.error(
      `Upstream is stale: UPSTREAM_SHA is ${r.ageDays.toFixed(1)} days old (limit 21). Run \`pnpm sync\`.`,
    );
    process.exit(1);
  }
  console.log(`Upstream fresh (${r.ageDays.toFixed(1)} days).`);
}
