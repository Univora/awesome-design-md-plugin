# Usage

A Claude Code plugin that wraps
[VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)
(MIT, 73 curated brand design systems) and lets you apply a `DESIGN.md`
to your project with smart recommendations.

## Quickstart (30 seconds)

From your project root, ask the agent:

```text
/design-md
```

The plugin recommends up to 4 designs based on what it can detect
about your project. Confirm the top pick, and the chosen `DESIGN.md`
is copied to `design-md/<slug>/DESIGN.md` in your project root.

Then open `design-md/<slug>/preview.html` in a browser to see the
design rendered with sample content.

## Install

### Prerequisites

- Claude Code with `claude plugin` CLI support (the marketplace / install commands ship in current versions)
- Network access to `github.com`

### From the public marketplace (recommended for users)

```bash
claude plugin marketplace add Univora/awesome-design-md-plugin
claude plugin install design-md@awesome-design-md-plugin
```

Then from your project root, run `/design-md`.

### From a local clone (for development)

```bash
git clone https://github.com/Univora/awesome-design-md-plugin.git
cd awesome-design-md-plugin
claude plugin marketplace add ./
claude plugin install design-md@awesome-design-md-plugin
```

Both the local dev install and the public install use the same marketplace name (`awesome-design-md-plugin`). Claude Code only allows one marketplace per name, so remove the other (`claude plugin marketplace remove awesome-design-md-plugin`) before switching between dev and public.

### Verify

```bash
claude plugin list
```

`design-md` should appear in the list.

## Commands

All commands are slash-commands inside Claude Code.

| Command | What it does |
|---|---|
| `/design-md` | Detect project context, recommend up to 4 designs, confirm + install the top pick. |
| `/design-md:list` | List every bundled design with name, category, and tags. |
| `/design-md:info <slug>` | Show one design's full frontmatter + a flat list of its design tokens (CSS variables). |
| `/design-md:switch <slug>` | Replace the currently-installed design with a different one. No-op if the installed bytes already match the upstream sha256. |
| `/design-md:remove <slug>` | Delete the design's `design-md/<slug>/` directory and strip its entry from the project's AGENTS.md. |
| `/design-md:update` | Pull the latest from upstream, regenerate the bundled snapshot, and tell you which installed designs changed. |

Argument hints: `<slug>` is required for `info` / `switch` / `remove`.
The other three take no arguments.

## Examples

Get a recommendation and apply it:

```text
/design-md
```

List every design:

```text
/design-md:list
```

Inspect a specific design's tokens before applying:

```text
/design-md:info linear
```

Switch from one design to another:

```text
/design-md:switch stripe
```

Remove the currently-installed design:

```text
/design-md:remove linear
```

Pull upstream updates (weekly-sync does this automatically too):

```text
/design-md:update
```

## How a DESIGN.md is generated

Upstream's `DESIGN.md` files follow a hand-curated, prose-first shape
with YAML frontmatter. When the plugin recommends a design, the agent
reads the chosen `DESIGN.md` in the current session — the design is
the *context*, not a generated artifact. The plugin's job is to:

1. Pick the right design (recommender)
2. Copy the source files into your project (file-manager)
3. Track what was installed and at which version (state-store)

No LLM rewrites the design tokens. You get exactly what upstream
shipped, plus a per-design `NOTICE` with attribution.

## Updating the upstream

The plugin bundles a snapshot of upstream under
`sources/upstream/awesome-design-md/`. A weekly GitHub Actions
workflow runs `pnpm sync` and opens a PR titled
`chore(sync): upstream update YYYY-MM-DD` if the catalog changed.

To run the sync locally:

```bash
GITHUB_TOKEN=<your_token> pnpm sync
```

Without a token the script runs in offline mode and reports the
existing cache. The weekly workflow has a token and runs online.

## Troubleshooting

### "Design not found: <slug>"

The slug you typed doesn't match anything in the bundled catalog.
Run `/design-md:list` to see available slugs.

### "Local copy of <slug> has been edited"

You modified `design-md/<slug>/DESIGN.md` by hand. The plugin
refuses to overwrite local edits to prevent silent data loss. To
force-replace with the upstream version:

```text
/design-md:switch <slug>     # overwrites if you confirm
```

Or to keep your changes, manually resolve the diff in your editor
before re-running.

### "INSTALL_CONFLICT"

Your project already has a design installed. Use `/design-md:switch`
to replace it, or `/design-md:remove` first if you want a clean slate.

### Sync says "OFFLINE_NO_CACHE"

You ran `pnpm sync` in a fresh clone without a `GITHUB_TOKEN` and
without the bundled snapshot. The weekly-sync workflow seeds the
cache; for local development either set `GITHUB_TOKEN` or use a
clone that already has the snapshot.

## How attribution works

The plugin is a thin redistribution layer. Every bundled design
carries a `NOTICE` file in its directory that credits the upstream
`VoltAgent/awesome-design-md` repository and the design's specific
attribution line. The repo root has a top-level `NOTICE` linking
the upstream LICENSE (MIT).

The plugin never modifies upstream content. We redistribute
`.md`, `.css`, and `.html` files verbatim. See `LICENSE` and
`NOTICE` for the full attribution chain.

## See also

- [ARCHITECTURE.md](ARCHITECTURE.md) — 5-layer architecture, data flow, MIT compliance model.
- `commands/*.md` — the source of truth for each command's in-session behavior.
- `docs/superpowers/specs/2026-06-11-awesome-design-md-plugin-design.md` — the full design spec.
