# 17: Standardize News and Post terminology

**Status:** ready-for-agent

**Priority:** Low

**What to build:** Admins can predict where to create, review and manage a post and understand where published content appears on the public site.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] Agree on one vocabulary for the admin workflow. If the public section remains News, explain its relationship to a published post where an author needs that information.
- [x] Follow “Create news” through “Create new post”, “Approve posts” and “Post directory”. Align menu entries, headings, accessible names, actions, confirmations and empty states with the chosen wording.
- [x] Check desktop and compact navigation. Verify the wording leads to the same routes and preserves categories, permissions, review decisions and publication behavior.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

21 December 2026. The [glossary](../../../GLOSSARY.md#post-publication) records the admin labels **Create post**, **Approve posts** and **Post directory**. Authors see “Published posts appear in News on the public site.” The interface displays **Declined** for the stored status `rejected`.

Verified the three destinations by keyboard in local Chrome at 1440, 1024, 520 and 375 px. At 520 and 375 px, verified that a draft confirmation leaves the menu button and drawer usable. With an isolated database and local upload substitute, checked all four categories, anonymous and member restrictions, a draft, a decline with feedback, approval and direct publication. Only published posts appeared in News and opened through public detail links after reload.
