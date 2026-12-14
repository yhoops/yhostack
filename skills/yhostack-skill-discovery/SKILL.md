---
name: yhostack-skill-discovery
description: Find, compare, and install mature project skills without duplicating existing capabilities.
---

Use this when planning a feature or a substantial iteration and a reusable specialist skill could improve the result. This is a discovery-and-installation workflow, not a general implementation guide.

## Check before searching

Inspect the active project's existing skills first: project-scoped `.omp/skills/`, `.agents/skills/`, `.claude/skills/`, `skills/`, and any configured skill manifest or lockfile. Read only the candidate frontmatter and relevant sections. Map each candidate to one capability and reject a new skill when an installed skill already owns that capability.

Search skills.sh and GitHub only after the local check. Use current sources, not memory. Prefer a maintained repository with recent commits, clear ownership, a license compatible with the project, relevant examples, and a security/audit signal. Check the source `SKILL.md`, install instructions, supported agents, and whether it has scripts, hooks, network access, or destructive commands. Activity or install counts are evidence of reach, not proof of quality. Check upstream repository/license/security records directly; do not treat the directory's summary as an audit.

## Recommend before installing

Return at most three non-overlapping candidates. For each, give the source URL, exact skill name, capability, evidence date, maintenance and license notes, risks, and what existing skill it replaces or complements. Explain the choices in user-visible terms. Ask the user to choose or decline. Do not install from a search result automatically.

## Install in project scope only

After confirmation, install only to the active project, never a user/global directory. Prefer the source tool's project default and an explicit agent target, for example:

```sh
npx skills add <owner>/<repo> --skill <name> --agent <supported-agent> --yes
```

The CLI installs to the current project by default; do not pass `-g`. Use it only when the active agent appears in its current supported-agent list. For OMP, which is not currently listed by the reviewed Vercel CLI, copy only the individually reviewed skill directory into `<project>/.omp/skills/<name>/`; never use the user root `~/.omp/agent/`. Do not copy scripts or hooks unless separately reviewed and confirmed. Preserve the upstream license and any required notices. If a safe project-local path cannot be established, stop before writing.

After installation, verify the actual project path, frontmatter name, source hash/lock entry where supported, and that the new skill does not overlap an existing route. Update the yhostack route only if the new capability is genuinely distinct. Do not install duplicate, unmaintained, unaudited, or user-scoped skills.
