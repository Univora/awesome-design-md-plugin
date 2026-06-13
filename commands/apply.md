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

What it does: builds a `ProjectContext` for the current project, calls the deterministic `runApply` helper in `src/cmd/apply.ts`, surfaces the top candidate plus the alternatives it returns, asks the user to confirm, and then reports the `next` line that `runApply` prints. The catalog load, recommender, install, and state write all happen inside `runApply` — do not re-implement them in this session.
