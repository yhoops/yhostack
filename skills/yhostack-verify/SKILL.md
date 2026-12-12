---
name: yhostack-verify
description: Empirically reproduce and verify bugs, performance claims, and non-trivial behavior changes. Use when correctness, regressions, latency, memory, or reliability must be demonstrated rather than inferred from code inspection.
---

# Yhostack Verify

Build confidence from a check that observes the user's actual behavior. Scale the loop to risk; do not add a benchmark or test ceremony that cannot change the decision.

## Establish the signal first

For a bug, create or find a check that fails on the user's reported symptom. Run it before editing. For a performance claim, define the workload and metric, then capture a repeatable baseline on the relevant environment. Distinguish startup, first useful display, interaction responsiveness, throughput, tail latency, and memory instead of collapsing them into “fast.”

If a reliable signal cannot be created, say what was tried, what evidence is missing, and what access or artifact would unblock it. Do not claim a fix based only on reading code.

For hard-to-reproduce failures, build the narrowest deterministic loop that still exercises the real path. Minimize input, capture the failing observation, and form competing falsifiable causes before changing code. Each probe should distinguish a prediction. Change one variable at a time where practical.

## Implement in feedback-sized slices

Use the repository's test or verification skill when one exists. Otherwise, use a red-green-refactor loop when a stable, behavior-level test seam is available: add one failing test, observe it fail for the right reason, make the smallest sound fix, and observe it pass. Test public behavior, not private structure. For UI work, verify the real interaction in the running app, not only a component snapshot.

Do not force a shallow or tautological test when the bug depends on a larger call path. If no useful test seam exists, record that as an architectural limitation and use the strongest real-path check available.

Bold hypotheses are invitations to explore, not promises. If the first fix misses the target, compare the result with the original symptom or baseline, revise the diagnosis, and keep exploring within the requested scope. Refactor when evidence points to a structural cause; do not preserve a bad design solely to minimize the diff.

## Validate the result

Run the same red-capable check and, for performance, the same workload and environment used for baseline. Repeat noisy measurements enough to distinguish signal from variance. Explain the metric, workload, baseline, result, and relevant limitations. Do not report percentages without the underlying values or claim that one changed factor caused a result if the experiment cannot isolate it.

Run the focused tests and any higher-level checks that cover changed boundaries. Add property, fuzz, state-machine, load, or regression tests when they address a demonstrated risk. Remove temporary instrumentation and prototype artifacts. Report checks as passed, failed, skipped, or inconclusive; inconclusive is not a pass.
