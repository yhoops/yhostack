---
name: yhostack-task
description: Keep one substantial engineering task coherent across planning, implementation, verification, and sessions. Use when work is too large for one uninterrupted pass or must be resumed later.
---

# Yhostack Task

Use the project's configured issue tracker or task system when one already exists. Do not create a parallel local task file when the same task is already tracked there. Use the bundled local helper only when the project has no suitable task system or the user wants a local record.

## Start one living record

1. Inspect the request, repository, and existing tracking setup. Do not ask for facts available in code, tests, configuration, or documentation.
2. If using yhostack's local records, initialize the project first with the `yhostack-init` workflow. Create one record with a stable lowercase slug and a plain-language title:
   `python <yhostack-tools-path>/yhostack.py --root <project> task new --slug <slug> --title "<title>"`
3. Fill its Goal, Scope, and Acceptance criteria from what is already known. Leave only genuinely unresolved product decisions open. Do not make the user repeat information from the conversation.
4. During work, update the same file in place at meaningful recovery boundaries: a phase or owner changes, a decision is made, a check passes or fails, a blocker changes the plan, or work is about to pause. Keep `Current progress` as a short snapshot of what is done and in flight, not an appended session diary. Keep `Verification evidence` tied to actual commands, observations, and measurements. Keep one concrete `Next action` that a fresh session can start with.
5. For an intentional pause, stop at a safe boundary, stop or account for delegated work, and update the record with the current repository state and first resume action. Never start a new operation while preparing to pause. Do not automatically commit, stash, revert, push, or discard user changes just to make a checkpoint; follow the project's normal policy or get explicit authorization for such an action.
6. If work stops unexpectedly, use the task record as a locator, not as truth. Inspect the current branch/worktree and diff, compare artifacts with the last checkpoint, and rerun only checks needed to validate inherited claims. Preserve unrelated user changes. Then update the same record and resume from the next unmet outcome rather than replaying completed steps.
7. At completion, record the final outcome and actual checks, clear the next action, and extract only lessons that should outlive this task through `yhostack-knowledge`. Then archive the task:
   `python <yhostack-tools-path>/yhostack.py --root <project> task archive --slug <slug>`

Archiving moves the single record under `archive/<year>/` and marks its status archived. It does not commit, delete, or publish anything. Active task listings exclude the archive, so archived session detail is not part of routine task context. The operation is safe to repeat. Do not archive a task with unmet acceptance criteria or unreported failures. If a task tracker has a native completed/archived state, use that rather than making a parallel record.

## Plan a multi-part feature in the same record

When a feature has multiple independently deliverable parts, add a compact work breakdown to its existing record rather than creating a separate planning document by default. Describe each slice by the complete user-visible behavior it delivers, its acceptance checks, owner, and only the dependencies that truly block it. Keep exact technical contracts and touched paths in the internal plan or delegate assignment; explain the slices to the user as product outcomes. Work from the ready set, update it when blockers clear, and have the lead integrate and verify the whole feature.

Prefer one owner for tightly coupled changes. Split work across owners only when interfaces and write areas are independent. Use vertical slices across the necessary layers; create a technical-only prerequisite task when that infrastructure genuinely blocks user-visible slices. Use expand-migrate-contract only for wide mechanical changes that cannot remain valid through a single change. Do not create an issue per implementation step or require a tracker when the project's existing task record is enough.

## Keep the task record bounded

The task record is recovery state, not a permanent project spec or transcript. Record only information a fresh session cannot safely infer from the current repository: decisions, progress not represented by artifacts, verification evidence, blockers, and the next action. Link to code, tests, an issue, or an ADR instead of copying them. Do not record every tool call or agent message. When a lesson should outlive the task, route through `yhostack-knowledge` and update its one authoritative owner separately. Do not preserve routine tasks as root-level architecture documentation.
