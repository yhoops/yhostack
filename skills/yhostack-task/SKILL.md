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
4. During work, update the same file in place at meaningful phase changes. Keep `Current progress` as a short current-state summary, not an appended session diary. Keep `Verification evidence` tied to actual commands, observations, and measurements. Keep one concrete `Next action`.
5. For a resume, read the active record, verify its current claims against repository state, and continue from the next action. Old progress is a pointer, not proof that the tree or tests are still unchanged.
6. At completion, record the final outcome and checks, clear the next action, then archive it:
   `python <yhostack-tools-path>/yhostack.py --root <project> task archive --slug <slug>`

Archiving moves the single record under `archive/<year>/` and marks its status archived. It does not commit, delete, or publish anything. The operation is safe to repeat. Do not archive a task with unmet acceptance criteria or unreported failures.

## Keep the task record bounded

The task record is working state, not a permanent project spec. It may link to durable sources such as code, tests, an issue, or an ADR, but should not copy them. When a lesson should outlive the task, route through `yhostack-knowledge` and update its one authoritative owner separately. Do not preserve routine tasks as root-level architecture documentation.
