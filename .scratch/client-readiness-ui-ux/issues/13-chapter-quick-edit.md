# 13: Simplify existing Regional Chapter edits

**Status:** ready-for-agent

**Priority:** Medium

**What to build:** Admins can make a small change to an existing Regional Chapter, review it and save without traversing all five wizard steps.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] Open an existing record and edit a single section directly or skip unchanged steps. Review shows the intended changes and current publication state. Unedited sections and attachments survive reload.
- [x] Exercise validation, cancellation and a failed save. Errors identify the affected section, failed saves retain edits, cancellation leaves persisted content alone and success is confirmed only after persistence.
- [x] Test ordinary saves for Draft, Published and Archived Chapters, including an intervening Unpublish Chapter by another admin. Preserve the current status and Chapter Publication Date at write time.
- [x] Verify explicit Save & Publish commits content, status and date together or leaves all unchanged on failure. Check public listing and direct-link visibility after each outcome.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

21 December 2026. Verified the direct section editor, changed-field review, cancellation and failed saves against disposable records. Two-admin unpublish and transactional rollback passed. See [publication outcomes](../verification-medium.md), `frontend/test/chapter-quick-edit.test.mjs` and `backend-nest/test/chapters.e2e-spec.ts`.
