---
description: Show the frontmatter and YAML token tree for one design.
argument-hint: <slug>
---

# /design-md:info

When to use: when you want to inspect a single design's metadata and tokens before installing it.

Examples:

```
/design-md:info linear.app
/design-md:info stripe
```

What it does: loads the catalog, looks up `<slug>`, prints the design's name, category, tags, description, source path, and sha256, followed by a frontmatter key summary and the YAML token tree (colors, typography, rounded, spacing, components). Throws `DESIGN_NOT_FOUND` for unknown slugs.
