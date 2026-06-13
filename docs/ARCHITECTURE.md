# Architecture

A 5-layer plugin that wraps the upstream `VoltAgent/awesome-design-md`
corpus. Each layer has a single responsibility and is independently
testable. This document is the *distilled* version of the design spec
— see `docs/superpowers/specs/2026-06-11-awesome-design-md-plugin-design.md`
for the full rationale.

## The 5 layers

```
┌─────────────────────────────────────────────────────────────┐
│ L1 Manifest & Commands                                       │
│   .claude-plugin/plugin.json                                │
│   commands/design-md*.md                                    │
├─────────────────────────────────────────────────────────────┤
│ L2 Engine (TypeScript)                                       │
│   src/index.ts  →  src/cmd/*.ts  →  L3 modules              │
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
├─────────────────────────────────────────────────────────────┤
│ L5 Tooling                                                  │
│   tests/  scripts/  .github/workflows/  docs/              │
└─────────────────────────────────────────────────────────────┘
```

## Layer responsibilities

- **L1 — Manifest & Commands**: Claude Code's discovery surface.
  `plugin.json` registers the plugin; command `.md` files are
  user-facing entrypoints. Commands are thin: they describe
  intent, the L2 engine does the work.
- **L2 — Engine** (`src/cmd/*.ts`): Orchestration only. The
  `add` flow is *recommend → confirm → write → update state →
  print next steps*; no business logic lives here.
- **L3 — Modules** (`src/lib/*.ts`): Pure functions, no I/O
  coupling. Each module has one responsibility, one public
  function, and one unit test file. Modules receive paths and
  strings as arguments; they never call `process.cwd()`.
- **L4 — Data**: The bundled snapshot. ~73 designs live under
  `sources/upstream/awesome-design-md/<slug>/DESIGN.md`.
  `catalog.json` is a precomputed index regenerated on every
  sync.
- **L5 — Tooling**: Vitest, ESLint, Prettier, release-please,
  the weekly-sync CI workflow, and the verify scripts that gate
  the bundle.

## Data flow: the `add` command

The spec's §7.1 scenario, condensed:

1. **Detect context** — L2 reads `<root>/DESIGN.md` if present,
   infers framework/category from filenames in `<root>`.
2. **Recommend** — L3 `recommender.recommend(ctx, prefs, catalog, 4)`
   scores every design and returns the top 4.
3. **Confirm** — L2 prints the top pick with a 1-sentence rationale
   and asks the user to confirm via the agent.
4. **Install** — L3 `file-manager.install` copies
   `sources/<slug>/{DESIGN.md,tokens.css,preview.html}` into
   `<root>/design-md/<slug>/`, writes a per-design `NOTICE`, and
   records the install in `<root>/.design-md/state.json`.
5. **State** — L3 `state-store` updates both the project state
   (installed designs) and the global `~/.config/awesome-design-md/`
   preferences (recent slugs, default slug).

## Data flow: the `update` command

1. L2 calls L3 `sync-engine.sync(sourcesDir, offline, token?)`.
2. L3 `upstream-adapter` fetches the upstream tree from
   `api.github.com/repos/VoltAgent/awesome-design-md` and the raw
   `DESIGN.md` files for each slug.
3. L3 `sync-engine` diffs the new tree against the existing
   `catalog.json` and reports `added` / `updated` / `removed`.
4. L3 `attribution.ensureNotice` backfills any missing per-slug
   `NOTICE` files.
5. L3 `catalog.buildCatalog` regenerates `catalog.json`.
6. L2 prints the `SyncReport` summary.

The `removed` set is **detection-only**: upstream-removed designs
are listed but never auto-deleted locally. Users opt in via
`/design-md:remove <slug>`.

## MIT compliance

The plugin is a thin redistribution layer. Three guarantees:

1. **No modification of upstream content**. We redistribute
   `.md`, `.css`, and `.html` files verbatim. Verification:
   `pnpm verify:attribution` (CI gate).
2. **Per-design attribution**. Every bundled design has a
   `NOTICE` in its directory; the repo root has a top-level
   `NOTICE` linking upstream LICENSE (MIT).
3. **Freshness guard**. `pnpm verify:upstream-fresh` fails CI if
   `UPSTREAM_SHA`'s mtime is older than 21 days. The weekly-sync
   workflow is the freshness mechanism; this is a stall guard.
4. **Bundle size guard**. `pnpm verify:bundle-size` fails CI if
   `sources/upstream/awesome-design-md/` grows by more than 20%
   in a single commit. Sanity check against accidentally
   committing build artifacts.

## Why tsx (no build step)

The plugin runs on Node 20+ via `tsx`. We considered esbuild and
tsc compilation but chose tsx for:

- **Zero install time** for users — `pnpm install` is enough
- **Faster iteration** during development
- **Simpler debugging** — source maps work out of the box

Trade-off: slightly slower cold start (~200ms). For a plugin
that runs on demand, this is invisible.

## See also

- [USAGE.md](USAGE.md) — how to use the plugin.
- `docs/superpowers/specs/2026-06-11-awesome-design-md-plugin-design.md` — the full design spec, including deferred decisions and risks.
- `commands/*.md` — the user-facing command files.
