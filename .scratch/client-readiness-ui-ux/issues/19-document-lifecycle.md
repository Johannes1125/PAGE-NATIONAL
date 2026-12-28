# 19: Verify document upload, publication and archive

**Status:** ready-for-agent

**Priority:** Release verification

**What to build:** Staging evidence traces a document from the admin upload queue to anonymous download, through archive and restoration.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [ ] Record the staging build and storage integration used. Use a disposable PDF and test account. Distinguish actual staging storage results from any simulated checks.
- [ ] Exercise a valid upload, an unsupported file, an oversized or malformed PDF and a storage failure. Verify progress, validation, recoverable errors and no successful draft or publication from failed attempts.
- [ ] Save details and reload the draft. Verify it is private, then publish and compare the anonymously downloaded file with the original. Check metadata and counts after refresh.
- [ ] Archive the document and check that public listings and direct file access both stop exposing it. Restore and verify the expected access, counts and file contents. Record test cleanup and any remaining gaps.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._
