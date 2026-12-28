# 02: Restore Approve posts queue

**Status:** ready-for-agent

**Priority:** Critical

**What to build:** Reviewers can see pending posts, inspect a submission and approve it or decline it with feedback. A failed request leaves the reviewer able to recover.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] Recheck the reported load and retry failures on the current build with an authorized reviewer and known pending posts. Record where the request fails or the evidence that the earlier repair holds.
- [x] Verify loading, empty, populated and repeated failure states. Failed reads show a useful error, retry and support guidance without presenting unverified totals.
- [x] After recovery, open the full submission and approve one fixture. Decline a second with feedback. Reload and confirm each decision appears once and the queue reflects both changes.
- [x] Exercise a failed decision and a stale review in regression tests. Neither reports success or overwrites a newer decision. The reviewer can refresh and continue.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

On 21 December 2026 an authorized request and retry to `GET /api/posts?status=pending` returned 500 on the isolated pre-migration database. The missing `posts.featured_image_alt` column caused the same failure as [News](01-public-news-recovery.md). The migration restored both pending fixtures and a read-only query returned one pending post on the configured database.

In Chrome, delayed and repeated failed reads hid totals and showed retry and support guidance. After recovery a concurrent edit blocked the stale approval. A refresh showed the revised submission. Approved it and declined the second fixture after a simulated 503 retained the feedback. Reload showed an empty queue. PostgreSQL recorded each decision once. All writes used the disposable database.

Regression tests in `frontend/test/approve-post-recovery.test.mjs` and `backend-nest/test/admin-content.e2e-spec.ts` cover failures, duplicate submissions, stale decisions and recovery.
