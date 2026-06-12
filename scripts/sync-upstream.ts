import { sync } from '../src/lib/sync-engine.js';
import { buildCatalog, writeCatalog } from '../src/lib/catalog.js';
import { ensureNotice } from '../src/lib/attribution.js';
import { join } from 'node:path';

const sourcesDir = join(process.cwd(), 'sources/upstream/awesome-design-md');

const report = await sync({
  sourcesDir,
  offline: !process.env.GITHUB_TOKEN && process.env.SYNC_OFFLINE !== '0',
});

ensureNotice(sourcesDir);
const meta = buildCatalog(sourcesDir);
writeCatalog(meta, join(sourcesDir, 'catalog.json'));

const summary = {
  status: report.status,
  added: report.added.length,
  updated: report.updated.length,
  removed: report.removed.length,
  errors: report.errors.length,
};
console.log(JSON.stringify(summary, null, 2));
if (report.errors.length > 0) {
  for (const e of report.errors) console.error(`  - ${e.slug ?? '(catalog)'}: ${e.message}`);
}

if (report.status === 'error') process.exit(1);
if (
  report.status === 'partial' &&
  report.errors.length > 0 &&
  report.added.length === 0 &&
  report.updated.length === 0
) {
  process.exit(2);
}
