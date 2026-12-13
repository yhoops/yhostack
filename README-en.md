# yhostack

[简体中文（默认）](README.md) | **English**

A personal engineering skill pack for turning an idea into a useful, production-ready result without requiring the user to speak like an engineer or letting project documentation become a second, conflicting codebase.

The pack uses a small router and focused skills. Copy the proven process that fits the task, not every skill and automation from every source repository.

## Skills

| Skill | Use it for | Main adaptation |
|---|---|---|
| [`yhostack`](./skills/yhostack/SKILL.md) | Default entry point for non-trivial product or engineering work | Routes to a focused workflow and scales rigor to the task. |
| [`yhostack-discover`](./skills/yhostack-discover/SKILL.md) | Turning an idea or unclear feature into a testable MVP | Anchored, branching grill with jargon translated into user-visible choices. Repository facts and technical research are the agent's job. |
| [`yhostack-prototype`](./skills/yhostack-prototype/SKILL.md) | Comparing uncertain UI or interaction choices | Uses existing frontend skills first, then a user-reviewable `design.md` and one HTML comparison demo when the direction is unsettled. |
| [`yhostack-verify`](./skills/yhostack-verify/SKILL.md) | Bugs, performance claims, and risky behavior changes | Combines red-capable reproduction, measured baselines, behavioral tests, and honest after-checks. |
| [`yhostack-init`](./skills/yhostack-init/SKILL.md) | Setting up a project and finding relevant guidance | Previews changes, preserves existing files, and selects scoped guidance by target paths. |
| [`yhostack-task`](./skills/yhostack-task/SKILL.md) | Long tasks, interruptions, and cross-session continuation | Updates one compact recovery record at meaningful boundaries, verifies state on resume, and archives it on completion. |
| [`yhostack-knowledge`](./skills/yhostack-knowledge/SKILL.md) | Deciding what knowledge to preserve and where | Uses executable sources first and scoped documents only for knowledge code cannot carry. Includes a large-repository policy. |
| [`yhostack-architecture`](./skills/yhostack-architecture/SKILL.md) | Finding evidence-based ways to make a codebase easier to change | Adapts codebase architecture reviews into concrete opportunities with evidence, cost, and a way to verify improvement. |

Optional delegated roles live under [`agents/`](./agents/README.md). The lead coordinates and owns final acceptance; the implementer owns bounded code changes, while the researcher and reviewer remain read-only. Communication is audience-specific: the lead explains user impact without unexplained jargon, while delegates use precise engineering language for paths, interfaces, data shapes, commands, tests, and evidence. The lead translates technical findings for the user without losing their substance.

These skills are deliberately separate so the everyday entry point stays small. The supporting skills should be loaded only when the task calls for them.

## How to use

Requires Node.js 22 or newer with npm. From the directory containing the `yhostack` checkout, install the local command:

```powershell
npm install -g ./yhostack
```

Then select an existing project directory (quote paths containing spaces):

```powershell
yhostack init --root "C:/projects/my-app"          # preview; no writes
yhostack init --root "C:/projects/my-app" --apply  # install
```

From inside the target project, `yhostack init --apply` uses the current directory. No global installation is required if you prefer `node ./yhostack/cli.cjs init --root "C:/projects/my-app" --apply` from the checkout's parent.

The installer adds eight skills, the Python task/context helper, and three agent role prompts to the project's `.claude/` directory. Use `--no-agents` to skip roles. It does not edit settings, root guidance, or project task data. Identical files are kept; different existing files, symlinks/junctions within the destination tree, and invalid destination types stop installation before copying. It does not forcibly upgrade an older installation: compare and back up conflicting files, then deliberately move them aside before retrying. Do not modify the destination concurrently. An I/O failure can leave a partial installation; inspect the reported files and rerun to add missing files. This is not a transactional backup or update manager.

Open a new project session after installation and use `/yhostack`. Python 3 is needed only for the context/task helper, not for copying the skills.

### Update a Claude Code project's yhostack files

Run from any directory. The command fetches one pinned commit from GitHub `main` by default (choose another branch or tag with `--ref`) and previews without writing:

```powershell
npm exec --yes --package=github:yhoops/yhostack -- yhostack update --root "C:/projects/my-app"
npm exec --yes --package=github:yhoops/yhostack -- yhostack update --root "C:/projects/my-app" --apply
```

Omit `--root` to use the current directory. Modified files are preserved by default. If you intentionally want to replace them, pass `--overwrite`; existing files are backed up under `.claude/skills/yhostack/.update-backups/` first:

```powershell
npm exec --yes --package=github:yhoops/yhostack -- yhostack update --root "C:/projects/my-app" --apply --overwrite
```

New installs record hashes for managed files. Older installs without a manifest are handled conservatively: the updater cannot distinguish prior local edits from old upstream content, so differing files are reported as conflicts and left untouched unless `--overwrite` is explicitly selected. This updates Claude Code project files only; it does not modify project settings, root guidance, or task data. Pi users should continue to use `pi update`.

## Pi support

Verified with Pi 1.8.0. Pi can install yhostack directly as a native package. From the package checkout's parent directory, install the current local working tree into this project's `.pi/settings.json`:

```sh
pi install ./yhostack --local --approve
```

After the Pi project is trusted, the package loads the `/yhostack` command, the main skill, and all seven focused skills. From a release or pushed repository, use the Git source instead:

```sh
pi install git:github.com/yhoops/yhostack@main --local --approve
```

`--local` keeps the package attached to the current project. Omit it only when you intentionally want the package available in your personal Pi setup. Then use Pi's `pi update` to update packages. The agent role prompts remain available to the lead for separate Pi sessions; this package does not pretend Pi has a built-in subagent orchestrator.

## Full oh-my-pi support

From the project root, preview the native OMP project files:

```sh
yhostack init --platform omp
```

Apply the preview:

```sh
yhostack init --platform omp --apply
```

This installs the main skill and seven focused skills, the `/yhostack` command, three project agents, and the task/context helper at `.omp/yhostack/tools/yhostack.py`. The lead delegates through OMP's native `task` capability while retaining discovery, product decisions, integration, and final acceptance. The implementer has write tools; researcher and reviewer are restricted to read-only tools.

Preview GitHub `main` updates, then apply them:

```sh
yhostack update --platform omp
yhostack update --platform omp --apply
```

Local edits are preserved. Use `--overwrite` only when you intend to replace them; existing files are backed up under `.omp/.update-backups/`. On older installs without hash records, differences are conservatively treated as local edits.

Verify skill discovery from the project root with `omp skill list`.

This project-scoped setup does not require a marketplace, modify global OMP settings, or execute local source extensions. You can also install the whole GitHub repository as a user-scoped OMP plugin, but that makes it available across your projects; use the project-file setup above when you want yhostack limited to one project.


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

Run the installer and package-command tests from the package root:

```powershell
npm test
```

Run the Python helper's behavior tests from the package parent:

```powershell
python -I -B -m unittest discover -s yhostack/tools -p test_yhostack.py
```

## Agent roles and runtime choice

The three source repositories do not provide a reusable product-grill delegate that should interview the user instead of the main agent. pstack's `poteto-agent` is a general delegated-work wrapper and its `comment-sicko` has a highly opinionated comment-review persona. Trellis's strongest transferable agent patterns are scoped research, explicit responsibility boundaries, recursion guards, and compact evidence-based reports. yhostack uses those ideas in three optional prompts under [`agents/`](./agents/README.md): a bounded implementer, a researcher, and an independent reviewer.

The grill itself stays in the main conversation because only the user can answer product-preference questions. Delegate fact-finding only when it is independent and bounded. Use Pi sessions when running under Pi; use subagents in other harnesses. Do not launch parallel workers just to simulate rigor.

## Decomposing a complete feature

For substantial features, begin with the user-visible flow and acceptance criteria, then inspect the codebase and identify the highest useful behavior-level test seam. Prefer vertical slices that each deliver a complete, independently verifiable user capability across the layers it needs. Define only real blocking dependencies, start work from the ready frontier, and parallelize only slices with independent interfaces and write areas. Keep tightly coupled changes with one owner. Use an expand-migrate-contract sequence only for broad mechanical changes that cannot remain valid as one slice. Keep technical contracts in the internal plan; present user-facing milestones as outcomes and ask the user only about scope, order, or priority when those affect the product. Use the existing task record by default, not a new issue per implementation step. The lead integrates all slices and verifies the complete flow.

## Ambitious prompts, empirical proof

An implementer may receive one bold, task-relevant hypothesis, such as a dramatic speedup on a real workload, deleting provably redundant code without behavior loss, turning a known bug class into a property test, or modeling an implicit invariant and searching for counterexamples. The ambition is a search direction, not a performance promise or scope expansion. Pair it with a falsifiable check and baseline; compare after changes using the same workload or behavior contract. Allow a root-cause refactor when justified, even if it is not the smallest diff. Iterate beyond a weak first attempt only while there is an evidence-backed gap and a bounded next hypothesis.

## The documentation policy for large projects

There is no one file that should hold everything. At large scale, an always-loaded root guide, a copied spec hierarchy, and a pile of per-task documents can all become stale if they lack clear owners and lifecycle. yhostack treats documentation as a map to authoritative knowledge, not as a copy of the codebase.

1. **The running system and code own behavior.** APIs, schemas, types, migrations, tests, lint, and CI should express and enforce what they can. “Put the lesson in code” does not mean bury rules in comments; it means make correct behavior the natural path and make repeatable mistakes fail a check. Keep product intent and decisions that cannot be enforced in concise, owned documentation. When agents repeat a mistake, fix the architecture or add a failing check before adding another rule.
2. **Root guidance is only a short entry point.** Keep cross-project rules there, then route by path or package. Do not put every package convention into one always-loaded file.
3. **Local knowledge belongs with its owner.** A package or bounded context may own a concise guide or executable contract. Use a small index to route to these only when the number of areas warrants it. Do not restate code, tests, schemas, or another spec. In a very large repository, keep the always-loaded overview as a compact navigation map to boundaries, owners, critical checks, and scoped knowledge. Load task-relevant context progressively; a 1k-token map can be a useful target, but cannot honestly guarantee complete understanding of the whole codebase.
4. **A substantial task gets one living recovery record.** Use the existing issue tracker or product-doc convention for the PRD, acceptance criteria, decisions, current phase, validation evidence, blockers, and next action. Update it in place at recovery boundaries, including before an intentional pause. After an interruption, verify the branch, worktree, artifacts, and relevant checks before resuming. At completion, extract durable lessons and archive the temporary task record so routine context does not load it. This keeps Trellis-style continuity without one new document per step or session. Small changes need no new record. Temporary research and design options are not permanent project truth.
5. **ADRs are selective.** Record a decision when it is consequential, hard to reverse or surprising, and there was a real trade-off. Keep one decision log, mark replaced entries superseded, and link to the current decision.
6. **UI artifacts are special-purpose.** For a new, unsettled visual direction, the requested `design.md` and HTML comparison demo exist to get user input. Keep only the selected decision in the project's real design system; remove throwaway options unless a review trail is still useful.
7. **Audit for drift.** Before adding or updating a doc, search for its current owner and conflicting copies. When rules grow, inventory them, delete duplicates, turn enforceable claims into checks, and test whether the remaining prose improves real work.

This is a deliberate middle ground. Trellis is right that projects need continuity and scoped context. pstack is right that code and tools should carry rules whenever possible. yhostack keeps the context injection and task continuity, without requiring a permanent artifact at every step.

## What was considered and adapted

This is a selective adaptation, not a claim that only one source is worth learning from.

### pstack

**Useful strengths:** a task router with situational playbooks; root-cause-first engineering; bold hypotheses paired with strict evidence; performance baselines; iterative improvements instead of accepting a weak first result; tests and tooling over repeated prose; and ablation as a way to prune agent instructions.

**Also in the repository:** plugin manifests, agents, a detailed developer guide, helper scripts, CI, and Benny, a Cursor-specific Slack triage/reproduction automation.

**Used in yhostack:** the router and risk-scaled workflows; reproduction and verification; explicitly measurable performance claims; structural fixes before instructions; pruning guidance that earns its context; and the pause/resume discipline of leaving a safe checkpoint and verifying the real branch and worktree before pickup. yhostack adapts this to one existing task tracker and does not automatically commit or rewrite user work just to pause. Cursor-specific model routing, extensive mode mechanics, multi-agent panels, and Benny's Slack automation are not copied into this personal package. A separate review agent or automation can be added when a real project and harness need it.

### Matt Pocock's skills

**Useful strengths across the repository:** product discovery and grilling; shared domain language; red-green-refactor TDD; a strong diagnosis loop; primary-source research; throwaway prototypes, including side-by-side visual options; deep-module design; separate spec/standards review; project-architecture surveys; and optional issue mapping, handoffs, and retrospectives.

**Also in the repository:** a Claude Code plugin manifest and marketplace, frontmatter/link/install scripts, CI and release workflows, ADRs and changesets, plus task-tracker integration. These are packaging and maintenance infrastructure, not just more prompt files.

**Used in yhostack:** discovery, concrete language choices for non-technical users, the HTML prototype pattern, measured debugging, TDD where there is a meaningful test seam, evidence-based architecture recommendations, vertical feature slices with real blocking dependencies, and one task lifecycle for projects without a tracker. The decomposition method is adapted without requiring an issue per step, high-concurrency team ticket graphs, deployment wizards, or team PR rituals, because those require project/team infrastructure that a personal idea-to-product skill should not assume. Plugin packaging and automated manifest checks remain a candidate next step once the workflow stops changing.

### Trellis

**Useful strengths:** a task-centered progression from requirements through implementation, verification, and finish; relevant specs loaded only for the package being changed; and a deliberate path for promoting durable lessons into project guidance.

**Also in the repository:** a TypeScript/Python CLI that initializes project structure, generates platform files, routes scoped specs into work context, tracks and archives tasks, maintains session memory, and supports multi-agent channels and hooks across several coding harnesses.

**Used in yhostack:** a preview-first project initializer, explicit path-based guidance selection, and one mutable task record with an archive lifecycle. The helper is a small standard-library Python script, not a general multi-platform runtime or automatic hook. That preserves task continuity and scoped context without imposing Trellis's entire generated project structure on every repository.

## Source and license notes

Reviewed local copies are in `../pstack/`, `../skills/`, and `../Trellis/`. Their repository licenses are MIT, MIT, and AGPL-3.0 respectively. yhostack expresses selected workflows in original wording rather than copying source skill files. If you later transplant source text or code directly, preserve the applicable notices and review the Trellis AGPL terms before redistributing derived material.

## Current scope

This is an initial personal pack, not a tested universal framework. The workflow choices reflect the preferences stated by the owner and the source skills inspected. Keep or revise them based on real tasks. Do not add more skills merely to mirror the source repositories.
