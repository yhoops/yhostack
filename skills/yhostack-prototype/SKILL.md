---
name: yhostack-prototype
description: Let the user compare real visual or behavioral alternatives before committing to a subjective product decision. Use for a new UI direction, a substantial redesign, or an interaction whose best shape is unclear.
---

# Yhostack Prototype

A prototype should answer one named question cheaply. It is evidence for a decision, not a shortcut to production code.

## Before building

1. State the question the prototype should answer and inspect the actual app, target flow, data density, existing design system, and project instructions.
2. Find and actively use an applicable frontend or design skill already available in the project or harness. Follow its constraints. Do not duplicate its design process here.
3. Choose two or three genuinely different options only if the user has not already chosen a direction. Vary information hierarchy, layout, interaction, or density, not just colors and decoration.
4. Prefer a self-contained HTML file the user can open directly. If comparison needs the real app's data, navigation, or design components, use a clearly marked throwaway route in the existing app instead. Do not invent a second app scaffold just to make a mockup.

## Show choices, not jargon

Create a concise `design.md` with a plain-language description of each direction, what it optimizes for, and its trade-offs. Pair it with one HTML demo that switches among all directions, labels them clearly, and works on a typical screen. Keep setup trivial and use sample data. Do not connect prototypes to real mutations or persist user data.

Tell the user how to open the demo and ask which direction feels best, or which parts they want combined. Explain implications in language about what they will see and do. Do not treat an AI's aesthetic preference as user approval.

For minor changes in an established interface, skip alternatives and follow the existing product design. For a wholly new product surface with no nearby app route, use one standalone demo unless the project skill requires another approach.

## Learn, then remove

Once the user chooses, record only the durable decision in the project's existing design system or source code. Promote the selected direction into production-quality components and verify the real user flow. Remove losing options and prototype-only controls from production. Keep the demo only when there is a real review or collaboration need; otherwise do not let throwaway variants become permanent product surface.

Use progressive disclosure to keep secondary details out of the primary flow. Use optimistic updates only for actions that can be rolled back or reconciled, and design explicit pending, success, failure, and recovery states. Do not hide uncertainty behind a successful-looking screen.
