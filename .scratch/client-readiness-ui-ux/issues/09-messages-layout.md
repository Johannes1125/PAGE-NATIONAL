# 09: Improve Messages layout at small viewport heights

**Status:** ready-for-agent

**Priority:** High

**What to build:** Admins can read a conversation and reach the reply controls without losing the selected thread or scrolling past the whole history.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] At 1024 × 576, open a long conversation. Verify the subject, text entry and Send control are visible together initially and the history can scroll independently.
- [x] Check Admin, Organization and Users filters with realistic counts. Labels remain readable without mid-word breaks, clipping or overlap.
- [x] At approximately 520 px and a narrower phone width, navigate between list and thread, add an attachment and trigger an error. All controls and recovery messages remain reachable.
- [x] Verify keyboard focus stays visible from filters through Send, including at 200% zoom. Record before and after evidence for the reported viewport.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

21 December 2026. See [measurements and keyboard checks](../verification-high.md) and the 1024 × 576 [before](../evidence/before-messages.png) and [after](../evidence/after-messages.png) captures. The short viewport simulated 200% reflow.
