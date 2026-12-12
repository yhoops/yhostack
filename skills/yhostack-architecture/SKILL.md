---
name: yhostack-architecture
description: Find and prioritize codebase design improvements using source evidence, change history, and developer friction. Use when a project is becoming hard to extend, repeated changes touch many areas, or the user asks where to improve the architecture.
---

# Yhostack Architecture

Find one or more changes that measurably make the codebase easier to understand, change, or verify. Do not produce generic “best practices” or refactor a codebase because it is old.

## Inspect before recommending

Read the relevant project instructions and identify how the application is divided into packages, modules, and user-visible flows. Use existing code-navigation or architecture skills/tools if available. Ground each candidate in concrete evidence such as:

- The same behavior is implemented in multiple places and is drifting.
- One small feature repeatedly requires changes across unrelated modules.
- Callers depend on internal data instead of a stable interface.
- A real bug is hard to reproduce or test because the code has no usable seam.
- A dependency or owner boundary is unclear in code, build files, or runtime behavior.
- Change history shows recurring reverts, fixes, or expensive coordination in one area.

Do not infer pain from line count, file size, taste, or a hypothetical future requirement alone.

## Recommend a small set

Present at most three independent opportunities, ranked by user impact and evidence. For each, state:

- What concrete friction or failure it addresses.
- The code paths or observable evidence behind it.
- A proposed structural change and the behavior that must stay unchanged.
- How to prove the change reduced the friction or risk.
- Cost, migration risk, and what it will not solve.

Translate architectural terms into what changes for the person using or maintaining the product. Make the recommendation yourself; ask the user only when alternatives change product behavior, cost, or risk in a way they own.

## Prototype contested designs

If two or three plausible structures remain and the choice materially affects the code, test the smallest representative slice or prototype each option. Compare ease of use at call sites, behavior coverage, runtime cost when relevant, and migration burden. Do not build multiple full implementations to settle a narrow design question.

Implement only the selected, justified improvement. Prefer clear ownership, deep modules, stable interfaces, and executable contracts over extra layers of prose. Verify existing behavior before and after structural changes. Do not silently broaden the work into a repository-wide rewrite.
