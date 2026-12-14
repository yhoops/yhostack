---
name: yhostack-init
description: Install or update yhostack, or locate project guidance for a target path.
---

Keep the installer (`yhostack init`) distinct from the project helper (`yhostack.py init`). Read each command's `--help` for supported scopes/platforms. Resolve the actual Agent root including environment/profile overrides and inspect existing destinations and ancestor links. Preview the exact target. Installer previews write nothing; `update` writes by default, so start with `--dry-run`. Apply installation or configuration changes only after authorization. For an authorized substantial implementation task, creating only the helper's minimal `.yhostack` task metadata is part of recording that work; preserve any existing configuration. Stop on differing local installation files or unexpected links; do not force replacement to get past a refusal.

Project and user scopes are separate. Use a custom root only when the Agent is configured to discover it. If choosing multiple targets, preflight each and verify failure on one leaves the others untouched. Version/check behavior may require the network; report unavailable release data as unknown, not current.

For scoped guidance, run `yhostack.py --root <project> context <target-paths...>` if available. Read the selected files before acting. Add only maintained path-specific mappings; verify both a matching path and an unrelated one. This command lists guidance; it does not inject it automatically.

