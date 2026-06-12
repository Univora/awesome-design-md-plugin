---
description: Sync upstream design files and refresh the local catalog.
argument-hint: [--offline]
---

# /design-md:update

When to use: weekly, or whenever you want to pick up new / updated / removed designs from the upstream VoltAgent/awesome-design-md repo.

Examples:

```
/design-md:update
/design-md:update --offline
```

What it does: runs `sync-engine.sync`. On a normal sync it writes fresh `DESIGN.md` files into `sources/`, regenerates `catalog.json` and `UPSTREAM_SHA`, refreshes per-design `NOTICE` files, and prints a `SyncReport` (status, added, updated, removed, errors). With `--offline` it returns the cached report without network access.
