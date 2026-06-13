import { join } from 'node:path';
import { install } from '../lib/file-manager.js';
import { recommend } from '../lib/recommender.js';
import { readGlobal, writeGlobal, readProject } from '../lib/state-store.js';
import { loadCatalog } from '../lib/catalog.js';
import type { DesignMeta, DesignSlug, ProjectContext, UserPreferences } from '../lib/types.js';

export interface ApplyOptions {
  projectRoot: string;
  sourcesDir: string;
  ctx: ProjectContext;
  confirm?: (top: DesignMeta[]) => Promise<boolean>;
  globalPath?: string;
  prefsOverride?: UserPreferences;
  stdout?: (s: string) => void;
  stderr?: (s: string) => void;
}

function outFn(stdout: (s: string) => void): (s: string) => void {
  return (line: string): void => {
    stdout(line + '\n');
  };
}

function errFn(stderr: (s: string) => void): (s: string) => void {
  return (line: string): void => {
    stderr(line + '\n');
  };
}

function nextStepsLine(slug: DesignSlug): string {
  return `Next: open design-md/${slug}/preview.html in a browser. Tell Claude what to build next.`;
}

export async function runApply(
  opts: ApplyOptions,
): Promise<{ installed: DesignMeta | null; top: DesignMeta[] }> {
  const stdout = outFn(opts.stdout ?? ((s) => process.stdout.write(s)));
  const stderr = errFn(opts.stderr ?? ((s) => process.stderr.write(s)));
  const confirm = opts.confirm ?? (async () => true);

  const catalog = loadCatalog(join(opts.sourcesDir, 'catalog.json'));
  if (catalog.length === 0) {
    stderr('No designs available. Run `pnpm sync` first.');
    return { installed: null, top: [] };
  }

  const prefs = opts.prefsOverride ?? readGlobal(opts.globalPath);
  const top = recommend(opts.ctx, prefs, catalog, 4);
  if (top.length === 0) {
    stderr('Recommender returned no candidates.');
    return { installed: null, top: [] };
  }

  const primary = top[0]!;
  stdout(`Recommended: ${primary.name}  (${primary.slug})`);
  if (primary.description) {
    stdout(`  ${primary.description}`);
  }
  if (top.length > 1) {
    const alts = top
      .slice(1)
      .map((d) => `${d.slug} (${d.name})`)
      .join(', ');
    stdout(`Alternatives: ${alts}`);
  }

  const ok = await confirm(top);
  if (!ok) {
    stdout('Cancelled. No files were written.');
    return { installed: null, top };
  }

  // Apply is a first-time install. If a design is already present, refuse
  // so the user picks `switch` explicitly. Mirrors spec §7.4.
  const existing = readProject(opts.projectRoot);
  if (existing.installedDesigns.length > 0) {
    const e = new Error(
      `Project already has a design installed (${existing.installedDesigns[0]!.slug}). ` +
        'Use the switch command to replace it.',
    ) as Error & { code: 'INSTALL_CONFLICT' };
    e.code = 'INSTALL_CONFLICT';
    throw e;
  }

  install(opts.projectRoot, primary, opts.sourcesDir);

  // Persist global preferences (capped recent list, default slug).
  const recent = (prefs.recentSlugs ?? []).filter((s) => s !== primary.slug);
  recent.unshift(primary.slug);
  const nextPrefs: UserPreferences = {
    ...prefs,
    recentSlugs: recent.slice(0, 8) as DesignSlug[],
    defaultSlug: primary.slug,
  };
  writeGlobal(nextPrefs, opts.globalPath);

  stdout(`Installed ${primary.name}.`);
  stdout(nextStepsLine(primary.slug));
  return { installed: primary, top };
}
