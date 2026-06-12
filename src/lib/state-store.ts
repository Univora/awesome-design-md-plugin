import {
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
  mkdirSync,
} from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { randomBytes } from 'node:crypto';
import type { ProjectState, UserPreferences } from './types.js';

const PROJECT_DIR = '.design-md';
const PROJECT_STATE_FILE = 'state.json';
const GLOBAL_CONFIG_DIR = '.config/awesome-design-md';

function defaultGlobalPath(): string {
  return join(homedir(), GLOBAL_CONFIG_DIR, PROJECT_STATE_FILE);
}

function projectStatePath(root: string): string {
  return join(root, PROJECT_DIR, PROJECT_STATE_FILE);
}

function defaultProjectState(): ProjectState {
  return { schemaVersion: 1, installedDesigns: [] };
}

function defaultUserPreferences(): UserPreferences {
  return {};
}

function tmpPathFor(finalPath: string): string {
  return `${finalPath}.tmp-${randomBytes(8).toString('hex')}`;
}

function corruptSiblingPath(finalPath: string): string {
  return `${finalPath}.corrupt-${Date.now()}`;
}

function isValidProjectState(value: unknown): value is ProjectState {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return v.schemaVersion === 1 && Array.isArray(v.installedDesigns);
}

function isValidUserPreferences(value: unknown): value is UserPreferences {
  if (typeof value !== 'object' || value === null) return false;
  return true;
}

function ensureDir(filePath: string): void {
  const dir = filePath.substring(0, filePath.lastIndexOf('/'));
  if (dir && !existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function readJsonWithQuarantine<T>(
  filePath: string,
  validate: (value: unknown) => value is T,
  defaults: () => T,
): T {
  if (!existsSync(filePath)) return defaults();
  let raw: string;
  try {
    raw = readFileSync(filePath, 'utf8');
  } catch (err) {
    const e = new Error(
      `Failed to read state file at ${filePath}: ${(err as Error).message}`,
    ) as Error & { code: 'STATE_CORRUPT'; cause: unknown };
    e.code = 'STATE_CORRUPT';
    e.cause = err;
    throw e;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (parseErr) {
    const bad = corruptSiblingPath(filePath);
    try {
      renameSync(filePath, bad);
    } catch {
      // ignore rename failures; still throw
    }
    const e = new Error(
      `Failed to parse state file at ${filePath}: ${(parseErr as Error).message}`,
    ) as Error & { code: 'STATE_CORRUPT'; cause: unknown };
    e.code = 'STATE_CORRUPT';
    e.cause = parseErr;
    throw e;
  }
  if (!validate(parsed)) {
    const bad = corruptSiblingPath(filePath);
    try {
      renameSync(filePath, bad);
    } catch {
      // ignore
    }
    const e = new Error(
      `State file at ${filePath} failed schema validation`,
    ) as Error & { code: 'STATE_CORRUPT' };
    e.code = 'STATE_CORRUPT';
    throw e;
  }
  return parsed;
}

function writeJsonAtomic<T>(filePath: string, value: T): void {
  ensureDir(filePath);
  const tmp = tmpPathFor(filePath);
  writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n');
  renameSync(tmp, filePath);
}

export function readProject(root: string): ProjectState {
  return readJsonWithQuarantine(
    projectStatePath(root),
    isValidProjectState,
    defaultProjectState,
  );
}

export function writeProject(root: string, state: ProjectState): void {
  writeJsonAtomic(projectStatePath(root), state);
}

export function readGlobal(globalPath: string = defaultGlobalPath()): UserPreferences {
  return readJsonWithQuarantine(
    globalPath,
    isValidUserPreferences,
    defaultUserPreferences,
  );
}

export function writeGlobal(p: UserPreferences, globalPath: string = defaultGlobalPath()): void {
  writeJsonAtomic(globalPath, p);
}
