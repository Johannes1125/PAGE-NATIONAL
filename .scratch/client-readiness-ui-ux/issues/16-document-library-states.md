# 16: Improve Document Library empty and failure states

**Status:** ready-for-agent

**Priority:** Medium

**What to build:** Readers can tell whether the public catalogue is empty, their filters exclude all documents or the library is unavailable, and take a useful next step.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] Verify a successful response with no published documents gives a clear explanation and a working contact or alternative resource. Avoid unconfirmed availability dates.
- [x] With a populated catalogue, filter to zero matches. Clear filters in one action and verify search, filters, pagination and visible results reset together.
- [x] Delay and fail the request. Loading and failure states suppress misleading empty messages and counts. Retry restores results while retaining the reader’s intended filters.
- [x] Cover all states with repeatable fixtures. Verify a published file opens, archived and draft records stay private, and feedback and recovery actions work by keyboard and screen reader.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

21 December 2026. Verified delayed, failed, empty, filtered and populated states, retry, reset, contact and PDF access. See [library checks](../verification-medium.md), `frontend/test/document-library.test.mjs` and `backend-nest/src/documents/documents.public.spec.ts`. The browser pass used a virtual screen reader and local PDF storage.
