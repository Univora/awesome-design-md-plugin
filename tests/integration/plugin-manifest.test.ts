import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLUGIN_JSON = join(ROOT, '.claude-plugin', 'plugin.json');
const COMMANDS_DIR = join(ROOT, 'commands');
const SRC_INDEX = join(ROOT, 'src', 'index.ts');

interface PluginJson {
  name?: unknown;
  version?: unknown;
  description?: unknown;
  license?: unknown;
}

interface CommandFrontmatter {
  description?: unknown;
  argumentHint?: unknown;
}

/**
 * Parse the YAML frontmatter block delimited by `---` lines at the top
 * of a file. Returns the parsed object or `undefined` if the file does
 * not start with a valid frontmatter block. The body is ignored.
 */
function parseFrontmatterBlock(raw: string): Record<string, unknown> | undefined {
  const open = /^---\s*\r?\n/.exec(raw);
  if (!open) return undefined;
  const afterOpen = open.index + open[0].length;
  const rest = raw.slice(afterOpen);
  const lines = rest.split(/\r?\n/);
  let closeIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if ((lines[i] ?? '').trim() === '---') {
      closeIdx = i;
      break;
    }
  }
  if (closeIdx === -1) return undefined;
  const yaml = lines.slice(0, closeIdx).join('\n');
  try {
    const parsed = parseYaml(yaml);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function listCommandFiles(): string[] {
  if (!existsSync(COMMANDS_DIR)) return [];
  return readdirSync(COMMANDS_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => join(COMMANDS_DIR, f));
}

/**
 * Find every exported identifier in `src/index.ts` whose name starts
 * with `run`. The file is parsed line-by-line (not executed) so we
 * avoid pulling in the full TypeScript module graph.
 */
function listRunExports(indexSource: string): string[] {
  const out: string[] = [];
  const re = /^\s*export\s+(?:\{\s*([^}]+?)\s*\}|const|function|class|interface|type)\s+(\w+)/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(indexSource)) !== null) {
    if (m[1] !== undefined) {
      // `export { a, b as c }` form
      for (const part of m[1].split(',')) {
        const name = part
          .trim()
          .split(/\s+as\s+/)
          .pop()!
          .trim();
        if (name.startsWith('run')) out.push(name);
      }
    } else if (m[2] !== undefined && m[2].startsWith('run')) {
      out.push(m[2]);
    }
  }
  return [...new Set(out)].sort();
}

describe('plugin manifest integration', () => {
  it('plugin.json parses and has name/version/description/license strings', () => {
    expect(existsSync(PLUGIN_JSON)).toBe(true);
    const raw = readFileSync(PLUGIN_JSON, 'utf8');
    let parsed: PluginJson;
    try {
      parsed = JSON.parse(raw) as PluginJson;
    } catch (err) {
      throw new Error(`plugin.json is not valid JSON: ${(err as Error).message}`);
    }
    expect(typeof parsed.name).toBe('string');
    expect((parsed.name as string).length).toBeGreaterThan(0);
    expect(typeof parsed.version).toBe('string');
    expect((parsed.version as string).length).toBeGreaterThan(0);
    expect(typeof parsed.description).toBe('string');
    expect((parsed.description as string).length).toBeGreaterThan(0);
    expect(typeof parsed.license).toBe('string');
    expect((parsed.license as string).length).toBeGreaterThan(0);
  });

  it('every commands/*.md has valid YAML frontmatter with a description field', () => {
    const files = listCommandFiles();
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const raw = readFileSync(file, 'utf8');
      const fm = parseFrontmatterBlock(raw);
      expect(fm, `frontmatter missing or invalid in ${file}`).toBeDefined();
      const typed = fm as CommandFrontmatter;
      expect(typeof typed.description, `description must be a string in ${file}`).toBe('string');
      expect((typed.description as string).length, `description empty in ${file}`).toBeGreaterThan(
        0,
      );
    }
  });

  it('the number of command .md files matches the count of run* exports in src/index.ts', () => {
    const mdCount = listCommandFiles().length;
    expect(existsSync(SRC_INDEX)).toBe(true);
    const indexSource = readFileSync(SRC_INDEX, 'utf8');
    const runExports = listRunExports(indexSource);
    // The plan enumerates six L2 commands. design-md.md is the umbrella
    // entry point and is expected to be one of the .md files even
    // though it does not map to a run* export.
    const EXPECTED_RUN_EXPORTS = 6;
    expect(runExports).toHaveLength(EXPECTED_RUN_EXPORTS);
    expect(mdCount).toBe(EXPECTED_RUN_EXPORTS + 1);
    for (const name of runExports) {
      expect(name).toMatch(/^run[A-Z]/);
    }
  });
});
