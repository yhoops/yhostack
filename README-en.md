# yhostack

**Clarify the idea. Build the software. Verify the result.**

An AI engineering skill pack for solo developers. You decide the problem and the experience; yhostack coordinates investigation, design, implementation, and verification. Usability and presentation matter, and delivery needs evidence.

[简体中文（默认）](README.md) · **English**

[Quick start](#quick-start) · [How it works](#how-it-works) · [On-demand capabilities](#on-demand-capabilities) · [Updates and maintenance](#updates-and-maintenance)

## One entry point, from where you are

After installation, invoke the yhostack skill using your host's native syntax and describe your goal. In Codex, use `$yhostack`. For example:

```text
$yhostack I want to build a tool for organizing reading notes.
Help me identify the most useful problem before defining the first version.
```

This is an invocation example, not a demonstrated result. Bring an existing screen, a failed test, or an interrupted task too: the coordinator checks the actual project state and chooses the next step instead of restarting a fixed process.

- **An unsettled idea:** ask only questions that change the product outcome; the agent investigates technical facts.
- **Work in progress:** follow existing code and conventions, fix root causes, and cover affected callers.
- **Ready to deliver:** verify with relevant tests, measurements, or the actual interface; report failures and unverified claims.

> Small, clear changes stay direct. Decomposition, delegation, and recovery records are for work that benefits from them.

## Quick start

Install Node.js 22+, npm, Git and Python 3. Install the CLI globally and run `yhostack init` in each project root to set up skills, tasks, your workspace and native hooks in one pass.

```sh
npm install -g git+https://github.com/yhoops/yhostack.git
cd my-project
yhostack init
```

Simplified Chinese is the default. Press Enter to continue or use the arrow keys to select English. Set `--lang zh` or `--lang en` for one invocation. Edit the suggested local identity or Git name, including Chinese names. Detected hosts start selected. Move with ↑↓, toggle with Space, select all with A, invert with I, confirm with Enter or cancel with Esc or Ctrl+C.

The wizard expands the current step and collapses confirmed choices to one line. Cyan marks keyboard focus, green marks completed steps, and yellow highlights host trust actions. The completion page lists configured hosts, your workspace and startup commands.

```text
  ◢ yhostack  v0.2.3
  │
  ✓  Language  English
  ✓  Developer yhoops
  ◆  Choose platforms  Selected 2/4
  │  › [✓] Claude Code                    Detected
  │    [✓] Codex                          Detected
  │    [ ] Oh My Pi                       Not detected
  │    [ ] Pi                             Not detected
  │  ↑↓ Move   Space Toggle   A All   I Invert
  └  Enter Confirm   Esc Cancel
```

Resizing adapts the layout, and long paths wrap to terminal columns. Set `NO_COLOR=1` to disable colors or `YHOSTACK_ASCII=1` to use ASCII structural symbols. Piped output and `TERM=dumb` use linear text. Supply a developer name and platform flags for these environments.

Choose one example. With only `-u` the wizard asks for platforms. Supplying both the name and platform flags installs immediately. Use `--dry-run` to preview.

```sh
yhostack init --lang en
yhostack init -u your-name
yhostack init -u your-name --claude
yhostack init -u your-name --codex
yhostack init -u your-name --omp
yhostack init -u your-name --pi
yhostack init -u your-name --codex --pi --dry-run
yhostack init -u your-name --claude --codex --omp --pi
```

For scripts, supply `-u NAME` and at least one platform flag. Use `--root DIR` for an existing project and `--no-agents` to skip helper roles. Legacy `--platform claude,omp` previews by default and writes with `--apply`. It uses the local identity, Git name or `developer` if the name is omitted. The CLI accepts `--scope project` and `--enable-hooks` and rejects `--scope user`. Manage older user installations manually.

### Startup and session recovery

Trust the project and start a new session from its root. In Codex review and trust the hook in `/hooks` or Settings. Installation registers hooks. Host trust controls loading.

| Host | Invoke | Project paths | Event |
| --- | --- | --- | --- |
| Claude Code | `/yhostack` | `.claude/settings.json`, `.claude/skills/` | `SessionStart` |
| Codex | `$yhostack` | `.codex/hooks.json`, `.agents/skills/` | `SessionStart` |
| Oh My Pi | `/yhostack` | `.omp/extensions/`, `.omp/skills/` | `before_agent_start` |
| Pi | `/yhostack` | `.pi/extensions/`, `.agents/skills/` | `before_agent_start` |

The Git-ignored `.yhostack/.developer` stores the current checkout identity. Switch with `yhostack init -u other-name --codex` using the appropriate platform flags. Each `.yhostack/workspace/<name>/` contains a `current-task` pointer and `journal.md`. Tasks, decisions, acceptance evidence and archives are shared.

`task new` selects the new task. Use `task switch --slug <slug>` to resume an existing one. Hooks prioritize that task, progress and next action, falling back to active tasks if the pointer is stale. Claude Code and Codex refresh on startup, resume and compaction. OMP and Pi refresh at the next user prompt.

All four native hooks automatically inject the same engineering principles. Deliver the smallest runnable slice, keep solutions focused on actual requirements, avoid excessive defensive code, and verify according to risk. Add abstractions, optimization, compatibility layers, or architectural changes when evidence shows a real need, while protecting data integrity, user decisions, and real security boundaries.

Git is optional. Hooks and task resumption do not initialize Git, create branches, or switch branches. Git projects check the existing branch and diff when relevant. Non-Git projects continue from task records and project files.

## How it works

Start at the first unmet outcome. Deliver the smallest usable vertical slice, then iterate from verification and feedback. Keep the solution focused on known requirements, validate unknown inputs at boundaries, and handle errors where recovery or reporting has real value. Accept proportionate technical debt and improve it when evidence shows a real maintenance, performance, or reliability problem. Match verification to risk while protecting data integrity, user decisions, privacy, destructive operations, and real security boundaries.

## On-demand capabilities

**The yhostack skill is the single entry point. These are focused workflows it selects, not a checklist every task must follow.**

| Need | Workflow |
| --- | --- |
| An unclear idea | [discover](skills/yhostack-discover/SKILL.md) · Goals and testable scope |
| An unsettled interface or interaction | [prototype](skills/yhostack-prototype/SKILL.md) · Compare real options |
| A bug, performance claim, or risky behavior | [verify](skills/yhostack-verify/SKILL.md) · Evidence from execution |
| Project setup or scoped guidance | [init](skills/yhostack-init/SKILL.md) · Preview first, select by path |
| Work with multiple steps, outcomes, or session boundaries | [task](skills/yhostack-task/SKILL.md) · Current state plus an append-only decision log |
| A lesson worth preserving | [knowledge](skills/yhostack-knowledge/SKILL.md) · One authoritative home |
| A codebase getting hard to change | [architecture](skills/yhostack-architecture/SKILL.md) · Evidence-backed improvements |
| Feature planning needs an external specialist | [skill-discovery](skills/yhostack-skill-discovery/SKILL.md) · Check overlap, research, recommend and install only to the project after confirmation |

Ten upstream skills sit beside `yhostack` under `skills/`. Let `$yhostack` select one using the [route table](skills/yhostack/references/routes.md), or invoke `$grilling`, `$to-tickets` or `$tdd` directly in Codex. Upstream invocation policies are preserved.

- Matt Pocock provides `grilling`, `to-spec`, `to-tickets` and `improve-codebase-architecture`.
- pstack provides `reframe`, `sharpen`, `create-verification-skill`, `tdd`, `correct` and `no-prose`. The coordinator accepts `create-verification` as shorthand. Use `$create-verification-skill` for direct invocation.

`yhostack-check-health` is not a `/yhostack` task route. Invoke it directly only to audit or trim yhostack's own guidance (for example, redundant `SKILL.md` content); it does not check a target project's health.

Only when a new project's stack is unresolved and the choice materially changes the outcome should the agent compare current mainstream options with sources and ask about preferences that affect the decision. Do not reopen a settled choice.

Before specialized work, inspect available project and harness skills. Load only applicable skills and tell the user their names and purpose. If none fits, investigate directly; do not install or pile on unrelated skills. The coordinator routes, and details load on demand rather than loading every skill in full.

[Coordinator rules](skills/yhostack/SKILL.md) · [Agent roles and boundaries](agents/README.md)

## Updates and maintenance

`version` works offline. `check` compares against the latest stable GitHub release. Commands cover all installed project platforms by default. Select one with `--platform pi`. Codex and Pi share skills, so updating those files affects both.

```sh
yhostack version
yhostack check
yhostack update --dry-run
yhostack update
yhostack update --platform pi --ref main --dry-run
```

Use `--ref` to select a branch or tag when no stable release exists. Updates preserve local edits by default. `--overwrite` allows replacement. See the reported project-local `.update-backups/` directory for backups. For older projects, upgrade the CLI and project assets, then run `init -u NAME` and select your hosts to add workspaces and register hooks.

## Uninstall

From the project root, preview and then remove the project workflow:

```sh
yhostack uninstall --dry-run
yhostack uninstall
```

Use `--platform pi` to remove one host. Uninstall verifies the install manifest and removes only unmodified yhostack assets and hooks. Local edits are preserved. When Codex and Pi share skills, removing one keeps skills still used by the other. Project tasks, `.yhostack/.developer` and personal workspaces are kept.

After uninstalling the project workflow, remove the global CLI with npm:

```sh
npm uninstall -g @yhoops/yhostack
```

<details>
<summary><strong>Use task records and the context helper</strong></summary>

The helper uses Python's standard library only. Run these commands from the checkout's parent directory and replace `<project-path>`:
The per-project concurrency cap lives in `.yhostack/config.json`; it defaults to 20 and accepts 1–64:

```sh
python ./yhostack/tools/yhostack.py --root <project-path> config show
python ./yhostack/tools/yhostack.py --root <project-path> config set --max-concurrency 6
```

The agent can batch independent local checks with `python ./yhostack/tools/yhostack.py --root <project-path> checks --job '{"name":"unit","command":["npm","test"]}'`. Repeat `--job` for more checks. Add `--task <slug>` to record each result in that task's decision log so `check:` acceptance criteria can use the latest result. The helper enforces the configured cap and reports each process result. Commands use argument arrays without a shell, run inside the project, and time out after 30 minutes. This cap applies only to that local check batch, not host subagent scheduling. The active Agent host controls subagent concurrency; the coordinator serializes coupled writes.


```sh
python ./yhostack/tools/yhostack.py --root <project-path> init
python ./yhostack/tools/yhostack.py --root <project-path> init --apply
python ./yhostack/tools/yhostack.py --root <project-path> context src/billing/handler.py
python ./yhostack/tools/yhostack.py --root <project-path> task new --slug export-report --title "Export report"
python ./yhostack/tools/yhostack.py --root <project-path> task log --slug export-report --phase plan --decision "Keep task state and add a decision trail" --why "Resume across sessions without repeating decisions" --evidence docs/product-brief.md --result open
python ./yhostack/tools/yhostack.py --root <project-path> task list
# Manual acceptance: - [x] Export 10 rows (observed: reopened CSV and confirmed 10)
# Command acceptance: - [x] Export check passes (check: export)
python ./yhostack/tools/yhostack.py --root <project-path> checks --task export-report --job '{"name":"export","command":["npm","test"]}'
python ./yhostack/tools/yhostack.py --root <project-path> task archive --slug export-report
```

The standalone Python helper’s `init` previews; `--apply` creates minimal configuration and task directories without generating root guidance. `context` explicitly discovers project guidance and rules for the target paths; it is not an automatic context hook. Keep an existing task system instead of creating parallel records. Before archiving, every checked criterion records how it was actually verified: use `observed:` for manual or interactive acceptance and describe what you saw; use `check:` to bind it to the latest passing `checks --task` command for that task. A human judges observations. `check` only tests the process exit code, so put meaningful assertions in the test or command itself. The helper no longer treats file existence or URL format as proof of content.

Substantial, multi-step, or likely cross-session work defaults to one task file; `task new` also creates an append-only `<slug>.decisions.tsv`. Log key decisions, completed verifiable slices, pivots, blockers, pauses, and final verification with reasons, evidence pointers, and results, not routine actions. The task file owns current state; the log preserves process facts that cannot be recovered from the final code. The coordinator should append entries at meaningful checkpoints rather than trying to reconstruct the trail at the end.

Installed helper locations: `.claude/skills/yhostack/tools/yhostack.py` for Claude Code, `.omp/yhostack/tools/yhostack.py` for OMP, and `.agents/skills/yhostack/tools/yhostack.py` for Codex and Pi.

</details>

<details>
<summary><strong>Run project checks</strong></summary>

From the checkout root, run installer, updater, and packaging tests:

```sh
npm test
npm run test:workflow  # Installation and workflow checks; requires Python 3
```

From its parent directory, run the Python helper tests:

```sh
python -I -B -m unittest discover -s yhostack/tools -p test_yhostack.py
```

</details>

## Sources and limits

yhostack is a personal engineering workflow refined through real projects, not a standalone development platform or a promise that prompts alone produce production quality. Results depend on the model, tools, project, and verification evidence.

<details>
<summary><strong>What is adapted, and what stays out</strong></summary>

- **pstack:** task routing, root-cause fixes, ambitious hypotheses with measurements, and state verification before resuming. No Cursor-specific model routing, Slack automation, or extensive mode system.
- **Matt Pocock's skills:** product discovery, visual prototypes, behavioral verification, vertical feature slices, and architecture improvements. No mandatory team ticket system or copied PR rituals.
- **Trellis:** context continuity, path-scoped guidance, knowledge ownership, and task archival. Native session injection follows [mini-trellis](https://github.com/Tiger-zzZ/mini-trellis).
- **[beautify-github-readme](https://github.com/oil-oil/beautify-github-readme):** content hierarchy, project-native visual language, and rendered review. Its original skill, asset scripts, and promotion workflow are not bundled.

Documentation maps authoritative knowledge rather than duplicating the codebase. Prefer architecture, types, tests, lint, and CI for enforceable constraints; keep other knowledge with its domain. The coordinator is not a project encyclopedia. See [knowledge](skills/yhostack-knowledge/SKILL.md) for the full policy.

Delegation uses the active environment: native `task` under OMP, Codex's native subagents, and separate sessions under Pi. The Pi package does not include an automatic multi-agent orchestrator; available roles do not mean every task starts workers.

</details>

**License note:** this package has no open-source license grant of its own. The included verbatim Matt Pocock and pstack skill snapshots are distributed under their respective MIT licenses, whose original texts ship alongside them. `sources.json` records source revisions and per-file SHA-256 hashes. Their licenses do not grant rights to the rest of yhostack. Trellis uses AGPL-3.0 and beautify-github-readme MIT; neither source's code or original skill text is included here.
