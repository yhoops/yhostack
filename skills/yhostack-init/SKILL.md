---
name: yhostack-init
description: Initialize yhostack safely in a project and route future work to only the relevant project guidance. Use when installing yhostack into a repository, mapping project areas, or checking which instructions apply before editing.
---

# Yhostack Init

Use the bundled `tools/yhostack.py` helper. It uses only Python's standard library.

## Safe project onboarding

1. Confirm the target project root and inspect its existing top-level instructions, package layout, task system, and `.yhostack` directory.
2. Run `yhostack.py --root <project> init` first. This is a preview and makes no changes. Show what it found.
3. If the user asked to initialize yhostack, apply the preview with `init --apply`. It creates only `.yhostack/config.json` and active/archive task directories. It does not create, overwrite, or merge root `AGENTS.md`, `CLAUDE.md`, skill files, package specs, or existing config.
4. If an existing config is present, inspect and preserve it. Never regenerate it from defaults.

Keep onboarding reversible and small. Do not automatically write agent instructions into the project. Existing instructions and skills stay authoritative unless the user asks to change them.

## Route context for a task

Before non-trivial work, run `context <changed-or-target-paths...>` against the project. Read the listed files themselves before editing; the command returns paths, not their contents. It includes relevant ancestor `AGENTS.md` / `CLAUDE.md` files, always-on `.claude/rules/*.md`, path-scoped `.claude/rules/*.md` whose `paths` frontmatter matches, and any matching entries configured under `.yhostack/config.json` `contexts`:

```json
{
  "name": "billing",
  "paths": ["src/billing/**"],
  "guides": ["src/billing/README.md", "docs/billing-contracts.md"]
}
```

Add an entry only when that code area has real, maintained guidance that is not already clear from source, tests, or tooling. Keep path patterns narrow and guide references pointed at existing canonical sources. Re-run `context` with a representative file path to prove the mapping selects the right files and excludes unrelated guidance.

The context command is explicit path-based discovery, not a background hook. Do not imply that it automatically injects files into every agent session. If repeated manual discovery proves costly in a real project, consider a native hook later and test the hook against relevant and unrelated paths before enabling it.
