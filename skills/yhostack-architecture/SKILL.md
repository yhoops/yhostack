---
name: yhostack-architecture
description: Prioritize design changes when evidence shows recurring friction or defects.
---

Trace real changes through callers, tests and history. Look for drifting duplicate behavior, unclear ownership, a feature that crosses unrelated modules, or a recurring bug without a usable test seam. File size or taste is not evidence.

Rank no more than three independent improvements by impact and source evidence. For each name the friction, structural change, behavior that must stay unchanged, migration cost/risk and a check that could prove the friction fell. If material designs remain, compare a smallest representative slice. Recommend a path; do not broaden into a repository rewrite.

