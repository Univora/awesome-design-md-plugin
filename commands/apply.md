---
description: Get a design-system recommendation and apply it to the current project.
argument-hint: (no arguments)
---

# /design-md:apply

When to use: when you want to apply a curated `DESIGN.md` to the current project for the first time.

Examples:

```
/design-md
/design-md
```

What it does: detects the project context (framework, category), runs the recommender against the local catalog, surfaces the top match plus up to three alternatives, and (after you confirm) installs the design, writes project + global state, and prints the next step (`open design-md/<slug>/preview.html`).
