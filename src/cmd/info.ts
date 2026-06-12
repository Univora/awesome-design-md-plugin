import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadCatalog } from '../lib/catalog.js';
import { parseFrontmatter } from '../lib/schema.js';
import { tokensToCssVars } from '../lib/derive.js';
import type { DesignMeta } from '../lib/types.js';

export interface InfoOptions {
  sourcesDir: string;
  slug: string;
  stdout?: (s: string) => void;
  stderr?: (s: string) => void;
}

function outFn(stdout: (s: string) => void): (s: string) => void {
  return (line: string): void => {
    stdout(line + '\n');
  };
}

function makeNotFound(slug: string): Error & { code: 'DESIGN_NOT_FOUND' } {
  const e = new Error(`Design not found: ${slug}`) as Error & { code: 'DESIGN_NOT_FOUND' };
  e.code = 'DESIGN_NOT_FOUND';
  return e;
}

export async function runInfo(opts: InfoOptions): Promise<void> {
  const stdout = outFn(opts.stdout ?? ((s) => process.stdout.write(s)));
  const catalogPath = join(opts.sourcesDir, 'catalog.json');
  const catalog = loadCatalog(catalogPath);
  const entry: DesignMeta | undefined = catalog.find((d) => d.slug === opts.slug);
  if (!entry) {
    throw makeNotFound(opts.slug);
  }

  stdout(`# ${entry.name}`);
  stdout('');
  stdout(`slug:        ${entry.slug}`);
  stdout(`category:    ${entry.category}`);
  stdout(`tags:        ${entry.tags.length > 0 ? entry.tags.join(', ') : '(none)'}`);
  if (entry.description) {
    stdout(`description: ${entry.description}`);
  }
  stdout(`source:      ${entry.sourcePath}`);
  stdout(`sha256:      ${entry.sha256}`);
  stdout('');

  if (!existsSync(entry.sourcePath)) {
    stdout('(source DESIGN.md not found on disk; tokens cannot be derived)');
    return;
  }

  const raw = readFileSync(entry.sourcePath, 'utf8');
  const { meta } = parseFrontmatter(raw);
  const vars = tokensToCssVars(meta as Record<string, unknown>);
  const varKeys = Object.keys(vars);
  stdout(`## Frontmatter (${Object.keys(meta).length} keys)`);
  for (const k of Object.keys(meta)) {
    const v = (meta as Record<string, unknown>)[k];
    const summary =
      typeof v === 'object' && v !== null
        ? `(${Array.isArray(v) ? 'array' : 'object'})`
        : String(v);
    stdout(`  ${k}: ${summary}`);
  }
  stdout('');
  stdout(`## CSS Variables (${varKeys.length})`);
  if (varKeys.length === 0) {
    stdout('  (none)');
  } else {
    for (const k of varKeys) {
      stdout(`  ${k}: ${vars[k]}`);
    }
  }
}
