---
name: yhostack-knowledge
description: Decide whether a project lesson should persist and put it in one authoritative place. Use after a non-trivial change, a repeated agent mistake, or when project guidance and documentation are growing or conflicting.
---

# Yhostack Knowledge

Preserve knowledge that future work cannot reliably recover from the code. Do not document every session or duplicate the implementation in prose.

## Choose the highest reliable source of truth

Classify each lesson and use the first source that can keep it correct:

1. **Architecture and APIs:** make the correct use natural and the invalid use difficult. Define clear ownership and boundaries.
2. **Types, schemas, generated interfaces:** encode invariants and contracts so invalid states or mismatched callers fail early.
3. **Tests, lint, static checks, CI:** enforce behavior and repeatable rules. Prove a new check catches the actual failure before deleting a useful written warning.
4. **Code-local documentation:** explain non-obvious behavior or ownership next to the module that maintains it.
5. **Scoped project guidance:** preserve conventions or constraints that cannot be inferred from code, only for the affected package or domain.
6. **Architecture Decision Record (ADR):** explain a consequential choice with real alternatives, reasons, and future consequences when the choice is hard to reverse or surprising to maintainers.
7. **No artifact:** discard one-off details that a future agent can recover cheaply.

A past bug should become a regression test or structural check whenever possible. Add prose only for the part that still requires human judgment.

## Scale documents with the codebase

Before adding anything, inspect the repository's existing indexes, conventions, and source of truth. Reuse them. Do not create `AGENTS.md`, `CLAUDE.md`, `SKILLS.md`, `GLOSSARY.md`, or a spec tree merely because a template suggests one.

For a large or multi-package project:

- Keep the root agent guide short. It should state only cross-cutting constraints and point to the relevant owners, checks, and scoped guides.
- Put package-specific guidance beside the package or bounded context it governs. Load it only for tasks that touch that area.
- If there are many domains, keep one small index that routes to their owners. The index points; it does not repeat their rules.
- Keep interfaces, schema definitions, migration history, tests, and generated manifests in their existing authoritative systems. Do not mirror them into a second prose spec.
- Store PRDs and execution plans in the project's existing issue tracker or product workflow. A temporary task record is not a permanent project manual.
- Store ADRs in one established decision log. Mark replaced decisions as superseded and link the current decision; never leave two live rules for the same choice.

When inspecting guidance, search for conflicting versions and stale references. Update the existing canonical artifact instead of writing a parallel “latest” document. If the right owner or location is unclear, inspect the module and its maintainers before creating a new hierarchy.

## Build a map, not a miniature copy of the project

For a very large codebase, keep any always-loaded project overview as a compact navigation map: what the system does, its major boundaries and owners, critical invariants, the entry points for common checks, and where task-specific guidance lives. It should route an agent to authoritative sources, not claim to encode the whole project.

Load understanding progressively: start with the map and task record, inspect the target paths and their scoped guidance, then follow relevant callers, tests, schemas, and runtime behavior. A fixed context budget such as 1k tokens can be a useful goal for the map, but it cannot guarantee complete understanding of a huge codebase. Measure success by whether the map reliably leads to the right sources and checks without loading unrelated domains. Keep module-level knowledge with its owner and load it only when relevant.

## Keep the system lean over time

After a meaningful task, ask only: did we learn something future work needs, and can a stronger source enforce it? Update knowledge only when the answer is yes. Do not save transcripts or chronological session diaries as project truth. Keep temporary recovery checkpoints in the task tracker and archive them when complete; do not promote ordinary task progress into permanent project guidance.

When agent instructions accumulate, inventory each claim, delete duplicates and claims already enforced by code, convert recurring mistakes into checks, and test surviving instructions against representative work. Remove text that does not improve outcomes. Keep attribution and license notices when directly adapting third-party material.
