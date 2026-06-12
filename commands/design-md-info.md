---
description: Show the frontmatter and flattened CSS variables for one design.
argument-hint: <slug>
---

# /design-md:info

When to use: when you want to inspect a single design's metadata and tokens before installing it.

Examples:

```
/design-md:info linear
/design-md:info stripe
```

What it does: loads the catalog, looks up `<slug>`, prints the design's name, category, tags, description, source path, and sha256, followed by a frontmatter key summary and a flattened `--group-name` to value map. Throws `DESIGN_NOT_FOUND` for unknown slugs.
