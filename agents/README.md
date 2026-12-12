# Yhostack agent roles

These are reusable prompt personalities for bounded delegation, not a requirement to spawn agents for every task.

- `yhostack-researcher.md` adapts Trellis's narrowly scoped researcher: primary-source evidence, clear ownership, and a concise return. It does not inherit Trellis's “persist every finding” rule, because yhostack prefers the task's single canonical record.
- `yhostack-reviewer.md` adapts the useful independence and recursion guard from pstack's poteto-agent and Trellis's check agent. It stays read-only and reports only evidence-backed findings. This matches pstack's warning that unsupported multi-agent review can add noise rather than confidence.

## Runtime adapter

When yhostack decides that an independent delegate is worthwhile, choose the runtime by the active coding harness:

- **Pi:** create a separate Pi session for each independent research or review task, with the corresponding role prompt and bounded task context. Prefer the Pi SDK session API or RPC client supported by the installed version. Subscribe to events before prompting, wait until the run settles before relying on its result, and dispose sessions that were created for one-shot work. Pass the repository root, task scope, and only the needed context paths. A session is not a guarantee of filesystem isolation; keep read-only roles read-only and do not schedule concurrent writers against shared files.
- **Any non-Pi harness:** use its subagent/task mechanism with the corresponding role prompt. Start with fresh context when supported. Keep the main agent responsible for product decisions, integration, and final verification.
- **No delegate needed:** for a short lookup, the user-facing grill, subjective product choices, or a change small enough to inspect directly, stay in the main session. Do not spawn a worker merely to create the appearance of rigor.

The user-facing grill is an interactive conversation with the user, not an agent personality or a simulated panel. Delegates may research facts in parallel only when they cannot settle product decisions on the user's behalf.
