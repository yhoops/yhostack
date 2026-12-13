---
name: yhostack-init
description: Initialize yhostack safely in a project and route future work to only the relevant project guidance. Use when installing yhostack into a repository, mapping project areas, or checking which instructions apply before editing.
---

# Yhostack Init

This skill covers three separate operations:

- `yhostack init` installs the skills and optional agent role prompts into a Claude Code or oh-my-pi project. Use `--platform claude` (the default) or `--platform omp`.
- `yhostack update` fetches a pinned GitHub commit and updates the selected installed project files. Preview first; only `--apply` writes. User-modified files are preserved unless `--overwrite` is explicit.
- The bundled `tools/yhostack.py` helper optionally creates yhostack's project context/task configuration. It uses only Python's standard library and is not the skills installer.

## Install skills into a project

1. Confirm the target project root and inspect the destination for the selected platform (`.claude/skills/yhostack` and `.claude/agents/yhostack-*`, or `.omp/skills/yhostack` and `.omp/agents/yhostack-*`).
2. Run `yhostack init --platform <claude|omp> --root <project>` first. This is a preview and makes no changes.
3. If the user asked to install the skills, apply the same plan with `--apply`. The installer includes the main entry, seven focused skills, and agent roles unless `--no-agents` is selected. It does not edit project settings, root guidance, or task data. Identical files are kept; differing destination files are refused, not overwritten.
4. If a destination conflicts, explain the affected path and ask for the appropriate resolution. Do not remove or overwrite the user's file to force installation.

For OMP, skills are installed under `.omp/skills/`, the `/yhostack` command under `.omp/commands/`, delegates under `.omp/agents/`, and the Python helper under `.omp/yhostack/tools/yhostack.py`. OMP discovers these natively; no extension code or settings edit is needed.

## Optional project context/task setup

1. Inspect the project's top-level instructions, package layout, existing task system, and `.yhostack` configuration.
For a Claude Code project, run `python .claude/skills/yhostack/tools/yhostack.py --root <project> init` for a preview. It creates no files.
3. Only if the user wants local context/task support and the preview is acceptable, run `init --apply`. This creates only `.yhostack/config.json` and active/archive task directories. It does not create, overwrite, or merge root `AGENTS.md`, `CLAUDE.md`, skill files, package specs, or existing config.
4. If an existing config is present, inspect and preserve it. Never regenerate it from defaults.

Keep onboarding reversible and small. Existing instructions and skills stay authoritative unless the user asks to change them.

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
