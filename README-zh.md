# yhostack

一套面向个人开发者的工程技能包，帮助你把灵光一闪的想法，逐步变成真正有用、可以投入生产的软件。你不需要先会描述技术方案或说程序员黑话。你负责告诉 AI 想解决什么问题、希望用户得到什么体验；AI 负责调查代码库、研究技术、实现和验证。

它不是把三套技能包原样堆在一起，而是从 pstack、Matt Pocock 的 skills 和 Trellis 中挑选适合你的做法，再按你的偏好改造。

## 从哪里开始

**`/yhostack` 是唯一总入口。** 无论你是在刚有想法、正在澄清需求、已经开始写代码、测试失败，还是隔了一段时间回来继续，都可以调用它。它会先检查当前项目、任务记录、代码改动和实际验证结果，判断下一步应该做什么，而不是每次都从头开始。

Claude 也可以根据任务相关性自动调用这个技能；如果想明确启动或重新对齐工作，直接输入 `/yhostack`。小而明确的改动不必走完整流程，直接提出需求即可。

## 技能清单

| 技能 | 适用场景 | 作用 |
|---|---|---|
| [`yhostack`](./SKILL.md) | 任何阶段的产品或工程任务 | 总入口。识别当前阶段，选择下一步，不重复已经完成的工作。 |
| [`yhostack-discover`](./skills/yhostack-discover/SKILL.md) | 有想法，但不确定具体要做什么 | 从原始想法出发建立决策树，一次问一个关键问题，逐步收敛为可实现、可验收的 MVP。 |
| [`yhostack-prototype`](./skills/yhostack-prototype/SKILL.md) | 页面或交互方向还没定 | 先寻找并使用项目里已有的前端设计技能；没有明确方向时，再准备可比较的设计选项和 HTML 演示，由你判断什么好看、好用。 |
| [`yhostack-verify`](./skills/yhostack-verify/SKILL.md) | 修 Bug、优化性能、验证重要行为 | 先复现问题、必要时记录基线，再修改并用实际运行结果验证。 |
| [`yhostack-init`](./skills/yhostack-init/SKILL.md) | 把 yhostack 接入项目、寻找适用的局部规范 | 先预览、后应用；根据目标代码路径找到相关的项目指导文件。 |
| [`yhostack-task`](./skills/yhostack-task/SKILL.md) | 工作量较大或需要跨会话继续的任务 | 持续更新一份任务记录，完成后归档，不为每个步骤新建一份文档。 |
| [`yhostack-knowledge`](./skills/yhostack-knowledge/SKILL.md) | 判断某个经验是否应该留下 | 优先把约束放进架构、类型、测试和工具；只有代码无法表达的知识才写到有明确所有者的文档里。 |
| [`yhostack-architecture`](./skills/yhostack-architecture/SKILL.md) | 项目越来越难理解或改动 | 从代码和实际变更中找证据，提出少量可验证的架构改进建议。 |

专项技能按需加载。不是每个任务都需要完整流程，也不是每种工作都需要派代理。

## Grill：把模糊想法问清楚，但不考用户黑话

`yhostack-discover` 的核心是围绕你的想法进行有方向的追问，而不是让你先写完整需求或选择技术栈。

- AI 会记住你的原始目标，并检查每个新问题是否仍然服务于它，避免访谈跑题。
- AI 一次只问一个会改变产品结果的关键问题；根据你的回答，再继续问依赖它的下一层问题。
- AI 会自己查代码、读项目文档、调查技术事实，不把这些功课推给你。
- 如果你说“页面太慢”“太乱”或“看起来像 AI 做的”，AI 会检查真实页面，并解释几种可能的含义和你能看到的实际差异，再请你指出哪一种更接近你的意思。
- 技术词只作为方便记忆的标签，不会变成考试。例如“首屏加载”会解释为“打开页面后多久能看到主要内容”；“交互延迟”会解释为“点按钮或输入后多久有反应”。你可以学会这些词，但不必先学会它们才能让 AI 帮你。
- 访谈在目标、最小可用范围、可观察的验收标准、明确不做的事和重要决定都清楚后结束。不会为了显得专业而无限追问。

技术栈由 AI 根据项目现状、官方文档、生产维护情况、部署要求和贴近实际负载的证据来研究。只有当方案会改变你的成本、隐私、可靠性、设备支持或使用体验时，才把取舍交给你决定。

## 前端设计与原型

AI 不应该只凭自己的审美判断页面好不好看。做设计前，`yhostack` 会先查项目里是否已有前端或设计技能，并优先使用它们。如果是全新页面或大幅改版，而且风格尚未确定，才制作几种明显不同的设计方向和一个可切换比较的 HTML 演示，等你选择后再写正式页面。

设计默认优先围绕用户的主要任务，并考虑渐进式披露。乐观 UI 只用于可以撤回或纠正的操作，而且要清楚显示处理中、成功、失败和恢复状态。

## 安装到 Claude Code 项目

在仓库根目录执行以下 PowerShell 命令。它会复制主入口、工具脚本和七个专项技能：

```powershell
New-Item -ItemType Directory -Force .claude/skills/yhostack/tools | Out-Null
Copy-Item .\yhostack\SKILL.md .claude/skills/yhostack/SKILL.md
Copy-Item .\yhostack\tools\yhostack.py .claude/skills/yhostack/tools/yhostack.py
Get-ChildItem .\yhostack\skills -Directory | ForEach-Object {
  Copy-Item $_.FullName .claude/skills -Recurse
}
```

两个代理角色提示词是可选的。需要它们时再复制：

```powershell
New-Item -ItemType Directory -Force .claude/agents | Out-Null
Copy-Item .\yhostack\agents\yhostack-researcher.md .claude/agents/
Copy-Item .\yhostack\agents\yhostack-reviewer.md .claude/agents/
```

## 项目初始化与工具

工具只依赖 Python 标准库。初始化默认只预览，不写文件；加上 `--apply` 才会创建最小配置和任务目录。不会自动生成或覆盖根目录的 `AGENTS.md`、`CLAUDE.md` 或项目规范：

```powershell
python .\yhostack\tools\yhostack.py --root <项目路径> init
python .\yhostack\tools\yhostack.py --root <项目路径> init --apply
python .\yhostack\tools\yhostack.py --root <项目路径> context src/billing/handler.py
python .\yhostack\tools\yhostack.py --root <项目路径> task new --slug export-report --title "导出报表"
python .\yhostack\tools\yhostack.py --root <项目路径> task list
python .\yhostack\tools\yhostack.py --root <项目路径> task archive --slug export-report
```

`context` 会列出目标路径适用的根级和目录级 `AGENTS.md` / `CLAUDE.md`、Claude Code 的常驻和路径规则，以及配置里匹配的项目指南，供 Agent 自己读取。它是显式调用的发现工具，不是自动钩子。项目已经有合适的 issue 或任务跟踪系统时，继续使用现有系统，不要再维护一份重复任务记录。

运行工具行为测试：

```powershell
python -I -m unittest discover -s yhostack/tools -p test_yhostack.py
```

## 代理角色与执行方式

`agents/` 提供两个可选角色提示词：只读的技术研究员和独立验证者。主 Agent 始终负责产品决定、整合结果和最终验证。Grill 必须由主 Agent 直接和你对话，代理不能代替你回答偏好问题。

- 如果当前运行环境是 **Pi**，独立研究或审查任务使用单独的 Pi session。
- 如果不是 Pi，使用当前环境支持的 subagent 机制。
- 只有当任务确实独立、范围清楚且值得并行时才派代理。短查询、主观决定和小改动留在主会话。

## 大型项目的知识与文档策略

没有任何一种文档应该装下所有知识。大型项目里，巨型 `AGENTS.md`、复制出来的规范树、以及每个阶段都新建的文档，都可能在没有明确所有者和生命周期时变成过期信息。yhostack 把文档当成指向权威知识的地图，而不是代码库的复印件。

1. **代码和运行系统负责表达行为。** API、schema、类型、迁移、测试、Lint 和 CI 应承载它们能够表达和强制的内容。把经验“写进代码”不是塞进注释，而是让正确用法自然、重复错误能被检查发现。产品意图和重要决策仍需简洁、归属明确的文档。
2. **根目录指导文件只做入口。** 只放跨项目约束，并指向对应的包、目录和检查方式，不把每个模块的规范塞进一个常驻上下文文件。
3. **局部知识放在拥有它的地方。** 包或领域可以维护简短指南；规模足够大时再增加索引。不要复述代码、测试、schema 或另一份规范。
4. **重要任务只保留一份持续更新的记录。** 优先使用现有 issue tracker 或产品文档。把需求、验收标准、决定、进度、验证证据和下一步更新在同一条记录里，完成后关闭或归档。小改动无需新文档，临时研究和设计选项也不是永久项目知识。
5. **ADR 要克制。** 只有决策重要、难以逆转或未来读者会困惑，而且确实比较过方案时才写。使用同一个决策记录位置；被替代的决定标记为已取代并链接到新决定。
6. **设计演示有明确用途。** 新界面方向未定时，`design.md` 和 HTML 演示用于让你比较并选择。选定后把持久决定放回项目真正的设计系统，清理落选方案，除非有实际审查需求要保留。
7. **定期检查文档漂移。** 新增前先找现有归属和冲突版本；规则变多时，删除重复项、把可执行规则变成检查，并通过真实任务判断剩下的文字是否有用。

这是 Trellis 与 pstack 思路之间的取舍：保留 Trellis 的上下文连续性和分区加载，也接受 pstack 的原则，即能由代码和工具承担的约束就不要不断追加自然语言规则。任务推进有沉淀，但不是每一步都增加一份文档。

## 三个来源的借鉴与取舍

### pstack

借鉴任务路由、根因修复、大胆假设配合严谨验收、性能基线、反复改进，以及优先用工程工具消除重复错误。仓库还有插件、代理、文档、CI 和 Benny Slack 自动化。yhostack 暂不复制 Cursor 专属模型路由、大型模式体系、多模型审查小组或 Slack 自动化，因为它们不适合做低摩擦的个人入口。

### Matt Pocock 的 skills

借鉴了 grilling、领域语言、TDD、疑难问题诊断、技术调研、视觉原型、模块设计和架构改进等能力。仓库还有插件市场、安装与检查脚本、CI、ADR、changeset 和 issue tracker 流程。依赖团队 issue tracker、高并发票据图、部署向导和团队 PR 仪式的工作流没有丢弃价值，只是没有在个人包里强行启用。等真实需要出现时可以再移植。

### Trellis

借鉴了任务从需求到实现、验证和收尾的连续性；按实际修改范围加载相关规范；以及把长期经验写回所属领域的做法。仓库还包含跨平台 CLI、项目生成、上下文注入、任务归档、会话记忆、hooks 和多代理频道。yhostack 目前只提供预览优先的轻量初始化、显式路径上下文查找和一份可归档的任务记录，没有要求所有项目安装整套运行时。

## 许可与来源

参考仓库的本地副本位于 `../pstack/`、`../skills/` 和 `../Trellis/`。对应仓库许可证为 MIT、MIT 和 AGPL-3.0。yhostack 用自己的文字表达所选流程，没有直接复制技能文件。未来如果直接移植源码或文本，应保留相应声明；重新分发 Trellis 的衍生内容前，应先评估 AGPL 条款。

## 当前状态

这是一个正在通过真实项目迭代的个人工程包，不宣称未经验证就适用于所有团队或项目。保留真正改善工作的能力，不要为了和来源仓库的目录一一对应而持续增加技能。
