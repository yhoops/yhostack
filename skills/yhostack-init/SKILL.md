---
name: yhostack-init
description: Initialize yhostack safely in a project and route future work to only the relevant project guidance. Use when installing yhostack into a repository, mapping project areas, or checking which instructions apply before editing.
---

# Yhostack Init

This skill covers three separate operations:

- `yhostack init` installs skills and optional roles into a project (`--scope project`, the default) or an Agent user root (`--scope user`). In a terminal, bare `init` asks for scope and Claude Code, OMP, Codex, or all. Explicit `--platform claude,omp,codex` selects all; user scope in scripts requires an explicit platform.
- `yhostack update` fetches a pinned GitHub commit and updates the selected installation. Use the same `--scope`, one `--platform`, and any custom `--root`; preview with `--dry-run` first. Update applies by default. User-modified files are preserved unless `--overwrite` is explicit.
- The bundled `tools/yhostack.py` helper optionally creates yhostack's project context/task configuration. It uses only Python's standard library and is not the skills installer.

## Install skills into a project or Agent user root

1. Confirm scope and selected Agent(s). Project scope uses the current working directory or an existing `--root`, with `.claude/`, `.omp/`, or `.agents/skills/` assets. User scope defaults to `~/.claude/` (respecting `CLAUDE_CONFIG_DIR`), `~/.omp/agent/` (respecting OMP config root, profile, and default-profile agent-directory overrides), or `~/.agents/skills/` for Codex. Resolve the actual configured path before previewing; do not assume a familiar-looking home path is the active root.
2. Inspect the selected destination and its ancestors, including symlinks and existing files. If the configured default resolves through a symlink, verify its real target is the same Agent root before using that target; keep refusing unexpected links inside managed asset paths. Do not silently switch to a different root to get past a refusal.
3. Preview with `yhostack init --scope <project|user> --platform <claude|omp|codex>` against that exact target. For a custom project directory, add `--root <project>`. For a custom user root, select one Agent and add `--root <agent-directory>`; assets go directly under it. The Agent must already be configured to discover a custom directory; the installer does not change its settings. Preview creates no directories.
4. If installation is authorized, add `--apply` to the same command, or confirm the interactive preview. Claude Code and OMP include the main entry, seven focused skills, and optional role files unless `--no-agents` is selected. Codex receives native skill folders and uses its own subagents; it has no copied role files. Installation does not edit settings, root guidance, or task data. Identical files are kept; differing files, invalid manifests, and unexpected linked paths are refused before any selected target is written.
5. If a destination conflicts, explain the affected path and ask for the appropriate resolution. Do not remove or overwrite the user's file to force installation.

For OMP project scope, skills go under `.omp/skills/`, the `/yhostack` command under `.omp/commands/`, delegates under `.omp/agents/`, and the helper under `.omp/yhostack/tools/yhostack.py`. Codex project scope uses `.agents/skills/`; user scope defaults to `~/.agents/skills/`. Invoke the coordinator as `$yhostack` and specialist skills as `$yhostack-<name>`. Codex uses its native subagents rather than the bundled Markdown role files. Magpie is a skill manager, not a separate execution platform: add the yhostack skill folders to its Skills Library and select Codex, or install the Codex project skills directly and let Codex discover them. User scope uses `skills/`, `commands/`, `agents/`, and helper files directly under the selected Agent root. No project settings or root guidance file is modified.

Use `version`, `check`, and `update` with `--scope user --platform <claude|omp|codex>` to maintain user installations; pass the same `--root` for custom roots. Maintain each Agent separately.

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
