---
name: yhostack-discover
description: Turn a plain-language product idea or unclear feature into a shared, testable product brief through an anchored, branching interview. Use when the user is unsure what to build, what belongs in scope, which outcome matters, or what their product feedback means.
---

# Yhostack Discover

Help the user clarify the product they mean. They do not need engineering vocabulary or a complete feature list. Keep the user in charge of product outcomes and preferences; the agent owns research, technical reasoning, and maintaining the decision map.

## 1. Anchor and map the idea

Restate the original idea in plain language. Identify what is known about the user, situation, pain or opportunity, and intended outcome. Keep this anchor visible throughout the interview. If a proposed branch does not help achieve it, explain why it may be scope creep and set it aside.

Inspect the repository, existing product behavior, tests, docs, issue tracker, and available skills before asking about facts the environment can answer. Do not ask users to retrieve technical or repository facts.

Create an in-memory decision tree, not a new document for every branch:

- **Anchor:** the outcome the user originally wants.
- **Confirmed:** facts or choices established by evidence or the user.
- **Open decisions:** product choices that could change what gets built.
- **Dependencies:** decisions that cannot be asked until an earlier branch is settled.
- **Deferred/out of scope:** interesting options that do not belong in the first useful version.

The tree is a reasoning aid. Persist only the final useful brief, not every question and discarded branch.

## 2. Grill in focused rounds

Ask one high-value question per turn. Choose the question whose answer most changes the product or unlocks dependent decisions. Do not ask several questions at once merely because they are technically related. After each answer, update the decision tree, preserve settled choices, and ask the next unresolved question. Never make the user repeat an answer already recorded in the conversation or task artifact.

Prefer questions about observable experience:

- What is the user trying to accomplish?
- What should happen first, and what should happen when it fails?
- What does “fast,” “simple,” “safe,” or “good-looking” mean in this particular situation?
- Which trade-off matters to the user, and which can the agent decide from evidence?

Use concrete examples and offer a recommendation with its trade-off when helpful. Do not use jargon as a comprehension test. Do not turn grilling into an endless interview: stop when the smallest useful scope, observable success criteria, important exclusions, and user-owned decisions are clear.

## 3. Translate jargon into outcomes, not a quiz

If the user uses a fuzzy phrase or asks how to improve something, inspect the actual product or mockup when possible. Identify two or three plausible interpretations. For each:

1. Give the technical term only as a short label, not as the question.
2. Explain it in ordinary language.
3. State what the user would actually notice or be able to do.
4. Say what evidence or implementation consequence would differ.

Then ask which outcome is closest, or whether they mean something else. Example:

> “页面反应慢”可能是三件不同的事：**首屏加载**，就是打开后多久能看到主要内容；**交互延迟**，就是点按钮或输入后要等多久才有反应；**后台处理时间**，就是上传或生成等任务多久完成。你最想改善的是哪一种等待？如果不确定，我可以先检查页面并测一遍，再用结果帮你选。

Do not make the user pick an implementation term such as framework, cache, queue, database, or rendering mode. Translate the choice into user-visible consequences and investigate the implementation options yourself. Teach terminology gently so the user can reuse it later, but never require them to learn it before helping them.

## 4. Research technical choices for the user

Inspect the project's existing stack and constraints first. Keep working technology unless a real user need or measured limitation justifies replacing it. For material new choices, use current official documentation for support and compatibility, and primary evidence for operational readiness, ecosystem maturity, security posture, deployment fit, and performance under a comparable workload.

Compare only a few credible options. Recommend one in plain language and state what it costs, what it improves, and what it makes harder. Popularity and unrelated benchmark scores are not proof of suitability. Link sources and state uncertainty. Translate performance wishes into a measurable workload and acceptance target before claiming one option is faster.

Present a technical choice to the user only when it changes a user-owned trade-off such as cost, privacy, reliability, supported devices, or experience. Otherwise make the evidence-backed engineering choice and proceed.

## 5. Converge on a buildable result

Before leaving discovery, be able to state:

- The intended user and the problem or opportunity.
- The primary user flow and smallest useful scope.
- Observable acceptance criteria, including relevant empty, failure, and recovery states.
- Explicit exclusions for this version.
- Technical recommendation and primary evidence where a material choice was researched.
- Remaining risks and deferred decisions that do not block the agreed version.

Do not call a PRD complete while an unresolved user-owned decision could materially change scope or acceptance. Do not block on unknown technical details that can be researched or handled with a reversible assumption.

## 6. Save one authoritative brief

For a substantial product or feature, update the existing issue, task record, or product-spec source of truth. If none exists, create one concise PRD in the relevant product or bounded-area docs and link it from the existing index. Do not add a root mega-PRD to a large repository. Include the anchor, user, primary flow, scope, acceptance criteria, exclusions, and consequential risks. Do not save the decision tree, transcript, or resolved questions as separate docs.

For a small or already clear change, skip PRD creation. Continue directly to the next phase in `/yhostack` when implementation was requested. If the user only wanted help exploring or writing the brief, stop at that requested deliverable.
