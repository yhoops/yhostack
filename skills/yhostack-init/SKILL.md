---
name: yhostack-init
description: Install or update yhostack, or locate project guidance for a target path.
---

Use `yhostack init -u NAME --claude --codex --omp --pi` to set up a project. Include the flags for the hosts you need. With interactive input, `yhostack init` offers a Chinese-first bilingual wizard. The CLI can be installed globally. Skills, tasks, workspaces and native hooks are installed in the target project.

Preview with `--dry-run`. Check the target and settings before applying. Claude Code and Codex merge SessionStart settings. OMP and Pi load project extensions. In each host review project trust, and in Codex review its hook trust. The same CLI manages version, check and update across installed hosts. Use `--platform NAME` to target one. Update writes by default, so preview it first. Protect local edits and resolve any reported conflicts at their source.

For scoped guidance, run `yhostack.py --root <project> context <target-paths...>` if available. Read the selected files before acting. Add only maintained path-specific mappings; verify both a matching path and an unrelated one. The session hook previews the project index. Use this command to resolve the exact guidance for each path.

