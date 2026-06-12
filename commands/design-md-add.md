---
description: Recommend a design and install it into the project.
argument-hint: (no arguments)
---

# /design-md:add

When to use: when the project has no design installed yet and you want the recommender to pick one.

Examples:

```
/design-md:add
/design-md:add
```

What it does: loads the catalog, scores it against the current `ProjectContext` and recent preferences, shows the top candidate plus alternatives, asks for confirmation, then calls `file-manager.install` and updates project + global state. Throws `INSTALL_CONFLICT` if a design is already installed — use `switch` instead.
