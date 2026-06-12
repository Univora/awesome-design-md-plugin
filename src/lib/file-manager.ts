import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  rmSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { readProject, writeProject } from './state-store.js';
import type { DesignMeta, DesignSlug, ProjectState } from './types.js';

const DESIGN_MD_SUBDIR = 'design-md';
const AGENTS_FILE = 'AGENTS.md';

interface InstallOptions {
  force?: boolean;
}

function installedPath(projectRoot: string): string {
  return join(projectRoot, DESIGN_MD_SUBDIR);
}

function designDir(projectRoot: string, slug: string): string {
  return join(installedPath(projectRoot), slug);
}

function sha256OfFile(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function isInstalled(state: ProjectState, slug: string): boolean {
  return state.installedDesigns.some((d) => d.slug === slug);
}

function readSourceFileOrUndefined(path: string): string | undefined {
  if (!existsSync(path)) return undefined;
  return readFileSync(path, 'utf8');
}

function readSourceDesignOrThrow(slug: string, path: string): string {
  if (!existsSync(path)) {
    const e = new Error(
      `Source DESIGN.md not found for ${slug} at ${path}`,
    ) as Error & { code: 'DESIGN_NOT_FOUND' };
    e.code = 'DESIGN_NOT_FOUND';
    throw e;
  }
  return readFileSync(path, 'utf8');
}

function writeInstalledFile(filePath: string, contents: string): void {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, contents);
}

function buildNotice(meta: DesignMeta): string {
  return `awesome-design-md design: ${meta.slug}
Source: https://github.com/VoltAgent/awesome-design-md
Upstream file: ${meta.sourcePath}
License: MIT (upstream)
This NOTICE is auto-generated. See ../NOTICE for project-level attribution.
`;
}

function buildAgentsSection(meta: DesignMeta, installedAt: string): string {
  return `\n## design-md: ${meta.slug}\n\nInstalled ${installedAt} from ${meta.sourcePath}\n`;
}

function appendAgentsSection(projectRoot: string, section: string): void {
  const agentsPath = join(projectRoot, AGENTS_FILE);
  if (!existsSync(agentsPath)) return;
  const existing = readFileSync(agentsPath, 'utf8');
  writeFileSync(agentsPath, existing + section);
}

function removeAgentsSection(projectRoot: string, slug: string): void {
  const agentsPath = join(projectRoot, AGENTS_FILE);
  if (!existsSync(agentsPath)) return;
  const text = readFileSync(agentsPath, 'utf8');
  // Strip a section that starts with `## design-md: <slug>` and runs to
  // the next `## ` heading or end-of-file.
  const heading = `## design-md: ${slug}`;
  const start = text.indexOf(heading);
  if (start < 0) return;
  const after = start + heading.length;
  const nextHeading = text.indexOf('\n## ', after);
  const end = nextHeading < 0 ? text.length : nextHeading + 1; // keep the leading "\n"
  const stripped = text.slice(0, start) + text.slice(end);
  writeFileSync(agentsPath, stripped);
}

function assertLocalClean(
  projectRoot: string,
  slug: string,
  expectedSha: string,
): void {
  const localPath = join(designDir(projectRoot, slug), 'DESIGN.md');
  if (!existsSync(localPath)) {
    // Already gone; nothing to compare.
    return;
  }
  const actual = sha256OfFile(localPath);
  if (actual !== expectedSha) {
    const e = new Error(
      `Local copy of ${slug} has been edited (sha256 mismatch). Refusing to overwrite.`,
    ) as Error & { code: 'LOCAL_EDITED' };
    e.code = 'LOCAL_EDITED';
    throw e;
  }
}

/**
 * Install a design into the project.
 *
 * Copies DESIGN.md (and tokens.css / preview.html when present in
 * sources) from `<sourcesDir>/<slug>/` into
 * `<projectRoot>/design-md/<slug>/`, writes a per-design NOTICE,
 * records the install in `<projectRoot>/.design-md/state.json`, and
 * appends a section to the project's AGENTS.md if one exists.
 *
 * Throws `{ code: 'INSTALL_CONFLICT' }` if the design is already
 * installed and `opts.force` is not true.
 */
export function install(
  projectRoot: string,
  meta: DesignMeta,
  sourcesDir: string,
  opts: InstallOptions = {},
): void {
  const state = readProject(projectRoot);
  const slug = String(meta.slug);
  if (isInstalled(state, slug) && !opts.force) {
    const e = new Error(
      `Design ${slug} is already installed. Pass { force: true } to overwrite.`,
    ) as Error & { code: 'INSTALL_CONFLICT' };
    e.code = 'INSTALL_CONFLICT';
    throw e;
  }

  // If we're overwriting, refuse if the local copy has been edited.
  if (isInstalled(state, slug) && opts.force) {
    const existing = state.installedDesigns.find((d) => d.slug === slug)!;
    assertLocalClean(projectRoot, slug, existing.sourceSha256);
  }

  // Copy files.
  const sourceDesignDir = join(sourcesDir, slug);
  const destDesignDir = designDir(projectRoot, slug);
  mkdirSync(destDesignDir, { recursive: true });

  const designMdSrc = join(sourceDesignDir, 'DESIGN.md');
  const designMdDest = join(destDesignDir, 'DESIGN.md');
  const designBody = readSourceDesignOrThrow(slug, designMdSrc);
  writeInstalledFile(designMdDest, designBody);

  for (const name of ['tokens.css', 'preview.html']) {
    const src = join(sourceDesignDir, name);
    const contents = readSourceFileOrUndefined(src);
    if (contents !== undefined) {
      writeInstalledFile(join(destDesignDir, name), contents);
    } else {
      // Make sure we don't leave a stale file from a previous install.
      const stale = join(destDesignDir, name);
      if (existsSync(stale)) rmSync(stale);
    }
  }

  // NOTICE.
  writeInstalledFile(join(destDesignDir, 'NOTICE'), buildNotice(meta));

  // State.
  const installedAt = new Date().toISOString();
  const remaining = state.installedDesigns.filter((d) => d.slug !== slug);
  const next: ProjectState = {
    ...state,
    installedDesigns: [
      ...remaining,
      {
        slug: meta.slug,
        name: meta.name,
        installedAt,
        sourceSha256: meta.sha256,
        path: `${DESIGN_MD_SUBDIR}/`,
      },
    ],
  };
  writeProject(projectRoot, next);

  // AGENTS.md (append only if file exists).
  appendAgentsSection(projectRoot, buildAgentsSection(meta, installedAt));
}

/**
 * Switch to a different design: uninstall any currently-installed
 * design(s) and install the new one.
 *
 * Refuses with `{ code: 'LOCAL_EDITED' }` if any installed design's
 * local DESIGN.md has been edited since install.
 */
export function switchTo(
  projectRoot: string,
  newDesign: DesignMeta,
  sourcesDir: string,
): void {
  const state = readProject(projectRoot);
  for (const entry of state.installedDesigns) {
    assertLocalClean(projectRoot, String(entry.slug), entry.sourceSha256);
  }
  for (const entry of [...state.installedDesigns]) {
    uninstall(projectRoot, entry.slug);
  }
  install(projectRoot, newDesign, sourcesDir);
}

/**
 * Remove a design from the project.
 *
 * Deletes `<projectRoot>/design-md/<slug>/`, removes the entry from
 * project state, and strips the corresponding section from AGENTS.md.
 *
 * Refuses with `{ code: 'LOCAL_EDITED' }` if the installed local copy
 * has been edited since install.
 */
export function uninstall(projectRoot: string, slug: DesignSlug): void {
  const state = readProject(projectRoot);
  const slugStr = String(slug);
  const entry = state.installedDesigns.find((d) => d.slug === slug);
  if (!entry) {
    const e = new Error(
      `Design ${slugStr} is not installed.`,
    ) as Error & { code: 'DESIGN_NOT_FOUND' };
    e.code = 'DESIGN_NOT_FOUND';
    throw e;
  }
  assertLocalClean(projectRoot, slugStr, entry.sourceSha256);

  const dir = designDir(projectRoot, slugStr);
  if (existsSync(dir)) {
    rmSync(dir, { recursive: true, force: true });
  }

  const next: ProjectState = {
    ...state,
    installedDesigns: state.installedDesigns.filter((d) => d.slug !== slug),
  };
  writeProject(projectRoot, next);

  removeAgentsSection(projectRoot, slugStr);
}
