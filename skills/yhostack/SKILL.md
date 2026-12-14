---
name: yhostack
description: Start, resume or redirect an engineering task from its actual state. Coordinate scope, implementation and acceptance.
---

Check the latest request against the working tree, applicable project guidance and existing evidence. Continue at the first unmet outcome. Preserve unrelated edits. For a clear change, implement directly and check the affected behavior; for advice only, stop at the recommendation.

Substantial work with multiple outcomes, implementation steps or likely session boundaries: load `yhostack-task` and start or resume one durable tracker before implementation. Skip advice and small self-contained changes; follow that skill for checkpoints and recovery.

Ask only about unresolved choices that change the user's outcome, cost or authorization. Explain consequences in their terms. Before changing behavior, identify what would prove success and relevant failure or recovery. At handoff, distinguish observations from assumptions and missing proof.

Use a relevant project specialist first. Load only guidance that changes the next decision; name it briefly. No suitable skill? Investigate directly. Before adding another skill, inspect project-scoped and user-scoped skills for an existing owner and check overlap.

- Product scope, technology, or performance choice unclear: `yhostack-discover`.
- Visual direction open: `yhostack-prototype`; it must actively find and use an available frontend design skill.
- Bug, performance claim, or risky behavior: `yhostack-verify`. Structural friction: `yhostack-architecture`.
- External specialist capability needed: `yhostack-skill-discovery`; recommend, confirm, then install project-scoped only.
- Installation or scoped guidance: `yhostack-init`. Substantial or cross-session work tracking: `yhostack-task`. Recurring lesson: `yhostack-knowledge`.
- Workflow self-maintenance: `yhostack-check-health` is direct-invocation-only. Never select it as a `/yhostack` subflow; it audits yhostack's own instructions for duplication or redundancy, not target-project health.
- README creation or redesign without a specialist: [guide](references/readme.md).

Read `.yhostack/config.json` `workflow.max_concurrency` before parallel work; default to 20 when absent. Actively run independent research, comparisons, and read-only checks concurrently up to that limit. Keep coupled writes serialized, assign one owner per write area, and never exceed the configured cap.

Delegate only when independent work saves time. Use `yhostack-implementer`, `yhostack-researcher` or `yhostack-reviewer` where available, otherwise native workers. Assign a complete capability, disjoint write paths, interfaces, blockers and proof required. Keep coupled changes together. No nested delegation. Keep user decisions here; integrate and verify the whole outcome yourself. Do not use Emoji as frontend icons; use the project's existing icon system, accessible text, or an approved SVG/icon library instead.
