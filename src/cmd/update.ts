import { join } from 'node:path';
import { sync, type SyncReport } from '../lib/sync-engine.js';
import { buildCatalog, writeCatalog } from '../lib/catalog.js';
import { ensureNotice } from '../lib/attribution.js';

export interface UpdateOptions {
  sourcesDir: string;
  token?: string;
  offline?: boolean;
  fetch?: typeof fetch;
  stdout?: (s: string) => void;
}

function outFn(stdout: (s: string) => void): (s: string) => void {
  return (line: string): void => {
    stdout(line + '\n');
  };
}

function printReport(report: SyncReport, stdout: (s: string) => void): void {
  const say = outFn(stdout);
  say(`Sync status: ${report.status}`);
  if (report.added.length > 0) say(`  added:   ${report.added.join(', ')}`);
  if (report.updated.length > 0) say(`  updated: ${report.updated.join(', ')}`);
  if (report.removed.length > 0) {
    say(`  removed: ${report.removed.join(', ')} (kept locally)`);
  }
  if (report.errors.length > 0) {
    for (const e of report.errors) {
      say(`  error:   ${e.slug ? `${e.slug}: ` : ''}${e.message}`);
    }
  }
}

export async function runUpdate(opts: UpdateOptions): Promise<SyncReport> {
  const stdout = opts.stdout ?? ((s) => process.stdout.write(s));
  const say = outFn(stdout);

  const report = await sync({
    sourcesDir: opts.sourcesDir,
    offline: opts.offline ?? false,
    token: opts.token,
    fetch: opts.fetch,
  });

  // On a successful online sync, rebuild the local catalog snapshot and
  // refresh NOTICE files. Offline runs don't write new files.
  if (report.status === 'ok' || report.status === 'partial') {
    const fresh = buildCatalog(opts.sourcesDir);
    writeCatalog(fresh, join(opts.sourcesDir, 'catalog.json'));
    ensureNotice(opts.sourcesDir);
  }

  printReport(report, stdout);
  return report;
}
