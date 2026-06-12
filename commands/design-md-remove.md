---
description: Remove an installed design from the project.
argument-hint: <slug>
---

# /design-md:remove

When to use: when you want to delete a design's files from the project and clear its state entry.

Examples:

```
/design-md:remove linear
/design-md:remove old-design
```

What it does: calls `file-manager.uninstall` for `<slug>`, which deletes `design-md/<slug>/`, removes the project-state entry, and strips the matching section from `AGENTS.md` if present. Throws `DESIGN_NOT_FOUND` when the slug is not installed, and forwards `LOCAL_EDITED` when the local copy has been modified.
