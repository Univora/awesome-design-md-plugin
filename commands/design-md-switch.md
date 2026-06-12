---
description: Switch the installed design to a different slug from the catalog.
argument-hint: <slug>
---

# /design-md:switch

When to use: when you want to replace the currently-installed design with a different one.

Examples:

```
/design-md:switch linear
/design-md:switch stripe
```

What it does: looks up `<slug>` in the catalog, uninstalls the current design, installs the new one with `{ force: true }`, updates state, and prints a diff summary (`Switched from <from> -> <to>`). Throws `DESIGN_NOT_FOUND` when the slug is unknown or no design is currently installed. Forwarded `LOCAL_EDITED` aborts the switch without touching files.
