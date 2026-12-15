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

Use an AI coding environment that supports Agent Skills. The installer supports Claude Code, oh-my-pi (OMP), and Codex; installation requires **Node.js 22+ and npm**. Python 3 is needed only for the optional task/context helper. Magpie's Library can manage these skills and distribute them to Codex.

### 1. Set up the local command

No clone is required. Install directly from the repository's default branch:

```sh
npm install -g git+https://github.com/yhoops/yhostack.git
```

This follows the default branch. To pin a version, append its release tag to the URL (for example, `#vX.Y.Z`). Alternatively, install from a local checkout by running this from the directory containing the `yhostack` folder:

```sh
npm install -g ./yhostack
```

To avoid global installation, replace `yhostack` below with `node ./yhostack/cli.cjs` and run from that parent directory.

### 2. Choose the install location and Agent

Run in a terminal:

```sh
yhostack init
```

Choose the **current working directory (project scope)** or **Agent user root (across projects)**, then **Claude Code, oh-my-pi (OMP), Codex, or all**. The installer shows every target directory and file before asking for confirmation. Declining or cancelling writes nothing.

Explicit flags are also supported. Project directories must already exist; user roots can be created by the installer. Explicit commands preview by default; add `--apply` to install.

#### Agent user roots (across projects)

```sh
yhostack init --scope user --platform claude,omp
yhostack init --scope user --platform claude,omp --apply
```

For one Agent, replace `claude,omp` with `claude`, `omp`, or `codex`. Non-interactive user installation requires an explicit Agent.

- Claude Code defaults to [`~/.claude/`](https://code.claude.com/docs/en/sub-agents#choose-the-subagent-scope), respecting `CLAUDE_CONFIG_DIR`.
- OMP defaults to [`~/.omp/agent/`](https://github.com/can1357/oh-my-pi/blob/main/docs/config-usage.md), respecting `PI_CONFIG_DIR`, default-profile `PI_CODING_AGENT_DIR`, and `OMP_PROFILE` (with `PI_PROFILE` fallback).
- Codex defaults to `~/.agents/skills/`; project skills are installed to `.agents/skills/`. This does not create or overwrite the project's `AGENTS.md`. Invoke the coordinator as `$yhostack` and specialist skills as `$yhostack-<name>`.
- `--scope user --platform omp --root "C:/agent-config"` writes skills, commands, and roles directly under that Agent root, without nesting `.omp/`. A custom user `--root` accepts one Agent at a time; the installer does not configure the Agent to discover that custom directory.
- `--scope user --platform codex` installs to `~/.agents/skills/`. Codex project skills go in `.agents/skills/`; the installer does not write project `AGENTS.md`, settings, or custom role files.

#### Claude Code

```sh
yhostack init --root "C:/projects/my-app"
yhostack init --root "C:/projects/my-app" --apply
```

Skills and optional agent roles go into the project's `.claude/` directory. `--scope project` makes the scope explicit; omitting `--root` uses the current working directory.

#### oh-my-pi

```sh
yhostack init --platform omp --root "C:/projects/my-app"
yhostack init --platform omp --root "C:/projects/my-app" --apply
```

Skills, commands, optional agents, and the helper go into `.omp/`. Run `omp skill list` in the target project to inspect skill discovery.

#### Codex and Magpie

Codex discovers project skills in `.agents/skills/` and user skills in `~/.agents/skills/`. Preview and install with:

```sh
yhostack init --platform codex --root "C:/projects/my-app"
yhostack init --platform codex --root "C:/projects/my-app" --apply
yhostack init --scope user --platform codex
yhostack init --scope user --platform codex --apply
```

Use `$yhostack` or `$yhostack-<name>` in Codex. Delegation uses Codex's native subagents; the installer does not write Codex settings, project `AGENTS.md`, or custom role files. `version`, `check`, and `update` also accept `--platform codex`.

Magpie is a skill manager, not a separate Agent platform. The safest user-level path is to install into Codex's shared skill directory, then hand the skills to Magpie:

```sh
yhostack init --scope user --platform codex --apply
magpie library skill hand-over yhostack yhostack-discover yhostack-prototype yhostack-verify yhostack-init yhostack-task yhostack-knowledge yhostack-architecture yhostack-skill-discovery yhostack-check-health grilling to-spec to-tickets improve-codebase-architecture reframe sharpen create-verification-skill tdd correct no-prose
```

Use `yhostack init` to install the complete bundle. If syncing individual skills with Magpie, select all 20 directories above and preserve `skills/poteto-mode/playbooks/eval.md` for `no-prose`. Avoid having Magpie and the installer update the same directories concurrently. See [Magpie Library docs](https://usemagpie.ai/docs/library) and [Codex Skills docs](https://developers.openai.com/codex/build-skills).

#### Pi

Pi uses native package installation and does not need the local command above. From the target project, point to your checkout:

```sh
pi install "C:/path/to/yhostack" --local --approve
```

Or install the version pushed to GitHub:

```sh
pi install git:github.com/yhoops/yhostack@main --local --approve
```

`--local` registers the package in the current project's `.pi/settings.json`. Once the project is trusted, its command and skills become available. The repository records verification with Pi 1.8.0.

### 3. Start your first task

Open a new session and invoke yhostack natively: `$yhostack` in Codex, `/yhostack` where the host exposes slash commands. You do not need to memorize specialist skill names.

**One installation includes 20 skills** with the coordinator, nine yhostack specialists and ten standalone upstream skills. All targets receive the supporting resources, licenses, source manifest and helper. Claude Code and OMP also receive three optional roles unless you pass `--no-agents`.

Project and user installs preserve settings, root guidance, task data and identical files. Differing files such as an existing `tdd/SKILL.md`, invalid manifests and linked paths stop installation. All selected targets are checked before writing. Use the update command for upgrades. Disk or permission failures may leave partial files. Avoid concurrent changes to the destination.

## How it works

Start at the first unmet outcome. Default to the smallest usable vertical slice, then iterate from feedback. Small changes go straight to implementation; discovery, specs, tickets, architecture reviews, and TDD are optional tools, not mandatory gates. Prefer usable progress and accept proportionate technical debt; protect user decisions, private data, destructive operations, and real security boundaries. Resume from the existing task record after checking the working tree.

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

Codex can use the same installer and updater commands with `--platform codex`; its project skill root is `.agents/skills/` and its user skill root is `~/.agents/skills/`. Magpie users can import the yhostack skill folders into **Library → Skills** and enable Codex, or use the project install. Choose one manager for a destination so their updates do not compete.

<details>
<summary><strong>Update Claude Code / OMP / Codex project or user files</strong></summary>

With the local command installed, inspect the CLI and project versions, then compare against GitHub's latest stable release:

```sh
yhostack version --root "C:/projects/my-app"
yhostack check --root "C:/projects/my-app"
```

Omit `--root` to use the current directory. Claude Code, OMP, and Codex installs are detected automatically; if multiple exist, select one with `--platform claude`, `--platform omp`, or `--platform codex`. `version` is offline. `check` queries the latest published GitHub Release (`vMAJOR.MINOR.PATCH`) and never reports “up to date” when no release exists or the network check fails. Pi packages do not use the Claude/OMP install manifest; inspect and update those through Pi's package management (`pi update`).

`update` applies the latest stable release to the target project's skills, commands, and helper files; it does not update the globally installed CLI. Upgrade the CLI independently through its original installation channel. An updater only knows the assets bundled with its own version; an old CLI cannot install skills added in the future. The current CLI fills missing assets in older installations from its current manifest. Stable versions use `vMAJOR.MINOR.PATCH` tags with matching GitHub Releases. Preview first with `--dry-run`:

```sh
yhostack update --root "C:/projects/my-app" --dry-run
yhostack update --root "C:/projects/my-app"
```

For OMP project commands, add `--platform omp`. User installations require the same scope and one explicit Agent:

```sh
yhostack version --scope user --platform omp
yhostack check --scope user --platform omp
yhostack update --scope user --platform omp --dry-run
yhostack update --scope user --platform omp
```

Keep the same `--root` for a custom Agent directory. Check and update each Agent separately; user installations are not written back into a project. If no stable release exists, the default update stops; use `--ref <branch-or-tag>` to explicitly choose a development branch or another tag. Pi packages remain managed by Pi; use `pi update`.

Local edits are preserved by default. Add `--overwrite` only when replacement is intended; existing files are backed up first:

- Claude Code: `.claude/skills/yhostack/.update-backups/`
- OMP: `.omp/.update-backups/`
- Codex: `.agents/skills/yhostack/.update-backups/`

User-scope backups use the same relative layout directly inside the selected Agent root (`skills/yhostack/.update-backups/` for Claude Code and Codex, `.update-backups/` for OMP).

On older installs without hashes, differences are conservatively treated as local edits. Updates do not change project settings, root guidance, or task data.

</details>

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

`init` previews; `--apply` creates minimal configuration and task directories without generating root guidance. `context` explicitly discovers project guidance and rules for the target paths; it is not an automatic context hook. Keep an existing task system instead of creating parallel records. Before archiving, every checked criterion records how it was actually verified: use `observed:` for manual or interactive acceptance and describe what you saw; use `check:` to bind it to the latest passing `checks --task` command for that task. A human judges observations. `check` only tests the process exit code, so put meaningful assertions in the test or command itself. The helper no longer treats file existence or URL format as proof of content.

Substantial, multi-step, or likely cross-session work defaults to one task file; `task new` also creates an append-only `<slug>.decisions.tsv`. Log key decisions, completed verifiable slices, pivots, blockers, pauses, and final verification with reasons, evidence pointers, and results, not routine actions. The task file owns current state; the log preserves process facts that cannot be recovered from the final code. The coordinator should append entries at meaningful checkpoints rather than trying to reconstruct the trail at the end.

Installed helper locations: `.claude/skills/yhostack/tools/yhostack.py` for Claude Code, `.omp/yhostack/tools/yhostack.py` for OMP, and `.agents/skills/yhostack/tools/yhostack.py` for Codex.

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
- **Trellis:** context continuity, path-scoped guidance, knowledge ownership, and task archival. No full runtime or automatic hook infrastructure.
- **[beautify-github-readme](https://github.com/oil-oil/beautify-github-readme):** content hierarchy, project-native visual language, and rendered review. Its original skill, asset scripts, and promotion workflow are not bundled.

Documentation maps authoritative knowledge rather than duplicating the codebase. Prefer architecture, types, tests, lint, and CI for enforceable constraints; keep other knowledge with its domain. The coordinator is not a project encyclopedia. See [knowledge](skills/yhostack-knowledge/SKILL.md) for the full policy.

Delegation uses the active environment: native `task` under OMP, Codex's native subagents, and separate sessions under Pi. The Pi package does not include an automatic multi-agent orchestrator; available roles do not mean every task starts workers.

</details>

**License note:** this package has no open-source license grant of its own. The included verbatim Matt Pocock and pstack skill snapshots are distributed under their respective MIT licenses, whose original texts ship alongside them. `sources.json` records source revisions and per-file SHA-256 hashes. Their licenses do not grant rights to the rest of yhostack. Trellis uses AGPL-3.0 and beautify-github-readme MIT; neither source's code or original skill text is included here.
