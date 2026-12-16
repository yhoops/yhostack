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

准备 Node.js 22+、npm、Git 和 Python 3。全局安装 CLI 后，在每个项目根目录运行 `yhostack init`，一次配置技能、任务、个人工作区和原生 Hook。

```sh
npm install -g git+https://github.com/yhoops/yhostack.git
cd my-project
yhostack init
```

默认简体中文。按 Enter 继续或选择 English，用 `--lang zh` 或 `--lang en` 指定本次语言。开发者名称优先显示项目已有身份或 Git 用户名，支持中文并可直接编辑。向导预选已检测的平台，用 ↑↓ 移动、空格切换、A 全选、I 反选、Enter 确认，Esc 或 Ctrl+C 取消。

向导每次展开当前步骤，已确认的选项收成一行。青色标记当前焦点，绿色表示已完成，黄色提示宿主信任操作。安装完成页汇总实际配置的平台、个人工作区和启动命令。

```text
  ◢ yhostack  v0.2.3
  │
  ✓  语言      简体中文
  ✓  开发者    yhoops
  ◆  选择平台  已选 2/4
  │  › [✓] Claude Code                    已检测
  │    [✓] Codex                          已检测
  │    [ ] Oh My Pi                       未检测
  │    [ ] Pi                             未检测
  │  ↑↓ 移动   Space 选择   A 全选   I 反选
  └  Enter 确认   Esc 取消
```

窗口缩放后自动调整布局，长路径按终端列宽换行。设置 `NO_COLOR=1` 关闭颜色，设置 `YHOSTACK_ASCII=1` 使用 ASCII 结构符号。管道输出和 `TERM=dumb` 使用线性文本，请同时提供开发者名称及平台参数。

选择下列任一命令。单独指定 `-u` 进入平台选择，指定开发者和平台后直接安装，用 `--dry-run` 预览。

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

脚本使用 `-u NAME` 和至少一个平台开关。`--root DIR` 指向已有项目目录，`--no-agents` 跳过助手角色。旧式 `--platform claude,omp` 默认预览，加 `--apply` 执行，缺少姓名时依次使用项目身份、Git 用户名或 `developer`。兼容 `--scope project` 和 `--enable-hooks`。旧用户级安装由原使用者手动管理，新版拒绝 `--scope user`。

### 启动与会话恢复

信任项目后，从项目根目录开启新会话。Codex 还需要在 `/hooks` 或设置中审核并信任 Hook。安装完成表示已登记，实际加载由宿主的信任设置决定。

| 平台 | 调用 | 项目路径 | 触发方式 |
| --- | --- | --- | --- |
| Claude Code | `/yhostack` | `.claude/settings.json`, `.claude/skills/` | `SessionStart` |
| Codex | `$yhostack` | `.codex/hooks.json`, `.agents/skills/` | `SessionStart` |
| Oh My Pi | `/yhostack` | `.omp/extensions/`, `.omp/skills/` | `before_agent_start` |
| Pi | `/yhostack` | `.pi/extensions/`, `.agents/skills/` | `before_agent_start` |

`.yhostack/.developer` 保存当前工作副本身份，由项目内的 Git 忽略规则排除。用 `yhostack init -u other-name --codex` 切换身份，按实际情况替换平台开关。`.yhostack/workspace/<name>/` 下的 `current-task` 和 `journal.md` 分别保存个人任务引用和工作日志。团队共享任务、决策记录、验收证据和归档。

`task new` 自动选中新任务，`task switch --slug <slug>` 切换到已有任务。Hook 优先读取个人当前任务、进度和下一步，引用失效时列出活动任务。Claude Code 和 Codex 在启动、恢复及压缩后刷新，OMP 和 Pi 在下一次用户提交时刷新。

四个平台的原生 Hook 都会自动注入统一工程原则。默认敏捷交付最小可运行切片、根据实际需求保持简单、避免过度防御，并按风险验证。只有在出现真实信号时才增加抽象、优化、兼容层或架构改造，同时保留数据完整性、用户决定和真实安全边界。

项目是否使用 Git 是可选的。Hook 和任务恢复不会初始化 Git、创建分支或切换分支。Git 项目按需要检查现有分支与差异；非 Git 项目根据任务记录和项目文件继续工作。

## 工作方式

从第一个未完成的目标继续。先完成最小可用的垂直切片，再根据验证和反馈迭代。方案只满足当前已知需求，未知输入在边界校验，错误在确实需要恢复或反馈的层级处理。接受代价可控的技术债，出现实际维护、性能或可靠性问题后再改进。按风险选择验证方式，保护数据完整性、用户决定和真实安全边界。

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

十个上游技能与 `yhostack` 并列放在 `skills/` 下。可以让 `$yhostack` 按[路由表](skills/yhostack/references/routes.md)选择，也可以在 Codex 直接使用 `$grilling`、`$to-tickets` 或 `$tdd`。保留上游的显式调用设置。

- Matt Pocock 提供 `grilling`、`to-spec`、`to-tickets`、`improve-codebase-architecture`。
- pstack 提供 `reframe`、`sharpen`、`create-verification-skill`、`tdd`、`correct`、`no-prose`。`create-verification` 是总入口识别的简称，直接调用时请用 `$create-verification-skill`。

yhostack-check-health 不属于 `/yhostack` 的任务路由；只有你直接调用该技能时，才用于检查和精简 yhostack 自身的指导文档（例如重复的 SKILL.md 内容），不用于检查目标项目健康状况。

只有新项目技术栈仍未确定、且选择会实质影响结果时，Agent 才比较近期主流方案与来源，并询问会改变决定的偏好；已有明确选型就直接推进，不重复开题。

专业领域任务先检查项目与当前环境已有的专项技能，只加载适用项，并告知你本次调用的名称和用途；没有匹配就自行调查处理，不临时安装或堆砌无关技能。总入口负责路由，细节按需读取，不把所有技能全文一次载入。

[总入口规则](skills/yhostack/SKILL.md) · [助手角色与边界](agents/README.md)

## 更新与维护

`version` 离线查看版本，`check` 对比 GitHub 最新稳定版。默认管理项目全部已安装平台，用 `--platform pi` 等参数指定单个平台。Codex 与 Pi 共用的技能会同步更新。

```sh
yhostack version
yhostack check
yhostack update --dry-run
yhostack update
yhostack update --platform pi --ref main --dry-run
```

没有稳定版时用 `--ref` 指定分支或标签。更新默认保留本地修改，`--overwrite` 允许覆盖。替换前备份到项目内的 `.update-backups/`，实际位置见命令输出。旧项目先升级 CLI 和项目资产，再执行 `init -u NAME` 选择平台以补齐工作区和注册 Hook。

## 卸载

从项目根目录先预览，再卸载项目级工作流：

```sh
yhostack uninstall --dry-run
yhostack uninstall
```

如果只移除一个平台，用 `--platform pi` 指定。卸载根据清单校验文件，只删除未修改的 yhostack 资产与 Hook。保留本地修改；Codex 与 Pi 联装时，单独卸载一个平台会保留另一个平台仍使用的共享技能。项目任务、`.yhostack/.developer` 和个人工作区均保留。

移除全局 CLI 需要先在各个项目中运行项目卸载命令，再执行：

```sh
npm uninstall -g @yhoops/yhostack
```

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
# 手动验收：- [x] 导出 10 条记录 (observed: 重新打开 CSV 后确认 10 条)
# 命令验收：- [x] 导出检查通过 (check: export)
python ./yhostack/tools/yhostack.py --root <项目路径> checks --task export-report --job '{"name":"export","command":["npm","test"]}'
python ./yhostack/tools/yhostack.py --root <项目路径> task archive --slug export-report
```


项目并发上限保存在 `.yhostack/config.json`，默认 20，允许 1–64：

```sh
python ./yhostack/tools/yhostack.py --root <项目路径> config show
python ./yhostack/tools/yhostack.py --root <项目路径> config set --max-concurrency 6
```

Agent 可将独立的本地检查整理成一次 `python ./yhostack/tools/yhostack.py --root <项目路径> checks --job '{"name":"unit","command":["npm","test"]}'` 调用。可重复传入 `--job`，加 `--task <slug>` 会把每项结果写入该任务日志，供 `check:` 验收标准使用。辅助器用配置上限运行子进程、报告每项结果；命令以参数数组执行，不经 shell，工作目录必须留在项目内，单个进程超时为 30 分钟。该上限只用于本地检查；子代理并发由宿主控制，共享写入由协调器串行安排。

Python 辅助工具单独运行 `init` 时只预览，加 `--apply` 才创建最小配置和任务目录，不生成根指导文件。`context` 显式查找目标路径适用的项目指导和规则，不是自动上下文钩子。已有任务系统时沿用它，不另建平行记录。归档前每项已勾选验收标准必须记录一种实际核验方式：`observed:` 用于人工/界面验收，填写你实际观察到的结果；`check:` 绑定同一任务最近一次通过的 `checks --task` 命令。`check` 只判断进程退出码，断言必须写在测试/命令本身；人工观察由人判断。工具不把文件存在或 URL 格式伪装成内容证明。

多步骤、目标较多或可能跨会话的工作默认建立一个任务文件；新任务同时创建追加式 `<slug>.decisions.tsv`。在关键决策、可验收切片完成、方案改变、阻塞、暂停和最终验证时记录决定、原因、证据指针与结果，不记流水账。任务文件保存当前状态；日志只保留后续无法从最终代码还原的过程。建议由协调器在每次工作的关键节点调用 `task log`，而不是等工作结束后补日志。

安装后的工具位置：Claude Code 为 `.claude/skills/yhostack/tools/yhostack.py`，OMP 为 `.omp/yhostack/tools/yhostack.py`，Codex 和 Pi 为 `.agents/skills/yhostack/tools/yhostack.py`。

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
- **Trellis：** 上下文连续性、按修改路径选择指导、知识归属与任务归档。原生会话注入参考 [mini-trellis](https://github.com/Tiger-zzZ/mini-trellis)。
- **[beautify-github-readme](https://github.com/oil-oil/beautify-github-readme)：** 内容层级、项目自身视觉语言与渲染检查。不打包原技能、素材脚本或推广流程。

文档是通往权威知识的地图，不是代码库的复印件。可由架构、类型、测试、Lint 或 CI 强制的约束优先交给工具；其余知识放回所属领域，总入口不承载项目百科。更完整的维护原则见 [knowledge](skills/yhostack-knowledge/SKILL.md)。

助手按运行环境使用原生机制：OMP 通过 `task`，Pi 使用独立会话。Pi 包不提供内置自动多代理调度器；助手角色的存在不等于每个任务都会启动代理。

</details>

**许可说明：** 本包自身没有开源许可授权。所引入的 Matt Pocock 与 pstack 技能原文分别依各自上游 MIT 许可分发，副本目录中随附原始许可证文本，`sources.json` 记录来源、修订版和逐文件 SHA-256。其许可不延伸到 yhostack 其余部分。Trellis 来源为 AGPL-3.0；beautify-github-readme 为 MIT，本次未包含这两个来源的代码或原文。
