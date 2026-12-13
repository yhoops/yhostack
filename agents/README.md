# Yhostack agent roles

These are reusable prompt personalities for bounded delegation, not a requirement to spawn agents for every task.

- `yhostack-implementer.md` adapts pstack's lead-owned feature flow and Trellis's scoped implementer with a recursion guard. The lead keeps product decisions, integration, and final proof; the worker owns one bounded implementation. It adds a task-specific ambitious hypothesis, but requires a baseline or observable contract and objective evidence instead of promising an arbitrary result.
- `yhostack-researcher.md` adapts Trellis's narrowly scoped researcher: primary-source evidence, clear ownership, and a concise return. It does not inherit Trellis's “persist every finding” rule, because yhostack prefers the task's single canonical record.
- `yhostack-reviewer.md` adapts the useful independence and recursion guard from pstack's poteto-agent and Trellis's check agent. It stays read-only and reports only evidence-backed findings. This matches pstack's warning that unsupported multi-agent review can add noise rather than confidence.

## Runtime adapter

When yhostack decides that an independent delegate is worthwhile, choose the runtime by the active coding harness:

- **Pi:** create a separate Pi session for each independent research, implementation, or review task, with the corresponding role prompt and bounded task context. Prefer the Pi SDK session API or RPC client supported by the installed version. Subscribe to events before prompting, wait until the run settles before relying on its result, and dispose sessions that were created for one-shot work. Pass the repository root, task scope, and only the needed context paths. A session is not a guarantee of filesystem isolation; do not schedule concurrent writers against shared files. The Pi package exposes yhostack skills and the `/yhostack` entry command, but does not install a third-party subagent orchestrator. Use available Pi sessions directly and keep ownership/integration with the lead.
- **Any non-Pi harness:** use its subagent/task mechanism with the corresponding role prompt. Start with fresh context when supported. Keep the main agent responsible for product decisions, integration, and final verification.
- **No delegate needed:** for a short lookup, the user-facing grill, subjective product choices, or a change small enough to inspect directly, stay in the main session. Do not spawn a worker merely to create the appearance of rigor.

The user-facing grill is an interactive conversation with the user, not an agent personality or a simulated panel. Delegates may research facts or implement bounded code in parallel only when they cannot settle product decisions on the user's behalf. The lead owns integration and checks the real result.

Keep the communication boundary explicit: the lead speaks to the user in outcome-focused, jargon-light language and explains any necessary term. Agent-to-agent assignments and reports use precise technical language, including paths, symbols, interfaces, data shapes, commands, test cases, and measured evidence. Never dumb down a work contract between agents; the lead translates its implications for the user without losing the underlying evidence.

## Implementation prompt contract

For substantial implementation, the lead starts a worker with:

- The user's goal, current phase, and authoritative task/acceptance context.
- One owned implementation boundary, including shared files it must not touch.
- The complete user-visible slice to deliver, or an explicit statement that the assignment is a blocking technical prerequisite.
- Relevant project instructions, exact interfaces/data shapes, acceptance checks, and dependencies on other workstreams.
- One bounded stretch hypothesis when useful, plus a falsifiable check and the required baseline.
- Required evidence, progress/blocker reporting, and explicit operations the worker must not perform.

The lead is a project manager, not a passive router: it orders dependencies, assigns owners, resolves blockers, adapts the plan based on evidence, integrates changes, and owns final verification. Do not assign all implementation away when the change is tiny, tightly coupled, or a prototype whose purpose is for the lead to learn directly.

## Feature decomposition

Prefer a small, complete user capability per implementation assignment, spanning the necessary layers and carrying its own acceptance checks. Do not divide by technical layer alone unless a shared technical prerequisite genuinely blocks the feature slices. Record only real blocking edges, schedule the ready work, parallelize disjoint write areas, and serialize changes that share mutable interfaces or files. A code-coupled feature belongs to one owner. For broad mechanical changes that cannot remain valid as one slice, coordinate an expand-migrate-contract sequence. The lead may explain the resulting user-facing milestones to the user, but assignments and integration contracts stay technically exact.
