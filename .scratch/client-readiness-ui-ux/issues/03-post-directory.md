# 03: Restore Post directory

**Status:** ready-for-agent

**Priority:** Critical

**What to build:** Admins can locate, inspect and edit posts in the Post directory, even after an interrupted load.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] Reproduce the reported failure and unsuccessful retry against the current build. Record the cause or evidence of recovery with known draft, pending, published and rejected fixtures.
- [x] Verify that search, status filters and pagination return the expected records and counts. Distinguish an empty directory from no matching posts.
- [x] Force a failed read and retry. Hide unreliable totals, provide support guidance and recover the current search and filters when the service returns.
- [x] Edit a post and reload it. Verify the saved change, unchanged publication status and date, and appropriate public visibility. Add regression coverage for directory recovery and persistence.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

On 21 December 2026 an authenticated request and retry to `GET /api/posts` returned 500 on the isolated pre-migration database. The missing `posts.featured_image_alt` column caused the same failure as [News](01-public-news-recovery.md). The migration restored all 16 fixture rows. The configured database returned both original posts in a read-only check.

Verified 12 drafts, two pending, one published and one rejected post in Chrome. Search, status and document type filters and page two survived a failed refresh and failed retry. Totals stayed hidden until recovery. Checked distinct empty and no-match messages. Edited a published fixture and reloaded the directory. Its public detail showed the saved title with the same status and publication timestamp. No shared content was edited.

Regression tests in `frontend/test/post-directory-recovery.test.mjs` and `backend-nest/test/admin-content.e2e-spec.ts` cover recovery, persistence and visibility.
