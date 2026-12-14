# yhostack

**把想法说清楚，把软件做出来，把结果验明白。**

面向个人开发者的 AI 工程技能包。你决定要解决什么问题、希望得到什么体验；yhostack 负责组织调查、设计、实现与验证。既关心好不好用、好不好看，也要求结果有证据。

**简体中文（默认）** · [English](README-en.md)

[快速开始](#快速开始) · [工作方式](#工作方式) · [按需能力](#按需能力) · [更新与维护](#更新与维护)

## 一个入口，从当前状态继续

安装后，在项目会话里调用 yhostack 技能，再说出你的目标。Codex 使用 `$yhostack`，支持斜杠命令的环境使用 `/yhostack`。例如：

```text
$yhostack 我想做一个整理阅读笔记的工具。
先帮我找到最值得解决的问题，再确定第一版。
```

这是调用示例，不是效果演示。你也可以带着已有页面、失败的测试或中断的任务回来；总入口会先检查项目现状，再选择下一步，不要求从头走完整流程。

- **想法没定：** 只追问会改变产品结果的问题，技术事实由 Agent 自己调查。
- **已经在做：** 沿用现有代码与约定，修根因，完成受影响的调用链。
- **准备交付：** 用相关测试、测量或实际界面验证，说明失败与未验证之处。

> 小而明确的改动直接做。复杂任务才需要拆分、委派和恢复记录。

## 快速开始

需要支持 Agent Skills 的 AI 编程环境。安装器支持 Claude Code、oh-my-pi（OMP）和 Codex，使用 **Node.js 22+ 和 npm**；Python 3 只用于可选的任务与上下文辅助工具。Magpie 的 Library 可管理这些兼容技能并分发给 Codex。

### 1. 准备本地命令

不需要先克隆仓库；可直接从 GitHub 仓库默认分支安装：

```sh
npm install -g git+https://github.com/yhoops/yhostack.git
```

此命令跟随默认分支；需要固定版本时，可将 URL 末尾替换为对应的 release tag（例如 `#vX.Y.Z`）。也可在包含本地 `yhostack` 文件夹的上一级目录安装：

```sh
npm install -g ./yhostack
```

不想全局安装，可用 `node ./yhostack/cli.cjs` 替代下文的 `yhostack`，并从该上一级目录执行。

### 2. 选择安装位置和 Agent

在终端运行：

```sh
yhostack init
```

依次选择**当前工作目录（项目级）**或 **Agent 根目录（用户级，跨项目）**，再选择 **Claude Code、oh-my-pi（OMP）、Codex 或全部**。安装器展示每个目标目录和文件列表，确认后才写入；拒绝确认或取消不会写文件。

也可以直接传参数。项目目录必须已存在；用户级目录可以由安装器创建。参数命令默认只预览，加 `--apply` 才安装。

#### Agent 根目录（跨项目）

```sh
yhostack init --scope user --platform claude,omp
yhostack init --scope user --platform claude,omp --apply
```

只装一个 Agent 时，将 `claude,omp` 换成 `claude` 或 `omp`。非交互式用户级安装必须明确指定 Agent。

- Claude Code 默认安装到 [`~/.claude/`](https://code.claude.com/docs/en/sub-agents#choose-the-subagent-scope)，遵循 `CLAUDE_CONFIG_DIR`。
- OMP 默认安装到 [`~/.omp/agent/`](https://github.com/can1357/oh-my-pi/blob/main/docs/config-usage.md)，遵循 `PI_CONFIG_DIR`、默认配置下的 `PI_CODING_AGENT_DIR` 和 `OMP_PROFILE`（兼容 `PI_PROFILE`）。
- Codex 默认安装到 `~/.agents/skills/`；项目级技能安装到 `.agents/skills/`，无需生成或覆盖项目 `AGENTS.md`。Codex 中用 `$yhostack` 调用总协调，用 `$yhostack-init` 等名称显式选择专项技能。
- `--scope user --platform omp --root "C:/agent-config"` 将技能、命令和角色直接写到指定 Agent 根目录，不再嵌套 `.omp/`。自定义 `--root` 每次只能选择一个 Agent；安装器不会修改 Agent 配置来启用这个自定义目录。

#### Claude Code

```sh
yhostack init --root "C:/projects/my-app"
yhostack init --root "C:/projects/my-app" --apply
```

技能与可选助手角色安装到项目的 `.claude/`。`--scope project` 可显式指定项目级；省略 `--root` 则使用当前工作目录。

#### oh-my-pi


```sh
yhostack init --platform omp --root "C:/projects/my-app"
yhostack init --platform omp --root "C:/projects/my-app" --apply
```

技能、命令、可选代理和辅助工具安装到项目的 `.omp/`。可在目标项目中用 `omp skill list` 检查技能发现结果。

#### Codex 与 Magpie

Codex 可直接发现项目的 `.agents/skills/`，用户级默认技能目录为 `~/.agents/skills/`。先预览，再应用：

```sh
yhostack init --platform codex --root "C:/projects/my-app"
yhostack init --platform codex --root "C:/projects/my-app" --apply
yhostack init --scope user --platform codex
yhostack init --scope user --platform codex --apply
```

Codex 使用 `$yhostack` 和 `$yhostack-<name>` 的技能调用语法，并通过自身的子代理能力并行工作；安装器不写 Codex 设置、项目 `AGENTS.md` 或自定义角色文件。更新、版本查询使用同样的 `--platform codex`。

Magpie 不是独立 Agent 平台，而是可把技能交给 Codex 的管理器。最稳妥的用户级路径是先安装到 Codex 的共享技能目录，再交给 Magpie 接管：

```sh
yhostack init --scope user --platform codex --apply
magpie library skill hand-over yhostack yhostack-discover yhostack-prototype yhostack-verify yhostack-init yhostack-task yhostack-knowledge yhostack-architecture yhostack-skill-discovery yhostack-check-health
```

也可以在 Magpie **Library → Skills** 中添加本仓库的 `skills/yhostack/` 和九个 `skills/yhostack-*` 文件夹，并勾选 Codex；Library 会按 Codex 的技能目录同步。项目级使用时，先把技能导入 Magpie，再运行 `magpie library project add <project>` 与 `magpie library project skill add <project> yhostack yhostack-discover ... agents=codex`。不要同时让 Magpie 与 `yhostack init` 管理同一批目录，避免来源冲突。参见 [Magpie Library 文档](https://usemagpie.ai/docs/library) 与 [Codex Skills 文档](https://developers.openai.com/codex/build-skills)。

#### Pi

Pi 使用原生包安装，不需要先安装上面的本地命令。在目标项目目录运行，路径指向本仓库的本地副本：

```sh
pi install "C:/path/to/yhostack" --local --approve
```

也可以安装已推送到 GitHub 的版本：

```sh
pi install git:github.com/yhoops/yhostack@main --local --approve
```

`--local` 将包登记在当前项目的 `.pi/settings.json`；项目获准加载后提供命令和技能。已有 Pi 1.8.0 验证记录。

### 3. 开始第一个任务

安装后，在目标项目开启新会话并调用技能：Codex 使用 `$yhostack`，支持斜杠命令的环境使用 `/yhostack`。无需先记住专项技能名称。

**安装边界：** Claude Code / OMP / Codex 的项目级与用户级安装都不修改设置、根目录指导文件或任务数据；默认包含总入口、九个专项技能与辅助工具；Claude Code / OMP 还包含三个可选助手角色，`--no-agents` 可跳过这些角色。相同文件保留，不同内容的同名文件、无效安装清单或链接路径会使安装停止；选择多个 Agent 时先检查所有目标，任何目标冲突都不写入。升级请用更新命令。磁盘或权限错误仍可能留下部分文件，安装时不要并发修改目标目录。

## 工作方式

从第一个未完成的目标继续。小改动由一个负责人直接完成；设计未定时比较原型，风险较高时验证真实操作。跨会话先核对工作区，再沿用原任务记录。

## 按需能力

**yhostack 技能是唯一总入口；按需工作流由它选择，不是每次都要执行的清单。**

| 需要解决的问题 | 对应工作流 |
| --- | --- |
| 想法还不明确 | [discover](skills/yhostack-discover/SKILL.md) · 聚焦目标与可验收范围 |
| 界面或交互方向未定 | [prototype](skills/yhostack-prototype/SKILL.md) · 比较真实原型 |
| Bug、性能或重要行为待验证 | [verify](skills/yhostack-verify/SKILL.md) · 用运行证据判断 |
| 接入项目、查找适用指导 | [init](skills/yhostack-init/SKILL.md) · 预览优先、按路径选择 |
| 工作跨多个步骤、目标较多或可能跨会话 | [task](skills/yhostack-task/SKILL.md) · 一份当前状态记录和追加式决策日志 |
| 经验需要沉淀 | [knowledge](skills/yhostack-knowledge/SKILL.md) · 选择唯一权威归属 |
| 代码越来越难改 | [architecture](skills/yhostack-architecture/SKILL.md) · 提出有证据的改进 |
| 功能规划需要外部专项能力 | [skill-discovery](skills/yhostack-skill-discovery/SKILL.md) · 查重、研究后推荐，仅经确认安装到项目 |

yhostack-check-health 不属于 `/yhostack` 的任务路由；只有你直接调用该技能时，才用于检查和精简 yhostack 自身的指导文档（例如重复的 SKILL.md 内容），不用于检查目标项目健康状况。

新项目选技术栈时，Agent 必须先用大白话给出近期主流方案与来源，并询问你最重视的首屏、点击响应、吞吐量还是成本，再由你选择；不能凭模型记忆声称技术栈“最主流”。

专业领域任务先检查项目与当前环境已有的专项技能，只加载适用项，并告知你本次调用的名称和用途；没有匹配就自行调查处理，不临时安装或堆砌无关技能。总入口负责路由，细节按需读取，不把所有技能全文一次载入。

[总入口规则](skills/yhostack/SKILL.md) · [助手角色与边界](agents/README.md)

## 更新与维护

<details>
<summary><strong>更新 Claude Code / OMP / Codex 项目级或用户级文件</strong></summary>

先查看本地 CLI 和项目安装版本，再检查 GitHub 最新稳定版：

```sh
yhostack version --root "C:/projects/my-app"
yhostack check --root "C:/projects/my-app"
```

省略 `--root` 则使用当前目录；Claude Code、OMP 与 Codex 安装都能自动识别，如项目同时存在多个安装则用 `--platform claude`、`--platform omp` 或 `--platform codex` 指定。`version` 不联网；`check` 查询 GitHub 最新正式 Release（`vMAJOR.MINOR.PATCH`），没有发布或网络失败时不会假报最新。Pi 包不写入这些安装清单，版本查询由 Pi 自身包管理；使用 `pi update` 更新。

`update` 默认直接将目标项目中的技能、命令和辅助文件更新到最新稳定 Release；不会更新全局安装的 CLI。本地 CLI 需要通过原安装渠道升级。稳定版本使用 `vMAJOR.MINOR.PATCH` tag，并发布对应的 GitHub Release。先用 `--dry-run` 预览；确认后再执行更新：

```sh
yhostack update --root "C:/projects/my-app" --dry-run
yhostack update --root "C:/projects/my-app"
```

OMP 项目命令加 `--platform omp`。用户级安装使用相同范围和一个明确的 Agent；例如：

```sh
yhostack version --scope user --platform omp
yhostack check --scope user --platform omp
yhostack update --scope user --platform omp --dry-run
yhostack update --scope user --platform omp
```

自定义 Agent 根目录时继续传相同的 `--root`。各 Agent 分别查询和更新，不把用户级安装写回项目目录。没有稳定 Release 时，默认更新会停止；可用 `--ref <branch-or-tag>` 明确选择开发分支或指定标签。Pi 包仍由 Pi 自己管理，使用 `pi update`。

本地修改默认保留；只有明确要替换时才加 `--overwrite`，替换前备份到：

- Claude Code：`.claude/skills/yhostack/.update-backups/`
- OMP：`.omp/.update-backups/`
- Codex：`.agents/skills/yhostack/.update-backups/`

用户级备份使用相同相对布局，直接位于选中的 Agent 根目录下（Claude Code 与 Codex 的 `skills/yhostack/.update-backups/`、OMP 的 `.update-backups/`）。

旧安装没有哈希记录时，差异保守地视为本地修改。更新不改项目设置、根指导或任务数据。

</details>

<details>
<summary><strong>使用任务记录与上下文工具</strong></summary>

辅助工具只依赖 Python 标准库。下面命令从本仓库的上一级目录执行，将 `<项目路径>` 换成实际目录：

```sh
python ./yhostack/tools/yhostack.py --root <项目路径> init
python ./yhostack/tools/yhostack.py --root <项目路径> init --apply
python ./yhostack/tools/yhostack.py --root <项目路径> context src/billing/handler.py
python ./yhostack/tools/yhostack.py --root <项目路径> task new --slug export-report --title "导出报表"
python ./yhostack/tools/yhostack.py --root <项目路径> task log --slug export-report --phase plan --decision "保留现有任务状态并增加决策记录" --why "支持跨会话恢复并避免重复讨论" --evidence docs/product-brief.md --result open
python ./yhostack/tools/yhostack.py --root <项目路径> task list
# 验证后，在 ## Acceptance criteria 下每行填写一项 - [x] 已验证的结果。
python ./yhostack/tools/yhostack.py --root <项目路径> task archive --slug export-report
```


项目并发上限保存在 `.yhostack/config.json`，默认 20，允许 1–64：

```sh
python ./yhostack/tools/yhostack.py --root <项目路径> config show
python ./yhostack/tools/yhostack.py --root <项目路径> config set --max-concurrency 6
```

协调器会按该上限启动独立研究、比较和只读验证；共享写入仍串行。

`init` 只预览，加 `--apply` 才创建最小配置和任务目录，不生成根指导文件。`context` 显式查找目标路径适用的项目指导和规则，不是自动上下文钩子。已有任务系统时沿用它，不另建平行记录。

多步骤、目标较多或可能跨会话的工作默认建立一个任务文件；新任务同时创建追加式 `<slug>.decisions.tsv`。在关键决策、可验收切片完成、方案改变、阻塞、暂停和最终验证时记录决定、原因、证据指针与结果，不记流水账。任务文件保存当前状态；日志只保留后续无法从最终代码还原的过程。建议由协调器在每次工作的关键节点调用 `task log`，而不是等工作结束后补日志。

安装后的工具位置：Claude Code 为 `.claude/skills/yhostack/tools/yhostack.py`，OMP 为 `.omp/yhostack/tools/yhostack.py`，Codex 为 `.agents/skills/yhostack/tools/yhostack.py`。

</details>

<details>
<summary><strong>运行项目检查</strong></summary>

从本仓库目录运行安装、更新与打包测试：

```sh
npm test
npm run test:workflow  # 安装与工作流检查，需要 Python 3
```

从本仓库上一级目录运行 Python 辅助工具测试：

```sh
python -I -B -m unittest discover -s yhostack/tools -p test_yhostack.py
```

</details>

## 来源与边界

yhostack 是一套持续通过真实项目改进的个人工程工作流，不是独立运行的开发平台，也不承诺只靠提示词就能达到生产质量。实际效果取决于模型、工具、项目与验收证据。

<details>
<summary><strong>借鉴什么，保留什么</strong></summary>

- **pstack：** 任务路由、根因修复、大胆假设配合实测、恢复前核验。不复制 Cursor 专属模型路由、Slack 自动化或大型模式体系。
- **Matt Pocock 的 skills：** 需求追问、视觉原型、行为级验证、完整功能切片和架构改进。不强制安装团队工单系统或复制 PR 仪式。
- **Trellis：** 上下文连续性、按修改路径选择指导、知识归属与任务归档。不引入整套运行时和自动钩子。
- **[beautify-github-readme](https://github.com/oil-oil/beautify-github-readme)：** 内容层级、项目自身视觉语言与渲染检查。不打包原技能、素材脚本或推广流程。

文档是通往权威知识的地图，不是代码库的复印件。可由架构、类型、测试、Lint 或 CI 强制的约束优先交给工具；其余知识放回所属领域，总入口不承载项目百科。更完整的维护原则见 [knowledge](skills/yhostack-knowledge/SKILL.md)。

助手按运行环境使用原生机制：OMP 通过 `task`，Pi 使用独立会话。Pi 包不提供内置自动多代理调度器；助手角色的存在不等于每个任务都会启动代理。

</details>

**许可说明：** 本包的 `package.json` 标记为 `UNLICENSED`，不应因参考仓库开源而推定本包也是 MIT。已审阅的 pstack、Matt Pocock skills、Trellis 来源许可证分别为 MIT、MIT、AGPL-3.0；beautify-github-readme 为 MIT。所选流程以自己的文字表达，未直接复制来源技能文件；将来直接移植文本或代码时须保留适用声明，并评估相应许可义务。
