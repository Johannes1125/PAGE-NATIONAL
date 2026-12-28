# 14: Organize public mobile navigation

**Status:** ready-for-agent

**Priority:** Medium

**What to build:** Phone users can browse grouped destinations and reach a public page without scanning a long flat menu.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] At approximately 520 px and narrower phone widths, compare the menu with the available desktop destinations. Preserve all links, including membership, documents, News, contact and Regional Chapters.
- [x] Verify grouped sections can expand and collapse by touch and keyboard, communicate their state to a screen reader and expose the active destination.
- [x] On a short screen, make additional content discoverable and scroll to the last link. Opening, dismissing and reopening the menu preserves sensible focus and allows normal page scrolling afterward.
- [x] Follow a link from a lower group and verify the expected heading and closed menu. Record the viewport checks separately from real-device verification.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

21 December 2026. All 63 public fixture destinations matched desktop at each phone width. Verified expansion, focus return, the last link, active destination and navigation to National Conventions. See [viewport results](../verification-medium.md) and `frontend/test/public-mobile-navigation.test.mjs`. Physical devices remain unverified.
