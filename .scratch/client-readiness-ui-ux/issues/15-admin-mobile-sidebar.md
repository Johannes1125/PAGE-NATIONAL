# 15: Improve admin mobile sidebar discoverability

**Status:** ready-for-agent

**Priority:** Medium

**What to build:** Admins can discover and open lower sidebar destinations on a small screen while keeping their place in the current section.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] At approximately 520 px and narrower phone widths, compare the sidebar with the same account’s desktop navigation. Keep every authorized destination reachable and existing permission restrictions intact.
- [x] Verify collapsible groups expose their state and active destination. When links extend beyond the visible area, provide a visible scrolling cue that reflects the available direction.
- [x] Reach the last destination by touch and keyboard on a short screen. Focus stays visible and no fixed item obscures a link.
- [x] Open a lower destination, dismiss the sidebar and reopen it. Verify selection, active group, focus return and page scrolling. Record the viewport checks separately from device results.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

21 December 2026. All 16 admin destinations matched desktop at each phone width. Verified the overflow cues, keyboard and touch emulation, dismissal, focus return and reopening at the current destination. See [viewport results](../verification-medium.md) and `frontend/test/admin-sidebar.test.mjs`. Physical devices remain unverified.
