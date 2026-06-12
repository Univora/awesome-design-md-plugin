import { join } from 'node:path';
import { loadCatalog } from '../lib/catalog.js';
import type { DesignMeta } from '../lib/types.js';

export interface ListOptions {
  sourcesDir: string;
  stdout?: (s: string) => void;
  stderr?: (s: string) => void;
}

const out =
  (stdout: (s: string) => void) =>
  (line = ''): void => {
    stdout(line + '\n');
  };

const err =
  (stderr: (s: string) => void) =>
  (line: string): void => {
    stderr(line + '\n');
  };

function formatDesign(d: DesignMeta): string {
  const tagStr = d.tags.length > 0 ? `  [${d.tags.join(', ')}]` : '';
  const desc = d.description ? `\n    ${d.description}` : '';
  return `  - ${d.slug}  (${d.category}) — ${d.name}${tagStr}${desc}`;
}

export async function runList(opts: ListOptions): Promise<{ count: number }> {
  const stdout = out(opts.stdout ?? ((s) => process.stdout.write(s)));
  const stderr = err(opts.stderr ?? ((s) => process.stderr.write(s)));

  const catalogPath = join(opts.sourcesDir, 'catalog.json');
  const catalog = loadCatalog(catalogPath);

  if (catalog.length === 0) {
    stderr('No designs found. Run `pnpm sync` to fetch upstream designs.');
    return { count: 0 };
  }

  stdout(`Available designs (${catalog.length}):`);
  for (const d of catalog) {
    stdout(formatDesign(d));
  }
  return { count: catalog.length };
}
