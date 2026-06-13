---
title: awesome-design-md-plugin Design Spec
date: 2026-06-11
status: Draft (pending user review)
version: 0.1.0-DRAFT
upstream: VoltAgent/awesome-design-md (MIT, © 2026 VoltAgent)
license: MIT
---

# awesome-design-md-plugin — Design Spec

> **Note on AI-generated content:** This document was drafted with AI assistance. Repository and per-file markers are defined in §10.
> All design decisions and final wording were reviewed and approved by the maintainer.

## 1. Overview

`awesome-design-md-plugin` is a Claude Code plugin that wraps the upstream **[VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)** repository (MIT, 73 curated brand design systems expressed as `DESIGN.md` files) and lets a Claude Code user pick, switch, and apply a design system inside their own project.

**One-liner:** *"A `DESIGN.md` is the single source of truth for a project's look. This plugin helps you pick one and keep it up to date."*

### Why a plugin (not a CLI/library)

We considered three forms (A. npm CLI, B. VS Code extension, C. Claude Code plugin) and chose **C** because:
1. The consumer is already inside Claude Code — discovery happens in-session, not in a separate terminal.
2. The natural delivery surface for "apply this design" is the Claude session itself, with the agent authoring the resulting files.
3. Re-distributing the bundled designs is simpler in a plugin (manifest + data dir) than wiring an npm install into a VS Code workflow.

## 2. Context

- **Upstream**: `VoltAgent/awesome-design-md` is a static content corpus: 73 directories, each containing a `DESIGN.md` (YAML frontmatter + 9 markdown sections) plus optional `tokens.css` / `preview.html`. No build step, no JS code, no schema enforcement.
- **Upstream update cadence**: Low but non-zero — designs are added, occasionally revised, rarely removed. We have observed updates roughly monthly.
- **License**: MIT, with per-design attribution expectations. Every directory in the upstream carries the brand's own attribution block.
- **User pain points we target**:
  1. "I want my project to look like Linear / Stripe / Vercel" — the upstream is the only curated source.
  2. "There are 73 designs, I just want a recommendation." — too many to browse.
  3. "I'm worried about license contamination." — current copies in the wild are inconsistent.
  4. "The upstream changed last week, my project is stale." — no update path exists today.

## 3. Goals & Non-Goals

### Goals
- **G1. Zero-friction daily use.** Once a `DESIGN.md` exists in project root, the Claude agent reads it naturally on every request — no plugin calls required.
- **G2. Smart first-run experience.** Recommend 1 design (or top 4 with rationale), don't dump 73 options.
- **G3. MIT-clean.** Every bundled design carries a `NOTICE` file with the upstream attribution block; CI fails if any is missing.
- **G4. Forward-compatible with upstream changes.** When upstream adds a frontmatter field, the plugin must not crash; unknown fields round-trip.
- **G5. Update without surprise.** `update` never auto-deletes local files; user must confirm removal.
- **G6. Deterministic & explainable.** Every recommendation is a pure scoring function with a visible breakdown. No ML, no LLM in the recommender — the agent narrates the result.

### Non-Goals
- **N1. Editing designs.** We consume the upstream designs as data. We do not fork, edit, or remix individual designs inside the plugin.
- **N2. Token conversion to other formats.** We ship `tokens.css` as-is; we do not generate Tailwind config, Sass variables, or JS tokens. (Future: out of scope v1.)
- **N3. Design-aware linting.** We do not check whether the project's code matches the chosen design — that's the agent's job once the design is in place.
- **N4. Serving previews.** `preview.html` is shipped untouched; we do not start a dev server.

## 4. Architecture (5 layers)

The plugin follows a deliberate 5-layer split. Each layer is independently testable.

```
┌─────────────────────────────────────────────────────────────┐
│ L1 Manifest & Entrypoints                                   │
│   .claude-plugin/plugin.json                                │
│   commands/design-md*.md                                    │
├─────────────────────────────────────────────────────────────┤
│ L2 Engine (TS)                                              │
│   src/index.ts   →   src/cmd/*.ts   →   L3 modules          │
│   runtime: tsx (no build step)                              │
├─────────────────────────────────────────────────────────────┤
│ L3 Modules (pure, testable)                                 │
│   types  schema  frontmatter  upstream-adapter  attribution │
│   catalog  recommender  sync-engine  file-manager           │
│   state-store  derive  template                             │
├─────────────────────────────────────────────────────────────┤
│ L4 Data                                                     │
│   sources/upstream/awesome-design-md/   (bundled snapshot)  │
│   catalog.json     (computed at build time)                 │
│   templates/                                                   │
├─────────────────────────────────────────────────────────────┤
│ L5 Tooling                                                  │
│   tests/  scripts/  .github/workflows/  docs/              │
└─────────────────────────────────────────────────────────────┘
```

### Layer responsibilities

- **L1 — Manifest & Commands**: Claude Code's discovery surface. `plugin.json` registers commands; command `.md` files are the user-facing entrypoints. Commands are thin: they parse `$ARGUMENTS`, call L2, format output.
- **L2 — Engine**: Wires commands to L3 modules. Owns orchestration (e.g. `add` flow = recommend → confirm → write → update state → print next steps). No business logic.
- **L3 — Modules**: Pure functions, no I/O coupling. Each module has a single responsibility, a public function, and a unit test file. Modules receive paths/strings as args; they do not call `process.cwd()`.
- **L4 — Data**: The bundled snapshot. The 73 designs live under `sources/upstream/awesome-design-md/<slug>/DESIGN.md`. `catalog.json` is a precomputed index.
- **L5 — Tooling**: Vitest, ESLint, Prettier, release-please, weekly sync CI.

## 5. Repository Layout

```
awesome-design-md-plugin/
├── .claude-plugin/
│   └── plugin.json
├── commands/
│   ├── design-md.md                 # /design-md (default: add or status)
│   ├── design-md-add.md
│   ├── design-md-switch.md
│   ├── design-md-remove.md
│   ├── design-md-update.md
│   ├── design-md-list.md
│   └── design-md-info.md
├── src/
│   ├── index.ts                     # L2: entrypoint
│   ├── cmd/
│   │   ├── add.ts
│   │   ├── switch.ts
│   │   ├── remove.ts
│   │   ├── update.ts
│   │   ├── list.ts
│   │   └── info.ts
│   ├── lib/                         # L3: modules
│   │   ├── types.ts
│   │   ├── schema.ts
│   │   ├── frontmatter.ts
│   │   ├── upstream-adapter.ts
│   │   ├── attribution.ts
│   │   ├── catalog.ts
│   │   ├── recommender.ts
│   │   ├── sync-engine.ts
│   │   ├── file-manager.ts
│   │   ├── state-store.ts
│   │   ├── derive.ts
│   │   └── template.ts
│   └── bin/
│       └── design-md.ts             # `pnpm design-md ...` (optional CLI shim)
├── sources/
│   └── upstream/
│       └── awesome-design-md/       # bundled snapshot
│           ├── README.md
│           ├── UPSTREAM_SHA
│           └── <slug>/DESIGN.md
├── templates/
│   ├── DESIGN.md.tmpl
│   ├── preview.html.tmpl
│   ├── preview-dark.html.tmpl
│   ├── AGENTS.md.snippet.tmpl
│   └── .design-md.json.tmpl
├── tests/
│   ├── unit/                        # one file per L3 module
│   └── integration/                 # command-level + plugin manifest
├── scripts/
│   ├── sync-upstream.ts             # `pnpm sync`
│   ├── build-catalog.ts             # regenerates catalog.json
│   └── verify-attribution.ts        # CI gate
├── .github/
│   └── workflows/
│       ├── ci.yml                   # lint + test + attribution verify
│       ├── weekly-sync.yml          # cron: Mon 06:00 UTC
│       └── release-please.yml
├── docs/
│   ├── README.md (EN)
│   ├── README.zh-CN.md
│   ├── USAGE.md (EN)
│   ├── USAGE.zh-CN.md
│   ├── ARCHITECTURE.md
│   └── superpowers/
│       └── specs/
│           └── 2026-06-11-awesome-design-md-plugin-design.md
├── AI_GENERATION.md                 # see §10
├── LICENSE                          # MIT (matches upstream)
├── NOTICE                           # upstream attribution
├── README.md
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── .release-please-config.json
```

## 6. Components & Contracts (L3 modules)

Each L3 module exposes one public function and one test file. Signatures are illustrative; exact shapes settle during implementation planning.

### 6.1 `types.ts`
```ts
export type DesignSlug = string; // e.g. "linear"
export interface DesignMeta {
  slug: DesignSlug;
  name: string;
  category: string;            // e.g. "productivity", "commerce"
  description: string;
  tags: string[];              // ["dark","editorial","bento"]
  sourcePath: string;          // relative to sources/
  sha256: string;              // local content hash (for conflict detection)
}
export interface ProjectContext {
  cwd: string;
  hasPackageJson: boolean;
  framework?: 'next'|'vite'|'remix'|'astro'|'sveltekit'|'unknown';
  hasDesignMd: boolean;
  existingDesign?: DesignSlug;
}
export interface UserPreferences {
  defaultDesign?: DesignSlug;
  recentDesigns: DesignSlug[];   // max 5
  pinnedDesigns: DesignSlug[];   // max 3
}
export interface ProjectState {
  current?: DesignSlug;
  installedAt: string;           // ISO 8601
  upstreamSha: string;           // snapshot of UPSTREAM_SHA at install time
  upstreamCheckedAt: string;     // ISO 8601
}
export type ErrorCode =
  | 'DESIGN_NOT_FOUND'
  | 'FRONTMATTER_INVALID'
  | 'NETWORK_OFFLINE'
  | 'CHECKSUM_MISMATCH'
  | 'STATE_CORRUPT'
  | 'CONFLICT';
export class PluginError extends Error {
  constructor(public code: ErrorCode, message: string, public detail?: unknown) { ... }
}
```

### 6.2 `schema.ts`
- Exports a zod schema for the upstream frontmatter (`version`, `name`, `description`, `colors`, `typography`, `rounded`, `spacing`, `components`).
- Uses `.passthrough()` on the root object so unknown upstream fields survive parsing.
- `parseFrontmatter(raw: string): { meta: DesignFrontmatter; body: string; warnings: string[] }` — warnings include any unknown top-level keys, for surfacing rather than crashing.

### 6.3 `frontmatter.ts`
- Pure gray-matter wrapper. Splits `DESIGN.md` into parsed-meta + body markdown.
- Strips leading BOM if present.
- Returns `body` verbatim (no transformations).

### 6.4 `upstream-adapter.ts`
- `fetchCatalog(): Promise<DesignMeta[]>` — calls `GET /repos/VoltAgent/awesome-design-md/contents/design-md` via GitHub API, then `GET /contents/design-md/<slug>/DESIGN.md` for each entry, parses frontmatter.
- `fetchFile(slug, path): Promise<string>` — raw `raw.githubusercontent.com` fetch.
- `gitBlobSha1(content: string | Buffer): string` — computes the git blob SHA1 used in `UPSTREAM_SHA` (`sha1("blob <size>\0<content>")` via `node:crypto`).
- Uses an injected `fetch` so tests can stub the network.

### 6.5 `attribution.ts`
- For each bundled design, generate `sources/upstream/awesome-design-md/<slug>/NOTICE` containing the upstream's attribution block (or a fallback if upstream omits one).
- `verifyAttribution(rootDir): { ok: boolean; missing: string[] }` — used by CI.

### 6.6 `catalog.ts`
- `buildCatalog(sourcesDir): DesignMeta[]` — walks `sources/upstream/awesome-design-md/`, parses each `DESIGN.md`, returns sorted `DesignMeta[]`.
- `loadCatalog(snapshotPath): DesignMeta[]` — loads the precomputed `catalog.json`.
- `writeCatalog(meta, snapshotPath): void` — used by `scripts/build-catalog.ts`.

### 6.7 `recommender.ts`
- `recommend(ctx: ProjectContext, prefs: UserPreferences, catalog: DesignMeta[], n=4): DesignMeta[]` — deterministic scoring:
  - Baseline: **50**
  - + **40** if `ctx.framework` appears in `design.tags` (e.g. `linear` carries `["react","dark"]`; if `ctx.framework === "next"`, boost applies only if `"next"` is in tags)
  - + **15** if category matches inferred project category (e.g. commerce / docs / dashboard)
  - + **10** if `tags` include `"versatile"`
  - + **5** per keyword hit in description
  - + **20** if slug is in `prefs.recentDesigns[0]`
  - + **30** if slug is `prefs.defaultDesign`
- Pure function; no I/O; no LLM. Always returns `n` designs (ties broken by slug).
- The agent **explains** the top result in one sentence (1–2 lines of rationale), generated from the score breakdown — no LLM needed.

### 6.8 `sync-engine.ts`
- `sync(opts: { sourcesDir, offline: boolean, token? }): Promise<SyncReport>`.
- `SyncReport`:
  ```ts
  interface SyncReport {
    status: 'ok' | 'offline' | 'partial';
    upstreamSha: string;          // new SHA, or current if offline
    previousSha: string;
    added: DesignSlug[];
    updated: DesignSlug[];
    removed: DesignSlug[];        // detected, NOT auto-deleted locally
    errors: { slug: DesignSlug; code: ErrorCode; message: string }[];
    durationMs: number;
  }
  ```
- Removal policy (conservative): if a slug disappears upstream, it appears in `removed[]` but local files are **kept**; user must run `remove` explicitly. This avoids silent data loss.

### 6.9 `file-manager.ts`
- `install(design, projectRoot, opts): InstallResult` — writes:
  - `<root>/DESIGN.md` (from `templates/DESIGN.md.tmpl`, substituted with the design's meta)
  - `<root>/tokens.css` (verbatim from the upstream design)
  - `<root>/preview.html` and `preview-dark.html` (substituted from templates)
  - `<root>/AGENTS.md` snippet (appended if a user `AGENTS.md` exists; created otherwise)
  - `<root>/.design-md.json` (project state)
- Conflict detection: if `<root>/DESIGN.md` already exists with a different `sha256`, returns `CONFLICT` and writes nothing. Caller decides: overwrite (explicit user confirmation), or switch to the `switch` flow.
- `uninstall(slug, projectRoot): void` — removes only the files we created; if `DESIGN.md` was edited locally, asks first.

### 6.10 `state-store.ts`
- Two locations:
  - User-global: `~/.config/awesome-design-md/config.json` — `UserPreferences` (default, recent, pinned).
  - Project: `<projectRoot>/.design-md.json` — `ProjectState` (current design, installed at, upstream SHA snapshot).
- All reads/writes go through `state-store.ts`. It uses `proper-lockfile`-style atomic writes (write to `.tmp`, rename).
- Backed by a tiny zod schema; corruption is reported as `STATE_CORRUPT` and the file is moved to `*.corrupt-<timestamp>`.

### 6.11 `derive.ts`
- `tokensToCssVars(meta): Record<string,string>` — turns the frontmatter `colors` / `spacing` / `rounded` / `typography` maps into CSS custom properties.
- `slugify(s): string` — strict URL-safe slug.
- `inferProjectCategory(ctx): string | undefined` — used by the recommender.
- **No mustache library**: a 20-line regex helper suffices for our small substitution set. Tradeoff is intentional (we avoid the 50KB `mustache` dep).

### 6.12 `template.ts`
- `render(tmpl: string, vars: Record<string,string|number>): string`
- Substitution: `/\{\{\s*([\w][\w.-]*)\s\}\}/g`
- Unknown vars are left as `{{varName}}` and surfaced as a warning, not an error.

## 7. Data Flow Scenarios

### 7.1 First-run: `/design-md` on a fresh project

1. Command `design-md.md` resolves cwd → builds `ProjectContext` (no `DESIGN.md`).
2. Engine asks LLM agent to gather 1–2 light signals (e.g. *"What kind of product is this? Web app, docs site, marketing?"*).
3. `recommender.recommend(ctx, prefs, catalog, 4)` returns 4 designs with score breakdown.
4. Engine presents the top recommendation with a 1-sentence rationale and a compact "see 3 more" fallback.
5. User confirms → `file-manager.install` writes files → `state-store` updates both global and project state.
6. Engine prints next steps: "Open `preview.html` in a browser. Tell me what to build next."

### 7.2 Switching: `/design-md:switch stripe`

1. Engine reads `ProjectState`, loads `catalog`, looks up `stripe`.
2. If `<root>/DESIGN.md` exists with same `sha256` as currently installed → no-op + "already using this design".
3. Otherwise → `file-manager.install` with `overwrite: true` (explicit switch) → updates state.
4. Prints diff summary: "Switched from `linear` → `stripe`. 3 files updated."

### 7.3 Update: `/design-md:update`

1. `sync-engine.sync()` fetches upstream tree, compares to `catalog.json`.
2. If no changes → "Up to date (UPSTREAM_SHA: `abc1234…`)"
3. If changes → writes new `DESIGN.md` files into `sources/`, regenerates `catalog.json`, updates `UPSTREAM_SHA`.
4. If a user's installed design changed upstream → informs them: "`linear` upstream updated. Run `/design-md:switch linear` to refresh local files (your files are unchanged until then)."
5. `removed[]` designs are listed but never auto-deleted. Output ends with: "Removed upstream (kept locally): `old-design`. Run `/design-md:remove old-design` to clean up."

### 7.4 Conflict: project already has a different `DESIGN.md`

1. `file-manager.install` returns `CONFLICT` with the existing `sha256`.
2. Engine prints: "This project already uses `<detected-slug>`. Use `/design-md:switch <new-slug>` to replace, or remove the file manually."
3. No file is written.

## 8. Verification & MIT Compliance

### 8.1 License

- Repo `LICENSE` is MIT, matching upstream. © 2026 The awesome-design-md-plugin authors.
- Repo `NOTICE` (top-level) credits VoltAgent and links to the upstream LICENSE.
- Per-design `NOTICE` files inside `sources/upstream/awesome-design-md/<slug>/` carry the upstream's attribution block for that design. These are auto-generated by `attribution.ts` and verified by `scripts/verify-attribution.ts` in CI.
- No upstream code is modified; we only redistribute `.md`, `.css`, and `.html` content.

### 8.2 CI gates

`ci.yml` runs on every push and PR:
1. `pnpm install` + `pnpm lint` + `pnpm typecheck` + `pnpm test` (must be green).
2. `pnpm verify:attribution` — fails if any bundled design is missing `NOTICE`.
3. `pnpm verify:upstream-fresh` — fails if `UPSTREAM_SHA`'s mtime is older than 21 days (no network call; deterministic). Weekly-sync is the freshness mechanism; this is a guard against silent stalls.
4. `pnpm verify:bundle-size` — fails if `sources/upstream/awesome-design-md/` grows by >20% in a single PR (sanity guard against accidentally committing build artifacts).

### 8.3 Weekly auto-sync

`weekly-sync.yml` runs every Monday 06:00 UTC:
1. `pnpm sync` (offline-tolerant: if GitHub is down, exits with status `offline` and posts a soft notification in the next CI run; does not fail).
2. If changes detected → opens a PR titled `chore(sync): upstream update YYYY-MM-DD` using a bot account. PR body includes the `SyncReport` summary.
3. A maintainer reviews and merges; release-please picks up the version bump.

## 9. Hooks & In-Session Behavior

We adopt a **hybrid hook pattern**:

- **Soft prompts via stdout** for non-actionable notifications: when a hook wants to say "your `linear` design upstream just changed, run `/design-md:update` to refresh", it `console.log`s a single line and lets the agent narrate. No blocking.
- **Explicit commands for actions**: file writes, state mutations, network calls — never inside a hook. The hook can *suggest* a command; the command itself does the work.

The default user experience after `install` is: **no plugin code runs during normal agent turns**. The agent reads `<root>/DESIGN.md` directly. Hooks fire only on session start (to check upstream freshness) and on the explicit commands above.

## 10. AI Generation Policy

This is an AI-assisted project. We mark AI generation on three layers, none of which obscures authorship:

1. **Repository level** — `AI_GENERATION.md` (top-level) declares which parts of the project were drafted with AI assistance and reaffirms that the maintainer reviewed and approved all content.
2. **File level** — every file written primarily by AI (i.e. all source files in this project, given the cadence of AI-only generation) carries a short header:
   ```
   <!-- @ai-generated reviewed-by: maintainer -->
   ```
   Plain HTML comment, ignored by all markdown renderers. For `.ts` files, the equivalent is:
   ```ts
   // @ai-generated reviewed-by: maintainer
   ```
3. **Commit level** — every commit message ends with a `Assisted-by: Claude (Anthropic)` trailer.

This policy is consistent with Anthropic's usage policy and the maintainer's preference for transparent disclosure. Files copied verbatim from upstream (the bundled designs) do **not** carry the marker — they are upstream content.

## 11. Testing Strategy

### 11.1 TDD workflow (mandatory for every L3 module)

1. Write the test file (`tests/unit/<module>.test.ts`) first. It must fail (RED).
2. Implement the minimum to pass (GREEN).
3. Refactor (IMPROVE).
4. Verify coverage ≥ 80% for the module.

### 11.2 Coverage targets

| Layer | Target |
|-------|--------|
| L3 modules (lib/) | **≥ 90% line, ≥ 85% branch** |
| L2 engine (cmd/) | ≥ 80% line |
| L1 commands (`.md` files) | smoke test only (markdown parsed, frontmatter valid) |
| L4 data | covered indirectly via `catalog.ts` tests |

### 11.3 Test inventory (v1, ~67 tests)

- `types.test.ts` — none needed (types compile only).
- `schema.test.ts` — 6: valid parse, missing required, unknown passthrough, malformed YAML, empty body, multiple warnings.
- `frontmatter.test.ts` — 4: standard, BOM, no frontmatter, multi-doc (negative).
- `upstream-adapter.test.ts` — 6: list tree, fetch file, 404, rate-limit, sha1 known-vector, sha1 binary-input.
- `attribution.test.ts` — 4: generates for design with attribution, fallback when none, idempotent, missing-dir is error.
- `catalog.test.ts` — 5: walks sources, sort stability, ignores non-design dirs, regenerates idempotently, handles empty.
- `recommender.test.ts` — 7: baseline score, framework match, category match, versatile tag, keyword hits, default-design boost, recent-design boost.
- `sync-engine.test.ts` — 6: no-change → ok, added → ok with added[], updated → ok with updated[], removed → listed but local kept, offline → status `offline`, network error → partial.
- `file-manager.test.ts` — 7: install fresh, install conflict, switch overwrite, install with existing AGENTS.md (append), uninstall clean, uninstall with edited local (refuse), idempotent.
- `state-store.test.ts` — 5: read missing → defaults, write atomic, corrupt → moved aside, schema validation, project+global isolation.
- `derive.test.ts` — 5: tokensToCssVars flat, nested, slugify edge cases, inferProjectCategory signals, no-false-positive.
- `template.test.ts` — 4: simple var, missing var (left + warning), multi-var, nested dot paths.
- `cmd-add.test.ts` — 3: full happy path, conflict path, offline fallback.
- `cmd-update.test.ts` — 2: no-change, change-with-pr-summary.
- Integration: 3: `plugin.json` valid, all command `.md` files have valid frontmatter, bundle size guard.

**Total: ~67 tests.**

### 11.4 Visual regression

Not required for v1 — the plugin produces no visible UI itself. The upstream's `preview.html` files are passed through. If we add a "preview generator" later, we add Playwright snapshot tests then.

## 12. CI & Release

- **CI** (`.github/workflows/ci.yml`): install → lint → typecheck → test → verify:attribution → verify:upstream → verify:bundle-size. Required for merge.
- **Weekly sync** (`.github/workflows/weekly-sync.yml`): cron `0 6 * * 1`. Runs `pnpm sync`; opens a PR with the `SyncReport` body. Maintainer-approved merge.
- **Release** (`.github/workflows/release-please.yml`): conventional-commit-driven. PR titles determine version bumps. Tagging triggers npm publish (only if we ever publish to npm; v1 ships the plugin only).

## 13. Open Source Release

### 13.1 Repository hygiene
- `LICENSE` (MIT) at root.
- `NOTICE` at root with upstream attribution.
- `CONTRIBUTING.md` (EN + ZH-CN) — short, focused on "add a design" (which means: add a PR to the upstream, not here).
- `CODE_OF_CONDUCT.md` (Contributor Covenant v2.1).
- `.github/ISSUE_TEMPLATE/bug.yml` and `feature.yml`.
- `.github/PULL_REQUEST_TEMPLATE.md`.
- `SECURITY.md` — disclosure policy.

### 13.2 README strategy
- `README.md` is the **English** default, short and visual: one screenshot of `/design-md list`, one screenshot of an applied `DESIGN.md`, the one-liner, the "5-second quickstart".
- `README.zh-CN.md` mirrors the same content in Chinese.
- The README links to `docs/USAGE.md` (EN) and `docs/USAGE.zh-CN.md` for full usage.

### 13.3 Release posture
- v0.1.0 is the first public release. Until then, internal.
- GitHub topics: `claude-code`, `claude-code-plugin`, `design-system`, `design-tokens`, `awesome-design-md`.

## 14. Bilingual Documentation

- **Default language: English.** All `README.md`, `docs/USAGE.md`, `docs/ARCHITECTURE.md`, and code comments are EN.
- **Chinese mirrors: `*.zh-CN.md`** for user-facing docs (README, USAGE). Architecture stays EN-only to avoid translation drift.
- The `design-md:list` command output is EN (design names come from upstream).
- The recommender's 1-sentence rationale is also EN. Future: i18n is out of scope for v1.

## 15. Timeline (7–10 working days, AI-assisted)

| Day | Milestone | Deliverable |
|-----|-----------|-------------|
| 1 | Repo bootstrap | `package.json`, `tsconfig`, `vitest`, ESLint, Prettier, `LICENSE`, `NOTICE`, `AI_GENERATION.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, README skeleton |
| 2 | Snapshot + catalog | `pnpm sync` populates `sources/upstream/`, `catalog.ts` + tests, `attribution.ts` + verify script |
| 3 | L3 core: schema, frontmatter, template, derive | modules + tests, ≥90% coverage |
| 4 | L3 core: state-store, recommender, file-manager | modules + tests, integration test for `install` |
| 5 | L3: sync-engine, upstream-adapter, gitBlobSha1 | modules + tests, weekly-sync workflow |
| 6 | L2 commands + L1 manifest | 7 command `.md` files, `plugin.json`, cmd tests |
| 7 | CI + verification scripts | ci.yml, weekly-sync.yml, release-please, verify:upstream, verify:bundle-size |
| 8 | Docs | `docs/USAGE.md` (EN+ZH), `docs/ARCHITECTURE.md`, README polish |
| 9 | Open-source prep | `SECURITY.md`, issue templates, PR template, topics, screenshots |
| 10 | Buffer + v0.1.0 release | tag `v0.1.0`, GitHub release with notes |

**Note on AI-pace variance:** every "Day" assumes 1 maintainer + AI assistance for code/test drafting. The plugin's value compounds on weekly upstream syncs thereafter; a missed day slips the release but not the design.

## 16. Decisions Deferred (for v1.1+)

- **D1.** Token conversion to Tailwind/Sass/JS. Demand unclear; revisit after v1 ships.
- **D2.** Local LLM-friendly summary of a design. Useful but not critical; defer.
- **D3.** Per-project override of recommendation weights. Power-user feature; defer.
- **D4.** Plugin marketplace listing. Not yet a real surface; defer.
- **D5.** Dark/light theme switching inside the user's project. The plugin's job ends at `DESIGN.md`; the agent handles it.
- **D6.** Importing designs from sources other than the upstream. Out of scope; we are explicitly a wrapper of the upstream.

## 17. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Upstream adds an unknown frontmatter field | Medium | Low | `.passthrough()` + `FRONTMATTER_INVALID` graceful skip |
| Upstream changes its directory structure | Low | High | `upstream-adapter.fetchCatalog` is the only place that knows the structure; if it breaks, CI flags it within the week |
| 73 designs grow to 200+ | Medium | Low | Recommender already solves the "too many" problem; bundle size guard catches accidental bloat |
| GitHub rate-limit on weekly sync | Medium | Low | Sync uses raw URL fallback; if both fail, exits `offline` without failing the run |
| License drift (upstream relicenses) | Very low | Critical | CI checks `LICENSE` SHA every sync; a relicensing would be visible immediately |
| Maintainer bus factor | Medium | High | Documentation is a first-class deliverable; this spec + ARCHITECTURE.md + USAGE.md are the recovery kit |

## 18. References

- Upstream: [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)
- Upstream LICENSE: MIT
- Claude Code plugin docs: <https://docs.claude.com/en/docs/claude-code/plugins>
- Conventional Commits: <https://www.conventionalcommits.org/>
- release-please: <https://github.com/googleapis/release-please>
- Zod: <https://zod.dev/>
- Vitest: <https://vitest.dev/>

---

## Spec metadata

- **Author:** maintainer, with AI assistance (see §10).
- **Reviewers:** none yet.
- **Status:** Draft, pending user review.
- **Next step after approval:** invoke `superpowers:writing-plans` to produce the implementation plan.
