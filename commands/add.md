---
description: Alias for /design-md:apply — recommend and install a design into the project.
argument-hint: (no arguments)
---

# /design-md:add

> **Alias for [`/design-md:apply`](./apply.md).** Both slash commands invoke the same `runApply` helper in `src/cmd/apply.ts`; the in-session behavior is identical. Prefer `/design-md:apply` in new docs — `/design-md:add` is kept for back-compat with the old command name.

When to use: same as `/design-md:apply` — when the project has no design installed yet and you want the recommender to pick one.

Examples:

```
/design-md:add
/design-md:apply
```

What it does: see [`/design-md:apply`](./apply.md). The catalog load, recommender, install, and state write all happen inside `runApply`; this slash command is just a second entry-point to it.
