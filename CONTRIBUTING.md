# Contributing

Thanks for your interest in `awesome-design-md-plugin`. This is a thin Claude
Code plugin wrapping the upstream
[VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)
corpus (MIT). Most contributions fall into one of three buckets — pick the
one that matches your change.

> 简体中文：[CONTRIBUTING.zh-CN.md](./CONTRIBUTING.zh-CN.md)

## Setup

```bash
git clone https://github.com/<you>/awesome-design-md-plugin
cd awesome-design-md-plugin
pnpm install
pnpm test            # all tests should pass
```

Node 20+ required. The plugin runs via `tsx` — no build step.

## Where changes belong

| You want to... | Where |
|---|---|
| Add or edit a *design* (palette, typography, brand) | Upstream — open a PR against [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md). The weekly-sync workflow pulls it in here. |
| Fix a bug in the plugin itself | Here. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the 5-layer map. |
| Improve recommendation scoring, sync, commands, or CI | Here. |
| Edit `sources/upstream/awesome-design-md/<slug>/...` directly | Don't — those are verbatim upstream redistributions. Edits get clobbered on the next `pnpm sync`. |

## Three rules

1. **TDD.** Every behavior change ships with a Vitest test. RED → GREEN →
   REFACTOR. Run `pnpm test` before pushing.
2. **Conventional Commits.** `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`,
   `test:`, `ci:`, `perf:` — release-please uses commit titles to compute
   version bumps. Breaking changes use `feat!:` and explain in the body.
3. **No new dependencies casually.** The plugin's surface area is small. If
   you need a library, justify it in the PR description.

## Local verification

Before opening a PR, run the same checks CI runs:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm verify:attribution        # per-design NOTICE files present
pnpm verify:upstream-fresh     # upstream snapshot ≤ 21 days old
pnpm verify:bundle-size        # snapshot didn't grow >20%
```

## Pull request style

- Title follows Conventional Commits.
- Body answers: *what* changed, *why*, and *how to verify*.
- One logical change per PR. Drive-by refactors belong in their own PR.
- Link the spec section if you're implementing planned work
  (`docs/superpowers/specs/...`).

## Reporting bugs

Open an issue. Include reproduction steps, expected vs. actual, plugin
version (`git log -1 --format=%h`), and Node version.

## Security issues

Don't open a public issue for security — see [SECURITY.md](SECURITY.md).

## Code of Conduct

This project follows the
[Contributor Covenant v2.1](./CODE_OF_CONDUCT.md).
