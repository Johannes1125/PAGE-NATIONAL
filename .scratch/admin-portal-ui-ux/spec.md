# Admin portal UI/UX implementation plan

Prepared 20 December 2026 against the local working tree on `devchard`. The numbers below refer to the [Obsidian audit](obsidian://open?path=D%3A%5CObsidian%5C10%20Projects%5CPAGE%20National%5CAdmin%20Portal%20UI-UX%20Must-Change%20Audit.md). This is a proposed implementation sequence. The audit covered a 1024 × 576 walkthrough. Code inspection supports several findings, but the exact data and interactions still need reproduction.

**Start with the counts and timestamps.** They affect how admins prioritize work and interpret decisions. Then make publishing and account changes safe. Keep the existing sidebar structure, queue filters, document upload and restore guidance, and working decision safeguards.

## Establish a baseline

- Use the current local changes, including the repairs in [the dashboard report](../../docs/admin-dashboard-repair-report.md). Record the revision and local changes tested. Check the installed Next.js guides before editing routing or loading behavior.
- Capture the screens at 1024 × 576 and compare the same admin's Overview and Applications responses from one data snapshot. Record only aggregate counts by status and missing-date counts. Check a long pending post against the source payload and the last paragraph visible in review.
- Use a disposable migrated database, synthetic users and isolated uploads for decisions. Include two admins, a mix of application statuses and classifications, missing dates, a long article with a featured image, supporting file and private payment proof, more than ten events across days, and conversations outside the Admin tab.
- Ask admins to find work awaiting review, predict what will become public and explain how to restore access. Use the results to check priorities and the proposed labels before rollout.

## Release 1 · Safe decisions and trustworthy data

### 1. Reconcile counts and dates (P0 · #2)

**Where** — Nest dashboard, membership applications, authentication and Prisma. Next.js Overview, Review applications, Approve posts and Manage users.

The dashboard service counts every application. The list drops drafts in the browser. This can explain a difference, but the reported 66 and 5 do not establish the number of drafts.

- Define the admin total once in the API as all non-draft applications across all dates. Define awaiting review as submitted plus under review. Use the same scope for the review list and summary. Show the last successful refresh in Manila time and keep filtered results separate from totals. On failure show unavailable or clearly stale data with retry.
- Trace missing dates from storage through serialization to display. New user registration omits `created_at` and the Prisma field has no default. Verify the deployed schema, then add a forward default if needed. Check the existing post and activity defaults before changing them. Keep legacy nulls unless a reliable source establishes the original time. Distinguish created, submitted and published dates.

**Pass when** a fixture with 61 drafts, two submitted, one under review, one approved and one rejected shows 5 total and 3 awaiting review. A decision changes the pending count once and keeps the total at 5. New records have accurate dates. Missing dates explain that no date was recorded.

### 2. Preview the article being approved (P0 · #1)

**Where** — `approve-post`, public `news/[slug]`, shared post rendering helpers and the Nest posts service.

The queue truncates titles. The detail panel already renders the submitted HTML, lists attachments and has confirmation and decline feedback. Verify any actual body loss before changing the content pipeline.

- Extract the public article layout into a shared presentation component. Give reviewers a clearly labeled, scrollable preview with the featured image, byline, excerpt, full body and public supporting files. Show submission time separately and indicate that publication time is set on approval. Keep payment proof and internal information in a private review section. Never expose pending content through a public URL.
- Preserve the immediate-publication warning, required decline reason, cancel, retry and stale-review checks. Ensure the reviewed version also detects changes to public attachments and image descriptions. Require another review if the content changes.

**Pass when** the last paragraph and all public files are reachable at the audit viewport and by keyboard. Compare the preview with the published test article. Private files stay private. Cancel, decline, a failed request and a competing edit cannot accidentally publish.

### 3. Make account changes explicit and reversible (P0 · #3, part of #10)

**Where** — `manage-users`, Nest users and authentication.

- Replace the icon-only controls with Edit, View activity and a separated Deactivate or Reactivate action. Use an accessible Actions menu on narrow screens. Replace “Search Customers” with “Search users”.
- Apply the same confirmation to status changes through Edit and the row action. Identify the account by name and email, describe the access change, offer Cancel and return focus. Prevent duplicate requests. Keep existing token revocation and make reactivation discoverable.
- The history panel shows actions performed by the selected user. A deactivation is logged under the acting admin. Make the account change traceable by target and actor, and distinguish it from the user's own activity.

**Pass when** cancellation leaves the account unchanged, deactivation ends access, reactivation permits a fresh sign-in, and an admin can find who changed which account and when. Verify both entry points and a failed save.

## Release 2 · Everyday workflows

Apply accessibility checks from the first change. Complete the shared layout work before polishing individual screens.

| Order and audit item | Implementation | Acceptance check |
| --- | --- | --- |
| 4. Readability and navigation · #4, #5 | Adjust shared admin styles, table labels, captions, legends, focus indicators and control spacing. Keep the sidebar, label Document archive and System archives distinctly, and explain what each stores. Show an immediate destination cue, section skeletons, and retry for both route and data failures. | On a slow connection, users can tell where they are going. Rapid navigation clears stale indicators. Back, retry and mobile drawer focus work. |
| 5. Application review · #8 | Reuse the displayed name, institution and email fields for search. Combine search with status, classification, submission-date sort and Clear filters. Widen details, use a full-screen mobile view and flag missing required fields by application type. Separate PDF download from decisions. Confirm approval and decline with the applicant and effect. Keep decline feedback on failure. | Find a record through combined filters and return to the same list position. Cancel changes nothing. Prevent duplicate or stale decisions. Verify status and reason after reload. Say “Feedback saved” unless delivery is verified. |
| 6. Post authoring · #6 | Use “Assigned team” for the team selector. Explain when an image is required and preserve incomplete drafts. Confirm supported formats, maximum bytes and recommended dimensions against upload handling. Follow Bulk upload's guidance pattern with image-specific rules. Validate picker and drop on client and API. Persist image alt text through create, edit, preview and public display. | A rejected file explains how to recover without losing text. Test the size boundary, invalid image, replacement, draft reopening and a published image description. |
| 7. Directory and inbox · #10, #11 | In `audit-log` default to All Posts and show filtered count against total. In `view-messages` offer All conversations within existing permissions. Distinguish empty inbox, empty tab, no search matches, load failure and no selected thread. Coordinate both panes. | Two posts with one published show 2 of 2, then 1 of 2 under Published. An empty Admin tab can lead to other conversations. Clearing filters preserves reply drafts and valid selection. |
| 8. Activity history · #9 | Keep the ten-event summary on Overview. Give Recent activity a paginated admin query with date range, search and role filters applied before pagination. Return ISO timestamps or null. Use one time source for relative text, exact date, seconds and timezone. Group days in Asia/Manila. | Find an event older than the latest ten. Verify midnight boundaries, clock skew, missing times and equal timestamps. Unknown times never read “just now”. |
| 9. Analytics · #7 | Use published posts and publication dates for Publishing Trend. Show integer ticks, units, periods, readable heatmap labels and equivalent data tables. Label distinct recently active users separately from successful login events. Remove invented minimums and fallback counts. Verify score inputs before displaying a score. | Compare charts and tables with known zero, one and many records. Drafts do not count as publications. Unavailable inputs cannot produce a reassuring number. |

## Decisions to validate with admins

- **Applications** — Use all non-drafts as the headline and show awaiting review separately. Confirm whether admins may reverse a completed decision. Preserve current policy until confirmed.
- **Images** — Confirm format and size limits with the upload service and the preferred crop with editors. Treat dimensions as guidance unless a hard requirement is agreed. Use an additive, nullable field for image descriptions if storage is needed.
- **Security score** — The current query samples at most ten events containing “failed”, while the formula has thresholds above ten. Login failures also need a verified data source. Recommend hiding the score when inputs are unreliable. If retained, show the formula, time window, limitations and actual event counts.

## Verification and rollout

1. Add regression tests alongside each change. Cover API scope, date serialization, visibility, status transitions, uploads, filtering and empty states. Run frontend tests, typecheck, targeted lint and build. Run backend unit tests, typecheck, build and HTTP tests against a disposable database. Compare broader lint results with the existing baseline.
2. Rehearse any forward migrations on an isolated copy. Deploy additive schema changes before API and UI consumers. Check an older client against the updated API. Keep existing data intact on rollback.
3. Repeat the walkthrough at 1024 × 576, a wide desktop, 390 × 844 and 200% zoom. Check reflow at 320 CSS pixels, keyboard-only completion, focus return, screen-reader announcements, contrast and pointer targets against WCAG 2.2 AA. Include slow loads, failed saves, retries and two admins reviewing the same record.
4. Release P0 after the count, preview and account checks pass. For P1, repeat each affected workflow with admins and capture expected versus observed results for all eleven items. Record untested combinations explicitly.
