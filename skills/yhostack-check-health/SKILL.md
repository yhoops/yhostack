---
name: yhostack-check-health
description: Audit yhostack's own agent-facing guidance for redundancy while preserving user-visible capabilities.
---

# yhostack-check-health

Run only when the user invokes this skill directly. It maintains yhostack's own workflow instructions; it is not a project-task route or a check of the target project's health.

Actively maintain the workflow. Prefer a small, verified improvement over a large rewrite. Never remove a capability because one task did not use it. Keep a clean rollback point and preserve unrelated user changes.

## Locate and confirm

Use a user-provided path when present. Otherwise check the current workspace first, then the known user-scoped roots for the active host: `.omp/skills/yhostack/`, `.agents/skills/yhostack/`, `.claude/skills/yhostack/`, `~/.omp/agent/skills/yhostack/`, `~/.agents/skills/yhostack/`, and `~/.claude/skills/yhostack/`. Do not scan an entire home directory. Resolve symlinks and report every match with its version/source and scope. If more than one match exists, ask the user which installation to maintain. Never edit a user-scoped copy when a workspace copy is selected.

Before writing, show the selected root, scope, detected version, proposed files, and whether the work will add checks, remove duplicate prose, or change routing. Ask the user to confirm the selected installation. A user-provided path and explicit confirmation take precedence over discovery order.

## Establish the baseline and inventory

Record the selected project/revision, existing focused checks, installed and loaded skills, active records, configured concurrency, and worktree state. Reuse the existing task tracker; do not create a diary or duplicate spec.

Inventory every agent-facing source in scope: `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, `.cursor/rules/**`, `.claude/rules/**`, all skill files/manifests, architecture/spec Markdown, and any other rule injected into the agent context. For each file, record its exact repository-relative path and UTF-8 byte size. For **every distinct claim**, record its line range, short claim, classification, authoritative source/evidence, and disposition:

| File (bytes) | Claim / lines | Class | Source or enforcing check | Action |
| --- | --- | --- | --- | --- |

Classes are exclusive:

- **Restates code/types:** source or schema already guarantees the claim. Identify that source; remove only the duplicate.
- **Mechanically enforceable:** a deterministic lint, type check, CI rule, or behavior test can enforce it. Add the check first, demonstrate it catches the failure, then remove only the prose now covered.
- **Irreducible judgment:** user preference, prioritization, ambiguous evidence, or context-dependent trade-off. Candidate to keep only if it changes a decision and can be made concise.

Do not classify an aspiration as mechanically enforced merely because it contains “must”. Do not classify a claim as redundant without locating its actual source of truth. Report ignored/excluded directories and generated/installed copies separately so the scope is auditable. Also check frontmatter, links, package inclusion, route overlap, and Unicode emoji used as frontend icons.

Report the inventory and proposed executable checks before pruning. Preserve capabilities, entrypoints, licenses and unrelated user edits. One task's unused skill is not evidence that the skill is useless.

## Enforce before pruning

For every proposed prose deletion, name the executable check that replaces it. First add the check; prove it fails on the target defect and passes after the correction; only then delete the covered prose. Prefer tests of a public user-visible behavior over source-text checks. Keep the root coordinator a small router. Keep specialists scoped by primary decision, and verify no competing skill owns the same route.

Concurrency is project-configurable. Read `.yhostack/config.json` `workflow.max_concurrency`; if absent, use 20. To change it, show the user these project-local commands and the range (1–64):

```sh
python <yhostack-tools-path>/yhostack.py --root <project> config show
python <yhostack-tools-path>/yhostack.py --root <project> config set --max-concurrency 6
```

Do not choose a new value for the user. The `config set` command changes only that project's configuration; run it only after the user selects a value and confirms the target project. Schedule independent reads, research, model comparisons, and probes concurrently up to the configured cap. Serialize coupled writes; one owner per write area; no nested delegation. If the host cannot provide workers, state the limitation and continue safely.

## Pre-register and run the blinded ablation

Before reading scored results or deleting surviving judgment text, write a timestamped, immutable preregistration. Name 1–2 real tasks from this repository, their exact baseline, an objective 0–10 rubric, user-visible stress probes, model/role/tools/environment, randomization, planned replications, exclusion rules, and prune threshold. Use existing tests where they exercise the real behavior; add a probe only for a concrete uncovered failure mode. Record the preregistration hash or otherwise make later edits detectable.

For each task, run three fresh isolated replicates for each condition on clean copies of the same code and data. The only intentional condition difference is agent-facing text:

- **A:** all current instructions and skills.
- **B:** domain-only instructions plus identical minimal root instructions.
- **C:** identical minimal root instructions and no extra docs/skills.

Keep the user task, code, dependencies, model and version, role, tools, sampling settings, and runtime constant. Ensure condition commits differ only in the selected text; inspect their non-text trees before starting. Randomize opaque condition/run IDs. Isolate writable checkouts; no shared memory, files, or nested delegation between replicates.

Capture each agent transcript and the effective prompt/context manifest. For each file, distinguish **injected/preloaded**, **available but not injected**, and **actually opened/read through a tool**. Do not infer “opened” from presence in a system prompt. If the host cannot expose prompt provenance or read events, report that measurement as unavailable, narrow the claim, and do not present the run as a transcript-verified ablation.

Invalidate and rerun a replicate for a wrong baseline, extra text, leakage, cross-run state, shared writes, transport/model failure, malformed output, or missing required artifact. Publish counts and reasons; never silently drop failures. If a valid replicate cannot be obtained, report the comparison inconclusive and retain the text under review.

Before runs, define scores and probes so a grader can apply them without knowing the condition. After runs, strip branch names, SHAs, condition/run IDs, transcripts and notes from diffs/build artifacts; randomize their presentation. A separate judge model grades only these blinded artifacts. Run the registered automated probes against each isolated artifact. Do not let the judge see prompts or condition labels. If an independent judge or reliable blinding is unavailable, stop pruning and report the evaluation as inconclusive; do not grade your own work under concealed labels.

Use the preregistered prune rule. For example, on the same 0–10 rubric, retain an added text tier only if its median beats **each** next-smaller tier by at least 2 points and automated-probe reliability is no lower. Apply this rule as written; do not move the threshold after seeing scores. Prune only the tested prose that fails the rule, not a skill's user-visible capability, route, manifest, or license. A tie, noisy result, missing transcript evidence, or insufficient valid replicates is inconclusive—not proof the text is useless.

## Preserve and report

Delete only the exact prose that fails the preregistered rule or is demonstrably replaced by a passing executable check. Convert recurring failures into tests or lints, not longer instructions. Do not delete a skill, route, user-visible capability, or license because its prompt text loses one task-specific comparison; report that decision separately and ask before removing a capability.

After the final edit, run the focused checks and real entry point; rerun every registered stress probe. Report the selected installation/version, baseline, full path-and-byte inventory with claim classes, added checks and their red/green evidence, and A/B/C scorecards (all runs, medians, probe reliability, invalid runs and exclusions). List which files were injected, merely available and actually opened; explicitly name files never opened. Explain which extra text helped, hurt or made no measurable difference. State remaining judgment and exact commands. If the provenance, sample size, blinding, judge, or probes are inconclusive, say so and retain the unproven text/capability instead of claiming a successful ablation.
