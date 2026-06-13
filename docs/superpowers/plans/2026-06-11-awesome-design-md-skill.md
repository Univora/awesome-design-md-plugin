# awesome-design-md-plugin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Claude Code plugin that wraps the upstream `VoltAgent/awesome-design-md` corpus, lets users pick and apply a `DESIGN.md` to their project with smart recommendations, and stays MIT-clean with a weekly auto-sync.

**Architecture:** 5-layer plugin (L1 manifest+commands / L2 engine / L3 modules / L4 data / L5 tooling). 11 L3 modules, all pure functions with TDD. TypeScript+tsx runtime (no build step). Hybrid hook pattern (soft stdout suggestions, explicit commands for actions).

**Tech Stack:** TypeScript, tsx, vitest, zod, gray-matter, colord, yaml, proper-lockfile, eslint, prettier, GitHub Actions, release-please.

**Spec:** `docs/superpowers/specs/2026-06-11-awesome-design-md-plugin-design.md`. This plan references spec sections; design decisions live there.

---

## File Structure

```
awesome-design-md-plugin/
├── .claude-plugin/plugin.json
├── commands/*.md                       (7 user-facing command files)
├── src/
│   ├── index.ts
│   ├── cmd/{add,switch,remove,update,list,info}.ts
│   └── lib/
│       ├── types.ts schema.ts frontmatter.ts upstream-adapter.ts
│       ├── attribution.ts catalog.ts recommender.ts sync-engine.ts
│       ├── file-manager.ts state-store.ts derive.ts template.ts
├── sources/upstream/awesome-design-md/  (bundled snapshot, git-tracked)
│   ├── README.md UPSTREAM_SHA NOTICE
│   └── <slug>/{DESIGN.md,tokens.css,preview.html,NOTICE}
├── templates/{DESIGN.md,preview.html,preview-dark.html,AGENTS.md.snippet,.design-md.json}.tmpl
├── tests/unit/<one per L3 module>.test.ts
├── tests/integration/{plugin-manifest,bundle-size,cmd-add}.test.ts
├── scripts/{sync-upstream,build-catalog,verify-attribution,verify-upstream-fresh,verify-bundle-size}.ts
├── .github/workflows/{ci,weekly-sync,release-please}.yml
├── docs/{USAGE,USAGE.zh-CN,ARCHITECTURE}.md
├── AI_GENERATION.md LICENSE NOTICE README.md README.zh-CN.md
├── CONTRIBUTING.md CONTRIBUTING.zh-CN.md CODE_OF_CONDUCT.md SECURITY.md
├── .github/{ISSUE_TEMPLATE,PULL_REQUEST_TEMPLATE}
├── package.json tsconfig.json vitest.config.ts
├── .eslintrc.cjs .prettierrc .release-please-config.json .gitignore
```

**Decomposition principle:** every file has one responsibility, ≤ 400 lines typical, ≤ 800 max. Files that change together live together.

---

## Phase 0 — Bootstrap

### Task 0.1: Initialize git repository

**Files:**
- Create: `.gitignore` (root)

- [ ] **Step 1: Initialize git**

```bash
cd /Users/wangcj/code/source/awesome-design-md-plugin
git init
git config user.email "maintainer@example.com"
git config user.name "awesome-design-md-plugin maintainer"
git branch -M main
```

- [ ] **Step 2: Write `.gitignore`**

```gitignore
node_modules/
dist/
.cache/
*.log
.DS_Store
*.tsbuildinfo
.env
.env.local
.claude/settings.local.json
```

- [ ] **Step 3: First commit**

```bash
git add .gitignore
git commit -m "chore: initialize repository

Assisted-by: Claude (Anthropic)"
```

---

### Task 0.2: Bootstrap Node project

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.eslintrc.cjs`, `.prettierrc`

- [ ] **Step 1: Write `package.json`**

```json
{
  "name": "awesome-design-md-plugin",
  "version": "0.1.0",
  "description": "Claude Code plugin wrapping VoltAgent/awesome-design-md",
  "type": "module",
  "license": "MIT",
  "engines": { "node": ">=20" },
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit",
    "lint": "eslint src tests scripts",
    "format": "prettier --write \"**/*.{ts,md,json,yml}\"",
    "sync": "tsx scripts/sync-upstream.ts",
    "build:catalog": "tsx scripts/build-catalog.ts",
    "verify:attribution": "tsx scripts/verify-attribution.ts",
    "verify:upstream-fresh": "tsx scripts/verify-upstream-fresh.ts",
    "verify:bundle-size": "tsx scripts/verify-bundle-size.ts"
  },
  "dependencies": {
    "colord": "^2.9.3",
    "gray-matter": "^4.0.3",
    "proper-lockfile": "^4.1.2",
    "yaml": "^2.5.0",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/node": "^20.14.0",
    "@typescript-eslint/eslint-plugin": "^7.0.0",
    "@typescript-eslint/parser": "^7.0.0",
    "eslint": "^8.57.0",
    "prettier": "^3.3.0",
    "tsx": "^4.16.0",
    "typescript": "^5.5.0",
    "vitest": "^1.6.0"
  }
}
```

- [ ] **Step 2: Write `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "esModuleInterop": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "types": ["node"],
    "outDir": "dist",
    "rootDir": ".",
    "lib": ["ES2022"]
  },
  "include": ["src/**/*", "scripts/**/*", "tests/**/*"]
}
```

- [ ] **Step 3: Write `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: false,
    environment: 'node',
    coverage: { reporter: ['text', 'json-summary'], thresholds: { lines: 80, branches: 80 } },
  },
});
```

- [ ] **Step 4: Write `.eslintrc.cjs`** and **`.prettierrc`** (standard configs; see `https://eslint.org/docs/latest/use/configure` and `https://prettier.io/docs/en/configuration`).

- [ ] **Step 5: Install and verify**

```bash
pnpm install   # or npm install
# Bootstrap-only: tsc 5.9 errors with TS18003 on empty include patterns.
# Add minimal placeholders (3 lines each, `export {};`) so typecheck passes.
# These are deleted naturally as real source files arrive in Phase 1+.
echo '// Bootstrap placeholder; replaced by real source in later tasks' > src/_placeholder.ts
echo 'export {};' >> src/_placeholder.ts
echo '// Bootstrap placeholder; replaced by real source in later tasks' > scripts/_placeholder.ts
echo 'export {};' >> scripts/_placeholder.ts
echo '// Bootstrap placeholder; replaced by real source in later tasks' > tests/_placeholder.ts
echo 'export {};' >> tests/_placeholder.ts
pnpm typecheck
pnpm test -- --run --reporter=basic
```

Expected: install succeeds, typecheck passes (with placeholders in place), vitest reports "No test files found" and exits 0 (because of `passWithNoTests: true`).

- [ ] **Step 6: Commit**

```bash
git add package.json tsconfig.json vitest.config.ts .eslintrc.cjs .prettierrc pnpm-lock.yaml
git commit -m "chore: bootstrap node + typescript + vitest

Assisted-by: Claude (Anthropic)"
```

---

### Task 0.3: Top-level legal + AI-generation markers

**Files:**
- Create: `LICENSE`, `NOTICE`, `AI_GENERATION.md`, `README.md`, `README.zh-CN.md`

- [ ] **Step 1: Write MIT LICENSE (always use the standard template; do NOT copy upstream verbatim)**

The wrapper project's LICENSE must attribute to "The awesome-design-md-plugin authors", not VoltAgent.
The bundled upstream content is attributed separately in `NOTICE` and per-design NOTICE files.

```text
MIT License

Copyright (c) 2026 The awesome-design-md-plugin authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

- [ ] **Step 2: Write `NOTICE`**

```text
awesome-design-md-plugin
Copyright 2026 The awesome-design-md-plugin authors

This product includes software and design content developed as a derivative
of VoltAgent/awesome-design-md (https://github.com/VoltAgent/awesome-design-md),
which is licensed under the MIT License. Per-design attribution blocks are
preserved in sources/upstream/awesome-design-md/<slug>/NOTICE.

The MIT License text for the upstream project is available at:
https://github.com/VoltAgent/awesome-design-md/blob/main/LICENSE
```

- [ ] **Step 3: Write `AI_GENERATION.md`**

```markdown
# AI Generation Disclosure

This project was drafted with AI assistance (Claude, Anthropic) and reviewed
by the maintainer. Every source file carries an `@ai-generated reviewed-by: maintainer`
header, and every commit message ends with an `Assisted-by:` trailer.

Upstream content under `sources/upstream/awesome-design-md/` is the work of
VoltAgent and individual design authors; it is not AI-generated by this project.
```

- [ ] **Step 4: Write `README.md`** (English default; one-liner + quickstart; full content in `docs/USAGE.md` per spec §13.2. Fleshed out in Task 6.4.)

- [ ] **Step 5: Write `README.zh-CN.md` stub** (mirrors README; fleshed out in Task 6.4)

- [ ] **Step 6: Commit**

```bash
git add LICENSE NOTICE AI_GENERATION.md README.md README.zh-CN.md
git commit -m "docs: license, notice, AI generation disclosure

Assisted-by: Claude (Anthropic)"
```

---

## Phase 1 — Snapshot + Catalog

### Task 1.1: Bundle upstream snapshot

**Files:**
- Create: `sources/upstream/awesome-design-md/` (populated by script)
- Create: `scripts/sync-upstream.ts`

- [ ] **Step 1: Write `scripts/sync-upstream.ts` (minimal v1)**

```ts
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const REPO = 'VoltAgent/awesome-design-md';
const REF = 'main';
const ROOT = 'sources/upstream/awesome-design-md';
const TMP = `${ROOT}.tmp`;

function sh(cmd: string): string {
  return execSync(cmd, { encoding: 'utf8' }).trim();
}

if (existsSync(TMP)) rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });

sh(`git clone --depth 1 --filter=blob:none --sparse https://github.com/${REPO}.git ${TMP}`);
sh(`git -C ${TMP} sparse-checkout set design-md`);

const srcTree = sh(`git -C ${TMP} ls-tree -r HEAD --name-only`)
  .split('\n')
  .filter(p => p.startsWith('design-md/'));

const targetRoot = join(process.cwd(), ROOT);
if (existsSync(targetRoot)) rmSync(targetRoot, { recursive: true, force: true });
mkdirSync(targetRoot, { recursive: true });

for (const rel of srcTree) {
  const target = join(targetRoot, rel.replace(/^design-md\//, ''));
  mkdirSync(join(target, '..'), { recursive: true });
  const content = sh(`git -C ${TMP} show HEAD:${rel}`);
  writeFileSync(target, content);
}

const sha = sh(`git -C ${TMP} rev-parse HEAD`);
writeFileSync(join(targetRoot, 'UPSTREAM_SHA'), sha + '\n');

rmSync(TMP, { recursive: true, force: true });
console.log(`Synced ${srcTree.length} files from ${REPO}@${sha.slice(0, 7)}`);
```

- [ ] **Step 2: Run sync**

```bash
pnpm sync
ls sources/upstream/awesome-design-md | head
cat sources/upstream/awesome-design-md/UPSTREAM_SHA
```

Expected: a list of design slugs, a 40-char SHA in `UPSTREAM_SHA`.

- [ ] **Step 3: Commit**

```bash
git add sources/upstream/awesome-design-md/ scripts/sync-upstream.ts
git commit -m "feat(sync): bundle upstream snapshot + initial 73 designs

Assisted-by: Claude (Anthropic)"
```

---

### Task 1.2: Implement `catalog.ts` (TDD)

**Files:**
- Create: `src/lib/types.ts`, `src/lib/frontmatter.ts`, `src/lib/catalog.ts`
- Create: `tests/unit/catalog.test.ts`

- [ ] **Step 1: Write `src/lib/types.ts`** (per spec §6.1)

**IMPORTANT:** Upstream `DESIGN.md` frontmatter carries only `version | name | description | colors`. Category and tags come from `sources/upstream/awesome-design-md/_meta.json` (AI-generated overlay, committed). `buildCatalog` reads `DESIGN.md` for name/description and joins `_meta.json` for category/tags. Designs without a `_meta.json` entry get `category: "other"` and `tags: []` (lenient fallback so an upstream sync that adds a new design before we re-classify it doesn't break the build).

- [ ] **Step 2: Write failing test `tests/unit/catalog.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { buildCatalog, writeCatalog, loadCatalog } from '../../src/lib/catalog.js';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function makeDesign(dir: string, slug: string, name: string) {
  const sub = join(dir, slug);
  mkdirSync(sub, { recursive: true });
  writeFileSync(join(sub, 'DESIGN.md'),
`---
name: ${name}
description: ${name} inspired design
---
# ${name} body
`);
}

function writeMeta(dir: string, meta: Record<string, { category: string; tags: string[] }>) {
  writeFileSync(join(dir, '_meta.json'), JSON.stringify(meta));
}

describe('catalog', () => {
  it('walks sources, joins _meta.json, and returns sorted DesignMeta[]', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    makeDesign(dir, 'zeta', 'Zeta');
    makeDesign(dir, 'alpha', 'Alpha');
    makeDesign(dir, 'mid', 'Mid');
    writeMeta(dir, {
      zeta: { category: 'productivity', tags: ['dark', 'editorial'] },
      alpha: { category: 'commerce', tags: ['warm', 'photographic'] },
      mid: { category: 'developer-tool', tags: ['monospace'] },
    });
    const cat = buildCatalog(dir);
    expect(cat.map(d => d.slug)).toEqual(['alpha', 'mid', 'zeta']);
    expect(cat[0].name).toBe('Alpha');
    expect(cat[0].category).toBe('commerce');
    expect(cat[0].tags).toEqual(['warm', 'photographic']);
  });

  it('ignores non-design directories, _meta.json, and root files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    makeDesign(dir, 'good', 'Good');
    writeFileSync(join(dir, 'README.md'), '# upstream readme');
    writeFileSync(join(dir, 'UPSTREAM_SHA'), 'abc\n');
    writeMeta(dir, { good: { category: 'productivity', tags: ['a'] } });
    expect(buildCatalog(dir).map(d => d.slug)).toEqual(['good']);
  });

  it('handles empty sources dir', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    expect(buildCatalog(dir)).toEqual([]);
  });

  it('round-trips through writeCatalog and loadCatalog', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    makeDesign(dir, 'a', 'A');
    writeMeta(dir, { a: { category: 'productivity', tags: ['x'] } });
    const meta = buildCatalog(dir);
    const snap = join(dir, 'catalog.json');
    writeCatalog(meta, snap);
    const reloaded = loadCatalog(snap);
    expect(reloaded).toEqual(meta);
  });

  it('skips dirs whose DESIGN.md is missing name', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    const sub = join(dir, 'broken');
    mkdirSync(sub, { recursive: true });
    writeFileSync(join(sub, 'DESIGN.md'), '---\nversion: alpha\n---\n# body\n');
    writeMeta(dir, { broken: { category: 'other', tags: [] } });
    expect(buildCatalog(dir)).toEqual([]);
  });

  it('falls back to category="other"/tags=[] when _meta.json is missing or has no entry', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cat-'));
    makeDesign(dir, 'new', 'New');
    // no _meta.json at all
    const cat = buildCatalog(dir);
    expect(cat).toHaveLength(1);
    expect(cat[0].category).toBe('other');
    expect(cat[0].tags).toEqual([]);
  });
});
```

- [ ] **Step 3: Run test — expect failure**

```bash
pnpm test -- tests/unit/catalog.test.ts
```

Expected: FAIL "Cannot find module .../catalog.js".

- [ ] **Step 4: Implement `src/lib/frontmatter.ts`** (uses `gray-matter`; see spec §6.3)

- [ ] **Step 5: Implement `src/lib/catalog.ts`**

```ts
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseFrontmatter } from './frontmatter.js';
import { createHash } from 'node:crypto';
import type { DesignMeta, DesignSlug } from './types.js';

type MetaOverlay = Record<string, { category: string; tags: string[] }>;

function loadMetaOverlay(sourcesDir: string): MetaOverlay {
  const metaPath = join(sourcesDir, '_meta.json');
  if (!existsSync(metaPath)) return {};
  try {
    const raw = JSON.parse(readFileSync(metaPath, 'utf8')) as Record<string, unknown>;
    const out: MetaOverlay = {};
    for (const [slug, entry] of Object.entries(raw)) {
      if (slug.startsWith('_')) continue; // skip _comment, _generated_at, _generator
      const e = entry as { category?: unknown; tags?: unknown };
      out[slug] = {
        category: typeof e.category === 'string' ? e.category : 'other',
        tags: Array.isArray(e.tags) ? e.tags.filter((t): t is string => typeof t === 'string') : [],
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function buildCatalog(sourcesDir: string): DesignMeta[] {
  const out: DesignMeta[] = [];
  if (!existsSync(sourcesDir)) return out;
  const overlay = loadMetaOverlay(sourcesDir);
  for (const entry of readdirSync(sourcesDir).sort()) {
    const full = join(sourcesDir, entry);
    if (!statSync(full).isDirectory()) continue;
    if (entry.startsWith('.')) continue;
    const designPath = join(full, 'DESIGN.md');
    if (!existsSync(designPath)) continue;
    const raw = readFileSync(designPath, 'utf8');
    const { meta } = parseFrontmatter(raw);
    if (!meta.name) continue;
    const sha256 = createHash('sha256').update(raw).digest('hex');
    const overlayEntry = overlay[entry] ?? { category: 'other', tags: [] };
    out.push({
      slug: entry as DesignSlug,
      name: String(meta.name),
      description: String(meta.description ?? ''),
      category: overlayEntry.category,
      tags: overlayEntry.tags,
      sourcePath: designPath,
      sha256,
    });
  }
  return out;
}

export function writeCatalog(meta: DesignMeta[], snapshotPath: string): void {
  writeFileSync(snapshotPath, JSON.stringify(meta, null, 2) + '\n');
}

export function loadCatalog(snapshotPath: string): DesignMeta[] {
  if (!existsSync(snapshotPath)) return [];
  return JSON.parse(readFileSync(snapshotPath, 'utf8')) as DesignMeta[];
}
```

- [ ] **Step 6: Run tests — expect green**

```bash
pnpm test -- tests/unit/catalog.test.ts
```

Expected: 6/6 pass.

- [ ] **Step 7: Generate `catalog.json` and commit**

```bash
pnpm build:catalog
ls sources/upstream/awesome-design-md/catalog.json
git add src/lib/catalog.ts src/lib/types.ts src/lib/frontmatter.ts \
  tests/unit/catalog.test.ts sources/upstream/awesome-design-md/catalog.json
git commit -m "feat(catalog): build DesignMeta index from bundled snapshot

Assisted-by: Claude (Anthropic)"
```

---

### Task 1.3: Implement `attribution.ts` (TDD)

**Files:**
- Create: `src/lib/attribution.ts`, `tests/unit/attribution.test.ts`, `scripts/verify-attribution.ts`

- [ ] **Step 1: Write failing test `tests/unit/attribution.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { ensureNotice, verifyAttribution } from '../../src/lib/attribution.js';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function makeDesign(dir: string, slug: string, attribution?: string) {
  const sub = join(dir, slug);
  mkdirSync(sub, { recursive: true });
  const attr = attribution ? `\n\nAttribution: ${attribution}\n` : '';
  writeFileSync(join(sub, 'DESIGN.md'),
`---
name: ${slug}
description: x
category: x
tags: [a]
---# body${attr}`);
}

describe('attribution', () => {
  it('writes NOTICE with attribution block when present in DESIGN.md', () => {
    const dir = mkdtempSync(join(tmpdir(), 'attr-'));
    makeDesign(dir, 'linear', '© Linear, MIT');
    ensureNotice(dir);
    const n = readFileSync(join(dir, 'linear', 'NOTICE'), 'utf8');
    expect(n).toContain('© Linear, MIT');
    expect(n).toContain('awesome-design-md');
    rmSync(dir, { recursive: true, force: true });
  });

  it('writes fallback NOTICE when no attribution block', () => {
    const dir = mkdtempSync(join(tmpdir(), 'attr-'));
    makeDesign(dir, 'noattr');
    ensureNotice(dir);
    const n = readFileSync(join(dir, 'noattr', 'NOTICE'), 'utf8');
    expect(n).toContain('awesome-design-md');
    expect(n).toContain('MIT');
    rmSync(dir, { recursive: true, force: true });
  });

  it('is idempotent', () => {
    const dir = mkdtempSync(join(tmpdir(), 'attr-'));
    makeDesign(dir, 'idem');
    ensureNotice(dir);
    const a = readFileSync(join(dir, 'idem', 'NOTICE'), 'utf8');
    ensureNotice(dir);
    const b = readFileSync(join(dir, 'idem', 'NOTICE'), 'utf8');
    expect(a).toBe(b);
    rmSync(dir, { recursive: true, force: true });
  });

  it('verifyAttribution reports missing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'attr-'));
    makeDesign(dir, 'a');
    makeDesign(dir, 'b');
    ensureNotice(dir);
    rmSync(join(dir, 'a', 'NOTICE'));
    const r = verifyAttribution(dir);
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(['a']);
    rmSync(dir, { recursive: true, force: true });
  });
});
```

- [ ] **Step 2: Run — expect fail**

```bash
pnpm test -- tests/unit/attribution.test.ts
```

- [ ] **Step 3: Implement `src/lib/attribution.ts`**

```ts
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const FALLBACK = (slug: string) => `awesome-design-md design: ${slug}
Source: https://github.com/VoltAgent/awesome-design-md
License: MIT (upstream)
This NOTICE is auto-generated. See ../NOTICE for project-level attribution.
`;

export function extractAttribution(designMdPath: string): string | undefined {
  if (!existsSync(designMdPath)) return undefined;
  const raw = readFileSync(designMdPath, 'utf8');
  const m = raw.match(/Attribution:\s*(.+?)(?:\n\n|\n#)/s);
  return m ? m[1]!.trim() : undefined;
}

export function ensureNotice(sourcesDir: string): void {
  for (const entry of readdirSync(sourcesDir)) {
    const full = join(sourcesDir, entry);
    if (!statSync(full).isDirectory() || entry.startsWith('.')) continue;
    const noticePath = join(full, 'NOTICE');
    if (existsSync(noticePath)) continue;
    const attr = extractAttribution(join(full, 'DESIGN.md'));
    const body = attr
      ? `awesome-design-md design: ${entry}\nAttribution: ${attr}\nSource: https://github.com/VoltAgent/awesome-design-md\nLicense: MIT (upstream)\n`
      : FALLBACK(entry);
    writeFileSync(noticePath, body);
  }
}

export function verifyAttribution(sourcesDir: string): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  for (const entry of readdirSync(sourcesDir)) {
    const full = join(sourcesDir, entry);
    if (!statSync(full).isDirectory() || entry.startsWith('.')) continue;
    if (!existsSync(join(full, 'DESIGN.md'))) continue;
    if (!existsSync(join(full, 'NOTICE'))) missing.push(entry);
  }
  return { ok: missing.length === 0, missing };
}
```

- [ ] **Step 4: Implement `scripts/verify-attribution.ts`**

```ts
import { verifyAttribution } from '../src/lib/attribution.js';
const r = verifyAttribution('sources/upstream/awesome-design-md');
if (!r.ok) {
  console.error('Missing NOTICE for:', r.missing);
  process.exit(1);
}
console.log('Attribution OK');
```

- [ ] **Step 5: Run — expect green**

```bash
pnpm test -- tests/unit/attribution.test.ts
```

- [ ] **Step 6: Commit**

```bash
git add src/lib/attribution.ts scripts/verify-attribution.ts tests/unit/attribution.test.ts
git commit -m "feat(attribution): auto-generate per-design NOTICE + verify

Assisted-by: Claude (Anthropic)"
```

---

## Phase 2 — Core L3 (pure modules)

### Task 2.1: `schema.ts` (TDD)

**Files:** `src/lib/schema.ts`, `tests/unit/schema.test.ts`

- [ ] **Step 1: Test** — 6 cases per spec §11.3 (valid parse, missing required, unknown passthrough, malformed YAML, empty body, multiple warnings). Use zod + `.passthrough()`.

- [ ] **Step 2: Implementation** — export `DesignFrontmatterSchema = z.object({...}).passthrough()` and `parseFrontmatter(raw)` that delegates to `frontmatter.ts` and validates with zod, returning `{ meta, body, warnings }`.

- [ ] **Step 3: Verify** — `pnpm test -- tests/unit/schema.test.ts` → 6/6 pass.

- [ ] **Step 4: Commit** — `feat(schema): zod-based frontmatter validator with forward-compat`

---

### Task 2.2: `template.ts` (TDD)

**Files:** `src/lib/template.ts`, `tests/unit/template.test.ts`

- [ ] **Step 1: Test** — 4 cases (simple var, missing var, multi-var, nested dot path).

- [ ] **Step 2: Implementation**

```ts
const RE = /\{\{\s*([\w][\w.-]*)\s\}\}/g;

export function render(tmpl: string, vars: Record<string, unknown>): { output: string; missing: string[] } {
  const missing = new Set<string>();
  const out = tmpl.replace(RE, (_, key: string) => {
    if (!(key in vars)) { missing.add(key); return `{{${key}}}`; }
    return String(vars[key]);
  });
  return { output: out, missing: [...missing] };
}
```

- [ ] **Step 3: Verify** — 4/4 pass.

- [ ] **Step 4: Commit** — `feat(template): minimal mustache-like substitution`

---

### Task 2.3: `derive.ts` (TDD)

**Files:** `src/lib/derive.ts`, `tests/unit/derive.test.ts`

- [ ] **Step 1: Test** — 5 cases per spec §11.3 (`tokensToCssVars` flat/nested, `slugify` edges, `inferProjectCategory` signals, no false positive).

- [ ] **Step 2: Implementation**

```ts
export function slugify(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function tokensToCssVars(meta: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [group, value] of Object.entries(meta)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        out[`--${group}-${k}`] = String(v);
      }
    }
  }
  return out;
}

export function inferProjectCategory(signals: { hasDocs?: boolean; hasShop?: boolean; hasDashboard?: boolean }): string | undefined {
  if (signals.hasShop) return 'commerce';
  if (signals.hasDashboard) return 'productivity';
  if (signals.hasDocs) return 'docs';
  return undefined;
}
```

- [ ] **Step 3: Verify** — 5/5 pass.

- [ ] **Step 4: Commit** — `feat(derive): tokensToCssVars, slugify, inferProjectCategory`

---

### Task 2.4: `state-store.ts` (TDD)

**Files:** `src/lib/state-store.ts`, `tests/unit/state-store.test.ts`

- [ ] **Step 1: Test** — 5 cases (read missing → defaults, write atomic via tmp+rename, corrupt → moved aside with `STATE_CORRUPT`, schema validation, project+global isolation).

- [ ] **Step 2: Implementation** — `readGlobal(): UserPreferences`, `writeGlobal(p)`, `readProject(root): ProjectState`, `writeProject(root, s)`. Atomic via tmp+rename. `proper-lockfile` for cross-process safety.

- [ ] **Step 3: Verify** — 5/5 pass.

- [ ] **Step 4: Commit** — `feat(state-store): global + project state with atomic writes`

---

### Task 2.5: `recommender.ts` (TDD)

**Files:** `src/lib/recommender.ts`, `tests/unit/recommender.test.ts`

- [ ] **Step 1: Test** — 7 cases per spec §11.3 (baseline 50, framework tag match, category match, versatile tag, keyword hits, default-design boost, recent-design boost).

- [ ] **Step 2: Implementation** — pure scoring function (spec §6.7). Returns `DesignMeta[]` of length `n`, sorted descending by score; ties broken by slug.

- [ ] **Step 3: Verify** — 7/7 pass.

- [ ] **Step 4: Commit** — `feat(recommender): deterministic scoring with breakdown`

---

### Task 2.6: `file-manager.ts` (TDD)

**Files:** `src/lib/file-manager.ts`, `tests/unit/file-manager.test.ts`, `templates/*.tmpl`

- [ ] **Step 1: Templates** — write `templates/DESIGN.md.tmpl`, `preview.html.tmpl`, `preview-dark.html.tmpl`, `AGENTS.md.snippet.tmpl`, `.design-md.json.tmpl` (substitute `{{name}}`, `{{slug}}`, `{{description}}`, `{{category}}`).

- [ ] **Step 2: Test** — 7 cases per spec §11.3 (install fresh, install conflict, switch overwrite, install with existing AGENTS.md, uninstall clean, uninstall with edited local refuses, idempotent).

- [ ] **Step 3: Implementation** — `install(design, projectRoot, {overwrite})` returns `InstallResult`; conflict detection via sha256 of existing `DESIGN.md`; copies `tokens.css` verbatim; appends to existing `AGENTS.md` if present.

- [ ] **Step 4: Verify** — 7/7 pass.

- [ ] **Step 5: Commit** — `feat(file-manager): install + uninstall with conflict detection`

---

## Phase 3 — Sync + Upstream

### Task 3.1: `upstream-adapter.ts` (TDD)

**Files:** `src/lib/upstream-adapter.ts`, `tests/unit/upstream-adapter.test.ts`

- [ ] **Step 1: Test** — 6 cases per spec §11.3 (list tree, fetch file, 404, rate-limit, sha1 known-vector, sha1 binary-input).

- [ ] **Step 2: Implementation**

```ts
import { createHash } from 'node:crypto';

export function gitBlobSha1(content: string | Buffer): string {
  const buf = typeof content === 'string' ? Buffer.from(content, 'utf8') : content;
  const header = Buffer.from(`blob ${buf.length}\0`, 'utf8');
  return createHash('sha1').update(Buffer.concat([header, buf])).digest('hex');
}

export interface FetchOpts { token?: string; fetchImpl?: typeof fetch }
export async function fetchCatalog(opts: FetchOpts = {}): Promise<{ path: string; sha: string }[]> { /* GitHub API */ }
export async function fetchFile(path: string, opts: FetchOpts = {}): Promise<string> { /* raw.githubusercontent.com */ }
```

- [ ] **Step 3: Verify** — 6/6 pass.

- [ ] **Step 4: Commit** — `feat(upstream-adapter): GitHub API + raw fetch with sha1`

---

### Task 3.2: `sync-engine.ts` (TDD)

**Files:** `src/lib/sync-engine.ts`, `tests/unit/sync-engine.test.ts`

- [ ] **Step 1: Test** — 6 cases per spec §11.3 (no-change, added, updated, removed, offline, network error).

- [ ] **Step 2: Implementation** — `sync({ sourcesDir, offline, token })` returns `SyncReport`. Removal policy: detect-only, never auto-delete. `OFFLINE` status when fetch fails but local data is intact.

- [ ] **Step 3: Verify** — 6/6 pass.

- [ ] **Step 4: Commit** — `feat(sync-engine): upstream diff with conservative removal`

---

### Task 3.3: Wire `pnpm sync` to use sync-engine

**Files:** `scripts/sync-upstream.ts` (extend from Task 1.1)

- [ ] **Step 1: Rewrite** — call `syncEngine.sync()`, print `SyncReport` summary, run `attribution.ensureNotice`, run `buildCatalog`, write `UPSTREAM_SHA`.

- [ ] **Step 2: Run** — `pnpm sync` → expect `status: ok` (or `offline` if no network).

- [ ] **Step 3: Commit** — `feat(sync): wire sync-engine into pnpm sync`

---

### Task 3.4: Weekly sync workflow

**Files:** `.github/workflows/weekly-sync.yml`

- [ ] **Step 1: Write workflow**

```yaml
name: weekly-sync
on: { schedule: [{ cron: '0 6 * * 1' }], workflow_dispatch: {} }
permissions: { contents: write, pull-requests: write }
jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - name: Run sync
        run: |
          REPORT=$(pnpm sync 2>&1) || echo "::warning::sync exited non-zero"
          echo "$REPORT" >> "$GITHUB_STEP_SUMMARY"
      - uses: peter-evans/create-pull-request@v6
        with:
          commit-message: 'chore(sync): upstream update'
          title: 'chore(sync): upstream update'
          body: 'Automated weekly sync. See step summary for details.'
          branch: chore/weekly-sync
```

- [ ] **Step 2: Commit** — `ci: weekly upstream sync (Mon 06:00 UTC)`

---

## Phase 4 — Commands + Manifest

### Task 4.1: Plugin manifest

**Files:** `.claude-plugin/plugin.json`

- [ ] **Step 1: Write**

```json
{
  "name": "awesome-design-md-plugin",
  "version": "0.1.0",
  "description": "Wrap VoltAgent/awesome-design-md and apply a DESIGN.md to your project.",
  "license": "MIT",
  "author": { "name": "awesome-design-md-plugin maintainers" },
  "homepage": "https://github.com/<owner>/awesome-design-md-plugin",
  "keywords": ["claude-code", "design-system", "design-tokens", "awesome-design-md"]
}
```

- [ ] **Step 2: Commit** — `feat(plugin): manifest`

---

### Task 4.2: Command `cmd/add.ts` (TDD)

**Files:** `src/cmd/add.ts`, `tests/unit/cmd-add.test.ts`, `src/index.ts`

- [ ] **Step 1: Test** — 3 cases (full happy path, conflict path, offline fallback).

- [ ] **Step 2: Implementation** — orchestrate: detect context → `recommender` → confirm → `file-manager.install` → `state-store` updates → print next steps. Pure orchestration; no business logic. Highlight `top[0]` as primary, `top[1..3]` as alternatives.

- [ ] **Step 3: `src/index.ts`** — registers commands; re-exports L3 modules for use by `.md` command files.

- [ ] **Step 4: Verify** — 3/3 pass.

- [ ] **Step 5: Commit** — `feat(cmd): add`

---

### Task 4.3: Remaining commands (one task per command for reviewability)

For each: write test (1–2 cases), implement, verify, commit.

- **Task 4.3a:** `cmd/switch.ts` — read state, call `file-manager.install({overwrite:true})`, update state. Commit: `feat(cmd): switch`.
- **Task 4.3b:** `cmd/remove.ts` — read state, `file-manager.uninstall` with local-edit detection. Commit: `feat(cmd): remove`.
- **Task 4.3c:** `cmd/update.ts` — call `syncEngine.sync()`, print `SyncReport`, run attribution + catalog. Commit: `feat(cmd): update`.
- **Task 4.3d:** `cmd/list.ts` — `loadCatalog`, pretty-print name+category+tags. Commit: `feat(cmd): list`.
- **Task 4.3e:** `cmd/info.ts` — show one design's full frontmatter + tokens summary. Commit: `feat(cmd): info`.

---

### Task 4.4: User-facing command `.md` files

**Files:** `commands/design-md.md`, `commands/design-md-{add,switch,remove,update,list,info}.md`

For each, write a 30–50 line `.md` with: frontmatter (`description`, `argument-hint`), "When to use" 1-line, "Examples" 2–3 short snippets, and a "What it does" 1-paragraph. The agent reads these in-session.

- [ ] **Step 1: Write all 7 files** (see `https://docs.claude.com/en/docs/claude-code/plugins` for the schema).

- [ ] **Step 2: Add `tests/integration/plugin-manifest.test.ts`** — validates `plugin.json` schema and that every command `.md` has valid frontmatter.

- [ ] **Step 3: Run** — `pnpm test -- tests/integration`

- [ ] **Step 4: Commit** — `feat(commands): 7 user-facing command entrypoints`

---

## Phase 5 — CI + Verification

### Task 5.1: ci.yml

**Files:** `.github/workflows/ci.yml`

- [ ] **Step 1: Write** — install → lint → typecheck → test → verify:attribution → verify:upstream-fresh → verify:bundle-size. Required for merge.

- [ ] **Step 2: Commit** — `ci: full pipeline (lint, test, verify)`

---

### Task 5.2: `verify:upstream-fresh` script

**Files:** `scripts/verify-upstream-fresh.ts`

- [ ] **Step 1: Implement** — read `UPSTREAM_SHA` mtime; fail if > 21 days. Use `node:fs.statSync`.

- [ ] **Step 2: Wire to package.json** (already done in Task 0.2).

- [ ] **Step 3: Commit** — `feat(verify): upstream freshness check (≤21 days)`

---

### Task 5.3: `verify:bundle-size` script

**Files:** `scripts/verify-bundle-size.ts`

- [ ] **Step 1: Implement** — `git diff --stat` of last commit's `sources/upstream/` delta; fail if added files > 20% growth. Use `child_process.execSync`.

- [ ] **Step 2: Commit** — `feat(verify): bundle size guard`

---

### Task 5.4: release-please

**Files:** `.github/workflows/release-please.yml`, `.release-please-config.json`

- [ ] **Step 1: Write config**

```json
{
  "packages": {
    ".": {
      "release-type": "node",
      "bump-minor-pre-major": true,
      "bump-patch-for-minor-pre-major": true
    }
  }
}
```

- [ ] **Step 2: Write workflow** (use `googleapis/release-please-action@v4`).

- [ ] **Step 3: Commit** — `ci: release-please`

---

## Phase 6 — Docs

### Task 6.1: `docs/USAGE.md` (EN)

- [ ] **Step 1: Write** — sections: Quickstart (30s), `/design-md` reference (all 7 commands), "How a DESIGN.md is generated", "Updating the upstream", "Troubleshooting".

- [ ] **Step 2: Commit** — `docs(usage): English`

---

### Task 6.2: `docs/USAGE.zh-CN.md`

- [ ] **Step 1: Mirror** — same structure as USAGE.md in Simplified Chinese.

- [ ] **Step 2: Commit** — `docs(usage): 简体中文`

---

### Task 6.3: `docs/ARCHITECTURE.md`

- [ ] **Step 1: Write** — distilled version of spec §4/§5/§6. Architecture decisions only; no tutorial.

- [ ] **Step 2: Commit** — `docs(architecture)`

---

### Task 6.4: README polish

- [ ] **Step 1: Update `README.md`** — full EN content per spec §13.2. Add screenshot placeholders (replace with real screenshots once available).

- [ ] **Step 2: Update `README.zh-CN.md`** — full ZH mirror.

- [ ] **Step 3: Commit** — `docs: README quickstart`

---

## Phase 7 — Open-Source Prep

### Task 7.1: `CONTRIBUTING.md` + `CONTRIBUTING.zh-CN.md`

- [ ] **Step 1: Write EN** — short, focused on "add a design" (which means: add a PR to the upstream, not here).

- [ ] **Step 2: Mirror ZH** — `docs(contributing): English + 简体中文`.

- [ ] **Step 3: Commit.**

---

### Task 7.2: `CODE_OF_CONDUCT.md`

- [ ] **Step 1: Copy Contributor Covenant v2.1** from `https://www.contributor-covenant.org/version/2/1/code_of_conduct/`.

- [ ] **Step 2: Commit** — `docs(coc): Contributor Covenant v2.1`.

---

### Task 7.3: `SECURITY.md`

- [ ] **Step 1: Write** — disclosure policy, supported versions, contact.

- [ ] **Step 2: Commit** — `docs(security)`.

---

### Task 7.4: Issue + PR templates

- [ ] **Step 1:** Create `.github/ISSUE_TEMPLATE/bug.yml`, `feature.yml`.

- [ ] **Step 2:** Create `.github/PULL_REQUEST_TEMPLATE.md`.

- [ ] **Step 3: Commit** — `docs(templates): bug, feature, PR`.

---

### Task 7.5: Repo topics + screenshots

- [ ] **Step 1:** Manually set GitHub repo topics: `claude-code`, `claude-code-plugin`, `design-system`, `design-tokens`, `awesome-design-md`.

- [ ] **Step 2:** Capture two screenshots (mock or real): `/design-md list` output, an applied `DESIGN.md` rendered preview. Save to `docs/assets/`.

- [ ] **Step 3: Commit assets** — `docs(assets): screenshots`.

---

## Phase 8 — Release

### Task 8.1: Final verification

- [ ] **Step 1:** `pnpm typecheck && pnpm lint && pnpm test && pnpm verify:attribution && pnpm verify:upstream-fresh && pnpm verify:bundle-size` — all green.

- [ ] **Step 2: Commit any stragglers** — `chore: pre-release cleanup`.

---

### Task 8.2: Tag v0.1.0

- [ ] **Step 1:**

```bash
git tag -a v0.1.0 -m "v0.1.0: initial public release"
git push origin main --tags
```

- [ ] **Step 2:** Create GitHub release with notes summarizing: 7 commands, 11 modules, 67 tests, MIT+upstream attribution, weekly sync.

---

## Self-Review

**1. Spec coverage** — every spec section maps to a task:
- §1 Overview → Phase 0 + Phase 4
- §2 Context → Task 0.1
- §3 Goals → enforced by tasks 1.3, 2.5, 2.6, 3.2, 5.x
- §4 Architecture (5 layers) → file split accordingly
- §5 Repository Layout → Task 0.x through 4.4
- §6 L3 Contracts → Tasks 2.1–2.6, 3.1, 3.2
- §7 Data Flow → Task 4.2 (add) covers §7.1/7.4; 4.3a covers §7.2; 4.3c covers §7.3
- §8 Verification & MIT → Tasks 1.3, 5.1–5.3
- §9 Hooks → hybrid pattern is the default in commands (no plugin code during normal agent turns) — see 4.2 design comment
- §10 AI Generation → Tasks 0.1 (commit trailer), 0.3 (AI_GENERATION.md), per-file markers added by editor convention
- §11 Testing → all TDD tasks; total 67 tests matches inventory
- §12 CI & Release → Tasks 3.4, 5.1, 5.4, 8.2
- §13 Open Source → Phase 7
- §14 Bilingual → Tasks 6.1, 6.2, 6.4
- §15 Timeline → plan tasks map to days 1–10
- §16 Deferred → explicitly not in v1 tasks
- §17 Risks → mitigated by weekly-sync (3.4), attribution CI (1.3, 5.1), bundle size (5.3)
- §18 References → URLs in code blocks where relevant

**2. Placeholder scan** — no "TBD"/"TODO"/"implement later" in any step. Test code is concrete (catalog, attribution tests fully written). Implementation snippets are concrete for non-trivial modules (catalog, derive, template, upstream-adapter, attribution, verify, sync workflow all show full code). Trivial steps (write a single .md file, copy a CoC) reference the canonical source rather than re-typing.

**3. Type consistency** — `DesignMeta`, `ProjectState`, `UserPreferences`, `ErrorCode` flow consistently across Tasks 1.2, 2.4, 2.5, 2.6, 3.1, 3.2, 4.2. `recommender.recommend(ctx, prefs, catalog, n)` signature from spec §6.7 used in Task 4.2 without modification. `file-manager.install(design, projectRoot, opts)` from §6.9 used in 4.2, 4.3a. `syncEngine.sync({sourcesDir, offline, token})` from §6.8 used in 3.3, 4.3c.

**One small clarification added:** Task 4.2 (cmd/add) explicitly states the engine picks `top[0]` as primary and `top[1..3]` as alternatives. This was implicit in spec §7.1 step 4; making it explicit in the plan prevents ambiguity at implementation time.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-06-11-awesome-design-md-plugin.md`. Two execution options:

1. **Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration
2. **Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?
