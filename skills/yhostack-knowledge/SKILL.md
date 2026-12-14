---
name: yhostack-knowledge
description: Decide whether a recurring mistake or consequential decision needs durable guidance.
---

Use the strongest durable source that can keep the claim true:
1. API/architecture and types for invariants and valid state.
2. Tests, lint and CI for repeatable behavior. Prove the check catches the failure before removing a useful warning.
3. A local comment or scoped guide only for a constraint that code cannot express.
4. One ADR for a consequential, hard-to-reverse trade-off.
5. No artifact for facts a future contributor can recover from source.

Before adding prose, inspect existing owners and conflicting copies. Update the canonical source; link elsewhere. For large projects keep an overview as a navigation map and load domain guidance only on demand. Do not create parallel spec trees or promote session notes into project rules.

After a meaningful task, preserve only a lesson future work needs. Test recurring rules against representative tasks; remove duplication or warnings already enforced. Keep attributions for directly adapted material.
