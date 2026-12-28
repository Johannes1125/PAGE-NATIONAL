# 01: Restore public News loading and recovery

**Status:** ready-for-agent

**Priority:** Critical

**What to build:** Readers can find published news and open an article. If the feed fails, they can tell what happened and retry without mistaking the failure for an empty feed.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] Recheck the 20 December failure against the current build as a guest and a signed-in admin. Record the failing request and cause if reproducible, accounting for the earlier isolated publishing checks.
- [x] With published and private fixtures, the list and direct article links expose only published content. A new publication appears on refresh.
- [x] Delay and fail the feed, then fail the first retry. No result count or empty message appears while loading or failed. The error offers retry and a working support route.
- [x] Restore the feed and retry without reloading. Verify accurate counts for populated, genuinely empty and filtered lists. Cover the failure and recovery in a regression test.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

Reproduced on 21 December 2026 with the current Nest API and an isolated PostgreSQL database at migration 16. Guest and authenticated admin requests to `GET /api/public/posts` and the published article read returned 500. PostgreSQL reported missing column `posts.featured_image_alt` (42703). An isolated database with all migrations can pass publishing checks while the configured database lacks that column.

Applied `20261220030000_post_image_alt` locally and, with approval, on the configured database. Prisma found no remaining drift. Both original records were unchanged. Read-only checks on the configured database returned one public post and its published detail.

Chrome against the local production build showed no totals during a delayed read, failure or failed retry. The support link returned 200. Retry recovered in place. Checked empty and filtered counts, direct private links, and an increase from one to two public articles after approval and refresh. Regression coverage lives in `frontend/test/news-recovery.test.mjs` and `backend-nest/test/admin-content.e2e-spec.ts`.
