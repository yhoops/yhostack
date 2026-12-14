---
name: yhostack-verify
description: Reproduce a defect, measure a performance claim or verify a risky behavior change.
---

Choose the narrowest observation that would fail for the reported symptom. Exercise the public command, real interaction or affected caller, not a substitute that bypasses the risk. Check the configured target and overrides. Isolate persistent effects; explain any mismatch and never mutate real data without permission.

Capture the failure before editing. If reproduction is unreliable, distinguish competing causes with a focused probe. For performance, hold workload and environment constant and report raw before/after values and variability.

For commands, installs and integrations, exercise the narrowest real entry point and assert meaningful output and resulting state, not only an exit code. For UI changes, observe the real interaction in the running application. Inspect configured targets and overrides; isolate persistent effects and state any fixture mismatch.

Repeat the same reproducer or workload after the change. Include raw measurements, environment and variability when relevant. Report each outcome as passed, failed, skipped or inconclusive; a test that bypasses the risk is not proof. Add broader/property checks only for demonstrated risks. Remove temporary instrumentation. Stop when the agreed outcomes pass.
