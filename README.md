# awesome-design-md-plugin

> A Claude Code plugin that wraps the upstream
> [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) corpus
> (MIT, 73 curated brand design systems) and lets you apply a `DESIGN.md` to
> your project with smart recommendations.

## Quickstart

From your project root, ask the agent:

```text
/design-md
```

The plugin detects what kind of project you're in, recommends up to 4 designs,
and — once you confirm the top pick — copies its `DESIGN.md`, `tokens.css`,
and `preview.html` into `design-md/<slug>/`. Open
`design-md/<slug>/preview.html` to see the design rendered with sample
content.

## Commands

| Command | What it does |
|---|---|
| `/design-md` | Detect, recommend, install the top pick. |
| `/design-md:list` | List every bundled design. |
| `/design-md:info <slug>` | Show one design's frontmatter + tokens. |
| `/design-md:switch <slug>` | Replace the installed design. |
| `/design-md:remove <slug>` | Uninstall the current design. |
| `/design-md:update` | Pull the latest snapshot from upstream. |

## Docs

- [docs/USAGE.md](docs/USAGE.md) — full usage guide (English)
- [docs/USAGE.zh-CN.md](docs/USAGE.zh-CN.md) — full usage guide (简体中文)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — 5-layer architecture, data flow, MIT compliance

## Attribution

The plugin is a thin redistribution layer over
[VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md).
Every bundled design has a per-directory `NOTICE`; the repo root `NOTICE`
links the upstream `LICENSE`. No design content is modified.

## License

MIT — see [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE).
