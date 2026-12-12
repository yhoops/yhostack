# yhostack

A personal engineering skill pack for turning an idea into a useful, production-ready result without requiring the user to speak like an engineer or letting project documentation become a second, conflicting codebase.

The pack uses a small router and focused skills. Copy the proven process that fits the task, not every skill and automation from every source repository.

## Skills

| Skill | Use it for | Main adaptation |
|---|---|---|
| [`yhostack`](./SKILL.md) | Default entry point for non-trivial product or engineering work | Routes to a focused workflow and scales rigor to the task. |
| [`yhostack-discover`](./skills/yhostack-discover/SKILL.md) | Turning an idea or unclear feature into a testable MVP | Anchored, branching grill with jargon translated into user-visible choices. Repository facts and technical research are the agent's job. |
| [`yhostack-prototype`](./skills/yhostack-prototype/SKILL.md) | Comparing uncertain UI or interaction choices | Uses existing frontend skills first, then a user-reviewable `design.md` and one HTML comparison demo when the direction is unsettled. |
| [`yhostack-verify`](./skills/yhostack-verify/SKILL.md) | Bugs, performance claims, and risky behavior changes | Combines red-capable reproduction, measured baselines, behavioral tests, and honest after-checks. |
| [`yhostack-init`](./skills/yhostack-init/SKILL.md) | Setting up a project and finding relevant guidance | Previews changes, preserves existing files, and selects scoped guidance by target paths. |
| [`yhostack-task`](./skills/yhostack-task/SKILL.md) | Long tasks and cross-session continuation | Keeps one task record current and archives it on completion. |
| [`yhostack-knowledge`](./skills/yhostack-knowledge/SKILL.md) | Deciding what knowledge to preserve and where | Uses executable sources first and scoped documents only for knowledge code cannot carry. Includes a large-repository policy. |
| [`yhostack-architecture`](./skills/yhostack-architecture/SKILL.md) | Finding evidence-based ways to make a codebase easier to change | Adapts codebase architecture reviews into concrete opportunities with evidence, cost, and a way to verify improvement. |

These skills are deliberately separate so the everyday entry point stays small. The supporting skills should be loaded only when the task calls for them.

## How to use

Install into one project's Claude Code skills folder by copying the main skill, its helper tool, and the seven supporting skill folders. The two role prompts are optional; copy them into `.claude/agents/` only if you want these reusable subagent roles in that project:

```powershell
New-Item -ItemType Directory -Force .claude/skills/yhostack/tools | Out-Null
Copy-Item .\yhostack\SKILL.md .claude/skills/yhostack/SKILL.md
Copy-Item .\yhostack\tools\yhostack.py .claude/skills/yhostack/tools/yhostack.py
Get-ChildItem .\yhostack\skills -Directory | ForEach-Object {
  Copy-Item $_.FullName .claude/skills -Recurse
}
```

The agent role prompts are optional. Copy them into `.claude/agents/` only if you want them available in that project:

```powershell
New-Item -ItemType Directory -Force .claude/agents | Out-Null
Copy-Item .\yhostack\agents\yhostack-researcher.md .claude/agents/
Copy-Item .\yhostack\agents\yhostack-reviewer.md .claude/agents/
```

`/yhostack` is the single front door. Its skill is also model-invocable, so Claude can route to it when relevant; invoking it explicitly works at any phase. It reconstructs current state and chooses the next unmet phase rather than restarting. The router points to the relevant `/yhostack-*` skill. For a small, clear change, skip the ceremony and use the project's existing practices.

The helper uses only Python's standard library. From the package checkout:

```powershell
python .\yhostack\tools\yhostack.py --root <project-path> init          # preview only
python .\yhostack\tools\yhostack.py --root <project-path> init --apply  # create minimal config
python .\yhostack\tools\yhostack.py --root <project-path> context src/billing/handler.py
python .\yhostack\tools\yhostack.py --root <project-path> task new --slug export-report --title "Export report"
python .\yhostack\tools\yhostack.py --root <project-path> task list
python .\yhostack\tools\yhostack.py --root <project-path> task archive --slug export-report
```

`context` prints ancestor `AGENTS.md` / `CLAUDE.md`, always-on and matching path-scoped `.claude/rules`, plus configured project-guide paths for the agent to read. The `agents/` directory contains optional research and review role prompts, not mandatory workers. Claude Code loads its native `.claude/rules` itself; yhostack's extra context map is explicit discovery, not a custom hook. That is intentional for v1: hooks should automate deterministic lifecycle work, not guess product phase. Consider a small `SessionStart` hook later only if resuming active tasks becomes a repeated friction; consider path-triggered context automation only if real use shows the explicit command misses relevant guidance. `init --apply` adds `.yhostack/config.json` and task folders without writing root guidance. A local task record is only a fallback when the project has no suitable issue or task tracker.

Run the helper's behavior tests from the package parent:

```powershell
python -I -m unittest discover -s yhostack/tools -p test_yhostack.py
```

## Agent roles and runtime choice

The three source repositories do not provide a reusable product-grill delegate that should interview the user instead of the main agent. pstack's `poteto-agent` is a general delegated-work wrapper and its `comment-sicko` has a highly opinionated comment-review persona. Trellis's strongest transferable agent patterns are scoped research, explicit responsibility boundaries, recursion guards, and compact evidence-based reports. yhostack uses those ideas in two optional prompts under [`agents/`](./agents/README.md): a researcher and an independent reviewer.

The grill itself stays in the main conversation because only the user can answer product-preference questions. Delegate fact-finding only when it is independent and bounded. Use Pi sessions when running under Pi; use subagents in other harnesses. Do not launch parallel workers just to simulate rigor.

## The documentation policy for large projects

There is no one file that should hold everything. At large scale, an always-loaded root guide, a copied spec hierarchy, and a pile of per-task documents can all become stale if they lack clear owners and lifecycle. yhostack treats documentation as a map to authoritative knowledge, not as a copy of the codebase.

1. **The running system and code own behavior.** APIs, schemas, types, migrations, tests, lint, and CI should express and enforce what they can. “Put the lesson in code” does not mean bury rules in comments; it means make correct behavior the natural path and make repeatable mistakes fail a check. Keep product intent and decisions that cannot be enforced in concise, owned documentation. When agents repeat a mistake, fix the architecture or add a failing check before adding another rule.
2. **Root guidance is only a short entry point.** Keep cross-project rules there, then route by path or package. Do not put every package convention into one always-loaded file.
3. **Local knowledge belongs with its owner.** A package or bounded context may own a concise guide or executable contract. Use a small index to route to these only when the number of areas warrants it. Do not restate code, tests, schemas, or another spec.
4. **A substantial task gets one living record.** Use the existing issue tracker or product-doc convention for the PRD, acceptance criteria, decisions, current phase, validation evidence, and next action. Update it in place at meaningful milestones, then close or archive it. This keeps Trellis-style continuity without one new document per step or session. Small changes need no new record. Temporary research and design options are not permanent project truth.
5. **ADRs are selective.** Record a decision when it is consequential, hard to reverse or surprising, and there was a real trade-off. Keep one decision log, mark replaced entries superseded, and link to the current decision.
6. **UI artifacts are special-purpose.** For a new, unsettled visual direction, the requested `design.md` and HTML comparison demo exist to get user input. Keep only the selected decision in the project's real design system; remove throwaway options unless a review trail is still useful.
7. **Audit for drift.** Before adding or updating a doc, search for its current owner and conflicting copies. When rules grow, inventory them, delete duplicates, turn enforceable claims into checks, and test whether the remaining prose improves real work.

This is a deliberate middle ground. Trellis is right that projects need continuity and scoped context. pstack is right that code and tools should carry rules whenever possible. yhostack keeps the context injection and task continuity, without requiring a permanent artifact at every step.

## What was considered and adapted

This is a selective adaptation, not a claim that only one source is worth learning from.

### pstack

**Useful strengths:** a task router with situational playbooks; root-cause-first engineering; bold hypotheses paired with strict evidence; performance baselines; iterative improvements instead of accepting a weak first result; tests and tooling over repeated prose; and ablation as a way to prune agent instructions.

**Also in the repository:** plugin manifests, agents, a detailed developer guide, helper scripts, CI, and Benny, a Cursor-specific Slack triage/reproduction automation.

**Used in yhostack:** the router and risk-scaled workflows; reproduction and verification; explicitly measurable performance claims; structural fixes before instructions; and pruning guidance that earns its context. Cursor-specific model routing, extensive mode mechanics, multi-agent panels, and Benny's Slack automation are not copied into this personal package. A separate review agent or automation can be added when a real project and harness need it.

### Matt Pocock's skills

**Useful strengths across the repository:** product discovery and grilling; shared domain language; red-green-refactor TDD; a strong diagnosis loop; primary-source research; throwaway prototypes, including side-by-side visual options; deep-module design; separate spec/standards review; project-architecture surveys; and optional issue mapping, handoffs, and retrospectives.

**Also in the repository:** a Claude Code plugin manifest and marketplace, frontmatter/link/install scripts, CI and release workflows, ADRs and changesets, plus task-tracker integration. These are packaging and maintenance infrastructure, not just more prompt files.

**Used in yhostack:** discovery, concrete language choices for non-technical users, the HTML prototype pattern, measured debugging, TDD where there is a meaningful test seam, evidence-based architecture recommendations, and one local task lifecycle for projects without a tracker. Tracker-specific workflows, high-concurrency ticket graphs, deployment wizards, and team PR rituals are deferred because they require project/team infrastructure that a personal idea-to-product skill should not assume. Plugin packaging and automated manifest checks remain a candidate next step once the workflow stops changing.

### Trellis

**Useful strengths:** a task-centered progression from requirements through implementation, verification, and finish; relevant specs loaded only for the package being changed; and a deliberate path for promoting durable lessons into project guidance.

**Also in the repository:** a TypeScript/Python CLI that initializes project structure, generates platform files, routes scoped specs into work context, tracks and archives tasks, maintains session memory, and supports multi-agent channels and hooks across several coding harnesses.

**Used in yhostack:** a preview-first project initializer, explicit path-based guidance selection, and one mutable task record with an archive lifecycle. The helper is a small standard-library Python script, not a general multi-platform runtime or automatic hook. That preserves task continuity and scoped context without imposing Trellis's entire generated project structure on every repository.

## Source and license notes

Reviewed local copies are in `../pstack/`, `../skills/`, and `../Trellis/`. Their repository licenses are MIT, MIT, and AGPL-3.0 respectively. yhostack expresses selected workflows in original wording rather than copying source skill files. If you later transplant source text or code directly, preserve the applicable notices and review the Trellis AGPL terms before redistributing derived material.

## Current scope

This is an initial personal pack, not a tested universal framework. The workflow choices reflect the preferences stated by the owner and the source skills inspected. Keep or revise them based on real tasks. Do not add more skills merely to mirror the source repositories.
