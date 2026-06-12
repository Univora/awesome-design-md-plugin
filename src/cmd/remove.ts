import { uninstall } from '../lib/file-manager.js';
import { readProject } from '../lib/state-store.js';
import type { DesignSlug } from '../lib/types.js';

export interface RemoveOptions {
  projectRoot: string;
  slug: string;
  stdout?: (s: string) => void;
}

function outFn(stdout: (s: string) => void): (s: string) => void {
  return (line: string): void => {
    stdout(line + '\n');
  };
}

function notFound(slug: string): Error & { code: 'DESIGN_NOT_FOUND' } {
  const e = new Error(`Design not installed: ${slug}`) as Error & { code: 'DESIGN_NOT_FOUND' };
  e.code = 'DESIGN_NOT_FOUND';
  return e;
}

export async function runRemove(opts: RemoveOptions): Promise<{ removed: DesignSlug }> {
  const stdout = outFn(opts.stdout ?? ((s) => process.stdout.write(s)));

  // Fail fast if not installed, so the caller gets a clear error before
  // the file-manager hook runs and would surface the same code through
  // a less obvious stack.
  const state = readProject(opts.projectRoot);
  if (!state.installedDesigns.some((d) => d.slug === opts.slug)) {
    throw notFound(opts.slug);
  }

  uninstall(opts.projectRoot, opts.slug as DesignSlug);
  stdout(`Removed ${opts.slug}.`);
  return { removed: opts.slug as DesignSlug };
}
