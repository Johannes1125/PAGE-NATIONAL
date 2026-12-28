# 11: Improve admin table and form accessibility

**Status:** ready-for-agent

**Priority:** High

**What to build:** Admins can scan dense records, distinguish statuses and complete forms with a keyboard, touch input or assistive technology.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] Check representative approval, Post directory, membership, user and document tables plus editor forms. Record the smallest text, measured contrast and action target dimensions before and after.
- [x] Use consistent type, row spacing, field states, buttons and icons. Verify 4.5:1 contrast for normal text, 3:1 for large text and 3:1 for essential control boundaries and focus indicators. Include text or symbols for statuses and errors.
- [x] Verify targets are at least 24 × 24 CSS pixels or sufficiently separated. A keyboard and screen reader user can identify headers, row actions, field labels, validation errors and the current focus.
- [x] At 1024 × 576, around 520 px and 200% zoom, find a record and correct an invalid form. Essential columns, actions and feedback remain reachable without overlap.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

21 December 2026. See [before and after measurements](../verification-high.md), searches, form correction and accessible names. Checks used a 200% equivalent viewport and a simulated reader. Native assistive technology testing remains unverified.
