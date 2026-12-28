# 12: Improve route transitions and scroll restoration

**Status:** ready-for-agent

**Priority:** Medium

**What to build:** Visitors and admins get immediate feedback when navigating. A new page starts at its heading and Back returns to the previous reading position.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] Delay public and admin routes and record feedback from the first activation. A visible, accessible pending state identifies navigation in progress while old content remains visible.
- [x] Repeat a click or keyboard activation during the delay. Verify one intended navigation, no duplicate submission and no late response replacing a newer destination.
- [x] From a scrolled list, open a detail page, then use Back. Verify the new heading is reachable from the top and Back restores the prior list position. Preserve deliberate anchor navigation.
- [x] Test failed, cancelled and successful navigation. Pending feedback clears and users can retry or choose another destination. Cover the sequence in a repeatable regression check.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

21 December 2026. Checked delayed navigation in both chapter lists, repeat activation, superseded requests, failure recovery, Back and Membership Requirements. See [route measurements](../verification-medium.md) and `frontend/test/navigation-feedback.test.mjs`.
