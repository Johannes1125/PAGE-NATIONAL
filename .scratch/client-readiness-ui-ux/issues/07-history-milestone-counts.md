# 07: Reconcile History milestone counts

**Status:** ready-for-agent

**Priority:** High

**What to build:** Admins can trust the History summary in About Page Management and understand how it relates to the milestones in History.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [x] Recheck the reported 6 versus 22 discrepancy on one data snapshot. Compare the section content and historical records, including filters, paging and archived records.
- [x] Use one counting rule for equivalent totals. If the views intentionally count different subsets, name each subset and display its last successful refresh. Distinguish search results from total milestones.
- [x] Create, archive and restore a test milestone. Verify both views after each change and after reload with enough records for multiple pages.
- [x] Test an unavailable count source. Display unavailable or explicitly stale data with retry. A legitimate zero appears only after a successful read.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

21 December 2026. Both views count active historical records. The [verification results](../verification-high.md) cover the original discrepancy, paging, search, create, archive, restore, retry and a successful zero.
