---
description: List all designs available in the local catalog.
argument-hint: (no arguments)
---

# /design-md:list

When to use: when you want to see what designs the plugin can install, before picking one with `add` or `switch`.

Examples:

```
/design-md:list
/design-md:list
```

What it does: loads `sources/upstream/awesome-design-md/catalog.json` and pretty-prints every entry's slug, category, tags, name, and description. Prints a hint to stderr when the catalog is empty (`No designs found. Run pnpm sync to fetch upstream designs.`).
