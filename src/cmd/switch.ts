import { install, uninstall } from '../lib/file-manager.js';
import { loadCatalog } from '../lib/catalog.js';
import { readProject } from '../lib/state-store.js';
import { join } from 'node:path';
import type { DesignMeta, DesignSlug } from '../lib/types.js';

export interface SwitchOptions {
  projectRoot: string;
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

function notFound(slug: string): Error & { code: 'DESIGN_NOT_FOUND' } {
  const e = new Error(`Design not found: ${slug}`) as Error & { code: 'DESIGN_NOT_FOUND' };
  e.code = 'DESIGN_NOT_FOUND';
  return e;
}

export async function runSwitch(
  opts: SwitchOptions,
): Promise<{ from: DesignSlug; to: DesignMeta }> {
  const stdout = outFn(opts.stdout ?? ((s) => process.stdout.write(s)));

  const catalog = loadCatalog(join(opts.sourcesDir, 'catalog.json'));
  const target = catalog.find((d) => d.slug === opts.slug);
  if (!target) {
    throw notFound(opts.slug);
  }

  const state = readProject(opts.projectRoot);
  const current = state.installedDesigns[0];
  if (!current) {
    const e = new Error('No design is currently installed; use the add command first.') as Error & {
      code: 'DESIGN_NOT_FOUND';
    };
    e.code = 'DESIGN_NOT_FOUND';
    throw e;
  }
  const from = current.slug;

  // No-op only when the *installed bytes* already match the upstream
  // sha256 for this slug. A sha256 mismatch (e.g. after `update`) means
  // the local DESIGN.md is stale and we should refresh.
  if (from === target.slug && current.sourceSha256 === target.sha256) {
    stdout(`Already using ${from}. No changes.`);
    return { from, to: target };
  }

  // Uninstall current (with LOCAL_EDITED detection), then install new.
  // install(force:true) is needed so it doesn't trip the same-name
  // INSTALL_CONFLICT guard, but we already cleared the slot.
  uninstall(opts.projectRoot, from);
  install(opts.projectRoot, target, opts.sourcesDir, { force: true });

  stdout(`Switched from ${from} -> ${target.slug}.`);
  return { from, to: target };
}
