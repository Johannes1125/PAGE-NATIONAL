# PAGE National admin dashboard repair

**20 December 2026 · Working tree based on `f277afa`**

The implementation is local and uncommitted. Initial verification used disposable PostgreSQL 17 databases, a separate Nest application, a Next.js copy pointed at that API, synthetic accounts, real multipart requests, and isolated file storage. No configured development or production database was reset or seeded. No application code was pushed or deployed.

## Follow-up on the configured database

The running API subsequently reported that `public.library_documents` was missing. The configured database had 12 recorded migrations. All 12 checksums matched. The removal of `historical_records.sortOrder` had already taken place outside the recorded migration history. After explicit approval, the verified removal was recorded as applied and the three forward migrations were deployed to that database.

Prisma now reports 16 completed migrations and no schema difference. The previously failing `DocumentsService.listAdmin()` call, draft and count queries, and cancellation lookup passed. The running public library endpoint returned HTTP 200 with an empty array. Existing user, post, message, membership, notification and history row counts were unchanged. This check used reads only after migration. It did not upload a file to live storage.

## What the statuses mean

**Fixed and verified** means the recorded behavior passed the checks listed here. **Fixed but awaiting verification** means the implementation is present and the named environment or scenario still needs exercise. **Partially fixed** identifies mixed results. **Outstanding** identifies known remaining work. **Blocked** identifies work with no available path forward. No issue required an external account change to implement locally.

## Findings and outcomes

| Issue | Status | Cause, repair and evidence |
|---|---|---|
| Fresh installation missing tables, enums and model fields | Fixed and verified | The Prisma model had advanced beyond the migration history. The reconciliation migration creates membership applications, their documents and notifications, the three membership enums, notification indexes and application foreign keys. It aligns archive status, SEC and BIR nullability, and chapter officer image and end-year fields. All 16 migrations deployed to empty PostgreSQL, the final diff was empty, and all 40 models accepted a read. |
| Older installations and seeding | Fixed and verified | Reconciliation tolerates the tracked schemas tested with missing, partially added or already present legacy objects. Fixture upgrades preserved archive state, nullable SEC/BIR data, officer data, application JSON, document relationships and notification state. Newly added archive statuses default to active. Seed cleanup now runs in foreign-key order in a transaction. Fresh seed and repeat seed checks passed on disposable installations. |
| Simulated bulk progress, browser-only metadata and no publication write | Fixed and verified | Removed timer-driven success, sample batches and the local catalog. XHR submits PDF bytes with transfer progress. Upload completion waits for a confirmed ID. Nest checks size, MIME, extension, PDF structure and readable pages, then records the private object and draft. Publication uses a database transaction. Chrome saved details, reloaded, published and retrieved identical PDF bytes from an independent unauthenticated context. |
| Library counts, public listing, archive and restore | Fixed and verified | Published and archived totals now come from database state. The catalog and file endpoint check publication state. A second admin edited metadata in the HTTP suite. Tests checked counts before and after each transition. Chrome verified public listing, HTTP 404 while archived and the original PDF after restoration. |
| Batch management, search, filters, sorting, paging and retries | Fixed and verified | The library uses server records, real upload results, author/title search, date and type filters, sorting, paging, and visible failure and retry states. Chrome published a 13-file batch and checked title and author search, type filtering, alphabetical order and the second page. Invalid files and simulated storage failures left no successful drafts. |
| Late uploads and stale queues across tabs | Fixed and verified | A delayed storage response could insert a draft after removal. The regression first returned 201. A per-upload database lock and uploader-scoped cancellation record now cause a late insert to return 409 and clean up the object. The queue reconciles on focus and after mutations, retaining failed files and local edits to surviving drafts. Chrome verified removal in a second tab. |
| Message attachment lost after refresh, multiple misleading filenames | Fixed and verified | JSON omitted file bytes. The composer and Nest now agree on a single multipart attachment, up to 10 MiB. The API persists the file reference with the message. Chrome reloaded and opened the saved attachment and checked its bytes. A 503 left the draft available for retry. |
| Conversation history collapsed after filter switches | Fixed and verified | Thread summaries and message history shared state. Per-conversation history now merges by ID and sorts by timestamp and ID. Late replies cannot replace another thread. Tests exercised multiple conversations and delayed responses. Chrome exercised Admin, Organization and Users, a four-message history, text replies and mobile back navigation. |
| Inactive emoji button and missing message timestamps | Fixed and verified | Removed the unused control. Messages and attachments receive timestamps. Tests checked timestamps and chronological ordering. Unknown legacy dates remain unknown. |
| Failed featured or supporting upload still published | Fixed and verified | Previously an absent asset could fall through to a successful write. Upload results are checked before the post, attachments and activity are committed together. Failed writes attempt compensating cleanup. Chrome reproduced a 503, retained editor content, retried and submitted a post with both attachments. Automated tests checked no partial row and cleanup. |
| Creation dates, 1970 dates and recent submissions | Fixed and verified | Missing defaults and a descending nullable sort gave old records precedence. New writes receive creation and update timestamps. Ordering puts unknown dates last, with deterministic ID ties. The UI handles missing dates explicitly. A newly saved draft appeared in Recent submissions after reload. |
| Draft, review, decline, approval, publication and news | Fixed and verified | Dated drafts remain private until explicit publication. Title-only drafts can be edited, including adding a missing featured image. Empty markup cannot be published, approved or saved as a public edit. The queue checks the reviewed version and rejects stale decisions with 409. Tests covered feedback, approval, immediate and manual publication and public access. Chrome checked approval on both the public news list and detail page, declined a second submission with feedback, manually published a dated draft, and deleted a newly published post. Direct public requests confirmed the expected access after each change. |
| Audit Log silently discarded author, date and visibility edits | Fixed and verified | The route is a post editor. The sidebar now calls it Post directory. Author and dates are informational. Unsupported institutional visibility was removed. Public queries select published posts and non-admin private lists are scoped to their owner. Editing title, category, excerpt and body preserves status and publication date. Chrome reloaded an edited title and confirmed it publicly. |
| News and Events rejected by the API, misleading moderation totals | Fixed and verified | Available categories match Article, Research, Journal and Announcement. Counters use the actual draft, pending, published and rejected states. They do not infer who approved a published post. Tests cover category payloads, totals, date ordering, search, filters, pagination, edit and delete. Recent activity continues to show recorded actions. |
| View public site loop | Fixed and verified | The landing gate redirected signed-in admins. The public-site link now preserves the session, and the public navigation returns to Dashboard. Chrome checked the round trip, login and logout. Routing tests cover guest, member, organization and malformed session cases. |
| Other admin modules | Partially fixed | The sweep found additional issues and the repairs below passed the named checks. Browser coverage does not establish every optional edit, failure path, breakpoint or filter combination. |
| Live Supabase and Cloudinary behavior | Fixed but awaiting verification | The application uses the real provider adapters. Browser checks used a loopback Supabase-compatible store and an isolated Cloudinary replacement. Live service permissions, limits, CDN delivery, raw file access and deletion remain unverified. |
| Live storage calls from tests | Fixed and verified | Convention cleanup previously reached Cloudinary and could ignore a failed return. The HTTP fixture now overrides both providers, checks cleanup calls, and requires an explicit disposable test URL for database suites. No live credentials or existing administrator token are required. |
| Admin lint and repository-wide lint | Partially fixed | The requested admin, login and shared-library check is clean. Repository-wide lint still reports findings outside the changed files. No lint rules or tests were disabled. |
| Durable cleanup after external deletion failure | Outstanding | If a provider refuses compensating deletion, a private or unused object can remain. Failures are logged. There is no persistent retry worker for orphaned storage objects. |

## Additional verification and findings

| Area | Checks performed |
|---|---|
| Dashboard, activity, archives and users | Verified login, dashboard metrics requests, Recent activity loading, user deactivation and reactivation across reloads, and milestone creation, editing, archiving, restoration from System archives and reopening. Mark-all-read survived reload. |
| About PAGE and CBL | Fixed stale first publication and concurrent archive snapshot overwrites by rebuilding structured CBL content under a database lock and serializing bulk changes. Integration tests published articles, read the public JSON and checked archived articles disappeared. Chrome published a logo description, registered an officer and uploaded SEC and BIR PDFs including a receipt, then reloaded each page. |
| Regional Chapters | The wizard submits explicit publication intent with content in one transaction. Ordinary saves preserve status. Tests covered public visibility, unpublication, archive state and publication dates under [ADR 0001](adr/0001-commit-chapter-publication-with-content.md). Chrome created a chapter with an image and PDF, edited it and reloaded at mobile width. |
| Conventions | Content edits no longer write stale publication state. Removing an attachment acts on current form state. HTTP cases covered publication, attachments and failures, schedules and speakers. Chrome created and edited a convention and reloaded at mobile width. |
| Membership applications | Chrome approved and declined separate applications, checked the saved decisions and downloaded an official PDF. The templates shared a widget between teaching and administrative end years. PDF tests read the output for Regular, Life and Associate and confirmed each year renders in its own row. A separate Chrome download verified a name outside WinAnsi. Unsupported characters use local browser font rendering, which depends on installed glyphs. Date Signed stays blank because there is no stored signature timestamp. |
| Other post and message defects | Corrected organization multipart keys and response fields, removed broken sample journal links, retained selected conversations after a search-changing reply and isolated private post lists. Regression tests rejected empty rich text in three publication paths. |
| Browser and network | Chrome desktop and a 390 × 844 viewport were used. A 21-route mobile sweep checked rendering, horizontal overflow and visible search inputs, with separate mobile create/edit and messaging tests. The final workflows produced no uncaught page error. Expected 503 responses exercised upload recovery. Direct private or archived resources returned 404. Rapid navigation cancelled some in-flight reads. A startup proxy failure was retried after the test API became ready. |

## Final verification

All 239 automated tests passed without skips. The supplied baseline was 6 frontend, 86 backend unit and 56 integration tests. The local initial run reproduced the 6 and 86 passes and failed three additional post regression cases for upload failure, timestamps and ordering. The original integration count is from the supplied audit. The final suite ran with isolated storage.

| Project | Command | Result |
|---|---|---|
| Frontend | `npm test` | 27 passed |
| Frontend | `npm run typecheck` | Passed |
| Frontend | `npm run lint` | Failed with 80 errors and 9 warnings. The initial full run had 164 errors and 29 warnings. |
| Frontend | `npx eslint app/admin-dashboard app/admin-login app/lib` | Passed with zero findings. The supplied targeted baseline had 59 errors and 19 warnings. |
| Frontend | `npm run build` | Passed, Next.js production build |
| Backend | `npm test -- --runInBand` | 147 passed across 12 suites |
| Backend | `npm run test:e2e -- --runInBand` | 65 passed across 6 suites |
| Backend | `npm run typecheck` | Passed for application and test projects |
| Backend | `npm run lint` | Failed with 766 errors and 41 warnings. An earlier run during implementation had 1,299 errors and 50 warnings. |
| Backend | `npm run build` | Passed, NestJS build |
| Database | `prisma migrate deploy`, `prisma migrate diff`, `prisma db seed` and reads | Passed on disposable PostgreSQL, 16 migrations and 40 model reads. A separate upgraded browser database retained the existing catalog and showed no drift. |
| Working tree | `git diff --check` | Passed |

The final ESLint reports contained no paths in the repair's changed file list. Remaining frontend findings include public pages, sign-in screens and the organization overview. Backend findings include type-safety and formatting issues in existing controllers, services, DTOs and tests. Expected failures in storage tests produce error logs. The PostgreSQL driver also warned about overlapping queries on a client, which should be addressed before a future driver upgrade.

The browser checks used local Chrome with a clean second browser context and a mobile viewport. They did not cover a second browser engine, physical devices, every legacy record or live storage providers. The browser harness was temporary. The unit and HTTP regression suites are in the working tree. Agent reviews and direct checks covered the integrated changes, with an additional independent review of cancellation and PDF generation. Some initial behaviors were confirmed through code inspection and focused tests. Individual pre-fix browser replays were incomplete.

## Deployment and migration notes

1. Back up the target and rehearse on a restored copy. Check `npx prisma migrate status` in the backend. For an installation created solely with `db push`, first compare its schema and baseline the migration history. Do not blindly mark pending migrations applied. The library migrations assume their new objects have not already been created manually.
2. Install locked dependencies in both projects. With the intended server-side database configuration, run `npx prisma generate` and `npx prisma migrate deploy` from the backend. Deploy all three forward migrations before starting the new API.
3. Run `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code`. Investigate unexpected differences before rollout. **Do not run the seed script on an existing installation.** It deletes fixture data and does not remove remote storage objects.
4. Configure Cloudinary and Supabase on the server. The `library-documents` bucket must be private. The service can create it if authorized. Allow 50 MiB PDFs plus multipart overhead and a five-minute timeout upstream. Verify a real upload, download, archive, restore and provider cleanup on staging before release. Never expose storage credentials to the frontend.
5. Build and release the API and frontend together. Browser-only sample metadata had no stored bytes. Administrators need the original files for any real documents previously kept in that local queue. Historical dates without reliable source values remain unknown. A planned date does not schedule automatic publication.
6. For future HTTP tests, use `TEST_DATABASE_URL` pointing only to a disposable migrated database. Follow the [API setup guide](../backend-nest/README.md).

| New migration | Purpose |
|---|---|
| [20261220000000_reconcile_schema_drift](../backend-nest/prisma/migrations/20261220000000_reconcile_schema_drift/migration.sql) | Brings the old tracked schema into line with the existing models. |
| [20261220010000_library_and_timestamps](../backend-nest/prisma/migrations/20261220010000_library_and_timestamps/migration.sql) | Creates the document catalog, publication types and statuses, indexes and uploader relationship. Adds timestamp defaults for messages, posts, attachments and activity. |
| [20261220020000_library_upload_cancellations](../backend-nest/prisma/migrations/20261220020000_library_upload_cancellations/migration.sql) | Records cancelled uploads by administrator and upload ID. A subsequent cancellation prunes markers older than one day. |

## Changed files

The following manifest covers the implementation and verification files relative to the repository root. This report is additional.


### backend-nest/package-lock.json

- Modified [`backend-nest/package-lock.json`](../backend-nest/package-lock.json)

### backend-nest/package.json

- Modified [`backend-nest/package.json`](../backend-nest/package.json)

### backend-nest/prisma

- Added [`backend-nest/prisma/migrations/20261220000000_reconcile_schema_drift/migration.sql`](../backend-nest/prisma/migrations/20261220000000_reconcile_schema_drift/migration.sql)
- Added [`backend-nest/prisma/migrations/20261220010000_library_and_timestamps/migration.sql`](../backend-nest/prisma/migrations/20261220010000_library_and_timestamps/migration.sql)
- Added [`backend-nest/prisma/migrations/20261220020000_library_upload_cancellations/migration.sql`](../backend-nest/prisma/migrations/20261220020000_library_upload_cancellations/migration.sql)
- Modified [`backend-nest/prisma/schema.prisma`](../backend-nest/prisma/schema.prisma)
- Modified [`backend-nest/prisma/seed.ts`](../backend-nest/prisma/seed.ts)

### backend-nest/README.md

- Modified [`backend-nest/README.md`](../backend-nest/README.md)

### backend-nest/src

- Modified [`backend-nest/src/about-page/cbl/cbl.controller.ts`](../backend-nest/src/about-page/cbl/cbl.controller.ts)
- Modified [`backend-nest/src/about-page/cbl/cbl.service.ts`](../backend-nest/src/about-page/cbl/cbl.service.ts)
- Modified [`backend-nest/src/app.module.ts`](../backend-nest/src/app.module.ts)
- Added [`backend-nest/src/chapters/chapters.service.spec.ts`](../backend-nest/src/chapters/chapters.service.spec.ts)
- Modified [`backend-nest/src/chapters/chapters.service.ts`](../backend-nest/src/chapters/chapters.service.ts)
- Modified [`backend-nest/src/chapters/dto/create-chapter.dto.ts`](../backend-nest/src/chapters/dto/create-chapter.dto.ts)
- Modified [`backend-nest/src/cloudinary/cloudinary.service.ts`](../backend-nest/src/cloudinary/cloudinary.service.ts)
- Modified [`backend-nest/src/conventions/conventions.service.ts`](../backend-nest/src/conventions/conventions.service.ts)
- Added [`backend-nest/src/documents/documents.controller.ts`](../backend-nest/src/documents/documents.controller.ts)
- Added [`backend-nest/src/documents/documents.dto.ts`](../backend-nest/src/documents/documents.dto.ts)
- Added [`backend-nest/src/documents/documents.module.ts`](../backend-nest/src/documents/documents.module.ts)
- Added [`backend-nest/src/documents/documents.service.spec.ts`](../backend-nest/src/documents/documents.service.spec.ts)
- Added [`backend-nest/src/documents/documents.service.ts`](../backend-nest/src/documents/documents.service.ts)
- Modified [`backend-nest/src/messages/dto/create-message.dto.ts`](../backend-nest/src/messages/dto/create-message.dto.ts)
- Added [`backend-nest/src/messages/messages.controller.spec.ts`](../backend-nest/src/messages/messages.controller.spec.ts)
- Modified [`backend-nest/src/messages/messages.controller.ts`](../backend-nest/src/messages/messages.controller.ts)
- Added [`backend-nest/src/messages/messages.service.spec.ts`](../backend-nest/src/messages/messages.service.spec.ts)
- Modified [`backend-nest/src/messages/messages.service.ts`](../backend-nest/src/messages/messages.service.ts)
- Modified [`backend-nest/src/posts/dto/create-post.dto.ts`](../backend-nest/src/posts/dto/create-post.dto.ts)
- Modified [`backend-nest/src/posts/dto/update-post.dto.ts`](../backend-nest/src/posts/dto/update-post.dto.ts)
- Added [`backend-nest/src/posts/post-body.ts`](../backend-nest/src/posts/post-body.ts)
- Added [`backend-nest/src/posts/posts.controller.spec.ts`](../backend-nest/src/posts/posts.controller.spec.ts)
- Modified [`backend-nest/src/posts/posts.controller.ts`](../backend-nest/src/posts/posts.controller.ts)
- Added [`backend-nest/src/posts/posts.service.spec.ts`](../backend-nest/src/posts/posts.service.spec.ts)
- Modified [`backend-nest/src/posts/posts.service.ts`](../backend-nest/src/posts/posts.service.ts)
- Modified [`backend-nest/src/supabase/supabase.service.ts`](../backend-nest/src/supabase/supabase.service.ts)

### backend-nest/test

- Added [`backend-nest/test/admin-content.e2e-spec.ts`](../backend-nest/test/admin-content.e2e-spec.ts)
- Modified [`backend-nest/test/app.e2e-spec.ts`](../backend-nest/test/app.e2e-spec.ts)
- Modified [`backend-nest/test/chapters.e2e-spec.ts`](../backend-nest/test/chapters.e2e-spec.ts)
- Modified [`backend-nest/test/conventions.e2e-spec.ts`](../backend-nest/test/conventions.e2e-spec.ts)
- Added [`backend-nest/test/http-fixtures.ts`](../backend-nest/test/http-fixtures.ts)
- Modified [`backend-nest/test/jest-e2e.json`](../backend-nest/test/jest-e2e.json)
- Modified [`backend-nest/test/membership-applications.e2e-spec.ts`](../backend-nest/test/membership-applications.e2e-spec.ts)
- Modified [`backend-nest/test/notifications.e2e-spec.ts`](../backend-nest/test/notifications.e2e-spec.ts)
- Added [`backend-nest/test/setup-e2e.ts`](../backend-nest/test/setup-e2e.ts)

### frontend/app/(landing-page)

- Modified [`frontend/app/(landing-page)/(home)/home-page.css`](../frontend/app/%28landing-page%29/%28home%29/home-page.css)
- Modified [`frontend/app/(landing-page)/about/bir/page.tsx`](../frontend/app/%28landing-page%29/about/bir/page.tsx)
- Modified [`frontend/app/(landing-page)/about/cbl/page.tsx`](../frontend/app/%28landing-page%29/about/cbl/page.tsx)
- Modified [`frontend/app/(landing-page)/about/sec/page.tsx`](../frontend/app/%28landing-page%29/about/sec/page.tsx)
- Modified [`frontend/app/(landing-page)/components/Footer.tsx`](../frontend/app/%28landing-page%29/components/Footer.tsx)
- Modified [`frontend/app/(landing-page)/components/LandingAccessGate.tsx`](../frontend/app/%28landing-page%29/components/LandingAccessGate.tsx)
- Modified [`frontend/app/(landing-page)/components/Navbar.tsx`](../frontend/app/%28landing-page%29/components/Navbar.tsx)
- Modified [`frontend/app/(landing-page)/library/library.css`](../frontend/app/%28landing-page%29/library/library.css)
- Modified [`frontend/app/(landing-page)/library/page.tsx`](../frontend/app/%28landing-page%29/library/page.tsx)
- Modified [`frontend/app/(landing-page)/news/[slug]/news-slug.css`](../frontend/app/%28landing-page%29/news/%5Bslug%5D/news-slug.css)
- Modified [`frontend/app/(landing-page)/news/[slug]/page.tsx`](../frontend/app/%28landing-page%29/news/%5Bslug%5D/page.tsx)
- Modified [`frontend/app/(landing-page)/news/news.css`](../frontend/app/%28landing-page%29/news/news.css)
- Modified [`frontend/app/(landing-page)/news/page.tsx`](../frontend/app/%28landing-page%29/news/page.tsx)
- Modified [`frontend/app/(landing-page)/page.tsx`](../frontend/app/%28landing-page%29/page.tsx)

### frontend/app/admin-dashboard

- Modified [`frontend/app/admin-dashboard/about-page/bir-certification/components/BirCertificationForm.tsx`](../frontend/app/admin-dashboard/about-page/bir-certification/components/BirCertificationForm.tsx)
- Modified [`frontend/app/admin-dashboard/about-page/bir-certification/components/BirCertificationModal.tsx`](../frontend/app/admin-dashboard/about-page/bir-certification/components/BirCertificationModal.tsx)
- Modified [`frontend/app/admin-dashboard/about-page/bir-certification/page.tsx`](../frontend/app/admin-dashboard/about-page/bir-certification/page.tsx)
- Modified [`frontend/app/admin-dashboard/about-page/cbl-information/page.tsx`](../frontend/app/admin-dashboard/about-page/cbl-information/page.tsx)
- Modified [`frontend/app/admin-dashboard/about-page/logo-description/page.tsx`](../frontend/app/admin-dashboard/about-page/logo-description/page.tsx)
- Modified [`frontend/app/admin-dashboard/about-page/national-officers/page.tsx`](../frontend/app/admin-dashboard/about-page/national-officers/page.tsx)
- Modified [`frontend/app/admin-dashboard/about-page/page.tsx`](../frontend/app/admin-dashboard/about-page/page.tsx)
- Modified [`frontend/app/admin-dashboard/about-page/sec-registrations/components/SecRegistrationForm.tsx`](../frontend/app/admin-dashboard/about-page/sec-registrations/components/SecRegistrationForm.tsx)
- Modified [`frontend/app/admin-dashboard/about-page/sec-registrations/components/SecRegistrationModal.tsx`](../frontend/app/admin-dashboard/about-page/sec-registrations/components/SecRegistrationModal.tsx)
- Modified [`frontend/app/admin-dashboard/about-page/sec-registrations/page.tsx`](../frontend/app/admin-dashboard/about-page/sec-registrations/page.tsx)
- Modified [`frontend/app/admin-dashboard/approve-post/page.tsx`](../frontend/app/admin-dashboard/approve-post/page.tsx)
- Modified [`frontend/app/admin-dashboard/archives/archive-data.ts`](../frontend/app/admin-dashboard/archives/archive-data.ts)
- Modified [`frontend/app/admin-dashboard/audit-log/audit-log.css`](../frontend/app/admin-dashboard/audit-log/audit-log.css)
- Added [`frontend/app/admin-dashboard/audit-log/EditPostDialog.tsx`](../frontend/app/admin-dashboard/audit-log/EditPostDialog.tsx)
- Modified [`frontend/app/admin-dashboard/audit-log/page.tsx`](../frontend/app/admin-dashboard/audit-log/page.tsx)
- Added [`frontend/app/admin-dashboard/audit-log/post-directory.ts`](../frontend/app/admin-dashboard/audit-log/post-directory.ts)
- Modified [`frontend/app/admin-dashboard/chapters/components/ChapterWizard.tsx`](../frontend/app/admin-dashboard/chapters/components/ChapterWizard.tsx)
- Modified [`frontend/app/admin-dashboard/chapters/components/OfficerModal.tsx`](../frontend/app/admin-dashboard/chapters/components/OfficerModal.tsx)
- Modified [`frontend/app/admin-dashboard/chapters/page.tsx`](../frontend/app/admin-dashboard/chapters/page.tsx)
- Added [`frontend/app/admin-dashboard/chapters/utils/chapter-export.ts`](../frontend/app/admin-dashboard/chapters/utils/chapter-export.ts)
- Modified [`frontend/app/admin-dashboard/components/AdminNotifications.tsx`](../frontend/app/admin-dashboard/components/AdminNotifications.tsx)
- Modified [`frontend/app/admin-dashboard/components/AdminSidebar.tsx`](../frontend/app/admin-dashboard/components/AdminSidebar.tsx)
- Modified [`frontend/app/admin-dashboard/components/AdminSidebarLayout.module.css`](../frontend/app/admin-dashboard/components/AdminSidebarLayout.module.css)
- Modified [`frontend/app/admin-dashboard/conventions/components/ConfirmDialog.tsx`](../frontend/app/admin-dashboard/conventions/components/ConfirmDialog.tsx)
- Modified [`frontend/app/admin-dashboard/conventions/components/ConventionWizard.tsx`](../frontend/app/admin-dashboard/conventions/components/ConventionWizard.tsx)
- Modified [`frontend/app/admin-dashboard/conventions/page.tsx`](../frontend/app/admin-dashboard/conventions/page.tsx)
- Modified [`frontend/app/admin-dashboard/create-new-post/page.tsx`](../frontend/app/admin-dashboard/create-new-post/page.tsx)
- Modified [`frontend/app/admin-dashboard/create-new-post/PostEditor.tsx`](../frontend/app/admin-dashboard/create-new-post/PostEditor.tsx)
- Modified [`frontend/app/admin-dashboard/documents/[slug]/documents.module.css`](../frontend/app/admin-dashboard/documents/%5Bslug%5D/documents.module.css)
- Removed `frontend/app/admin-dashboard/documents/document-library-state.ts`
- Modified [`frontend/app/admin-dashboard/documents/DocumentArchive.module.css`](../frontend/app/admin-dashboard/documents/DocumentArchive.module.css)
- Modified [`frontend/app/admin-dashboard/documents/DocumentArchive.tsx`](../frontend/app/admin-dashboard/documents/DocumentArchive.tsx)
- Modified [`frontend/app/admin-dashboard/documents/DocumentBulkUpload.tsx`](../frontend/app/admin-dashboard/documents/DocumentBulkUpload.tsx)
- Modified [`frontend/app/admin-dashboard/documents/DocumentLibrary.tsx`](../frontend/app/admin-dashboard/documents/DocumentLibrary.tsx)
- Added [`frontend/app/admin-dashboard/documents/DocumentMetadataForm.tsx`](../frontend/app/admin-dashboard/documents/DocumentMetadataForm.tsx)
- Added [`frontend/app/admin-dashboard/documents/draft-queue.ts`](../frontend/app/admin-dashboard/documents/draft-queue.ts)
- Modified [`frontend/app/admin-dashboard/documents/PublicationCover.tsx`](../frontend/app/admin-dashboard/documents/PublicationCover.tsx)
- Modified [`frontend/app/admin-dashboard/layout.tsx`](../frontend/app/admin-dashboard/layout.tsx)
- Modified [`frontend/app/admin-dashboard/lib/adminNotifications.ts`](../frontend/app/admin-dashboard/lib/adminNotifications.ts)
- Removed `frontend/app/admin-dashboard/lib/post-body.tsx`
- Modified [`frontend/app/admin-dashboard/manage-users/page.tsx`](../frontend/app/admin-dashboard/manage-users/page.tsx)
- Modified [`frontend/app/admin-dashboard/membership-applications/page.tsx`](../frontend/app/admin-dashboard/membership-applications/page.tsx)
- Modified [`frontend/app/admin-dashboard/national-officers/page.tsx`](../frontend/app/admin-dashboard/national-officers/page.tsx)
- Modified [`frontend/app/admin-dashboard/page.tsx`](../frontend/app/admin-dashboard/page.tsx)
- Modified [`frontend/app/admin-dashboard/recent-activity/page.tsx`](../frontend/app/admin-dashboard/recent-activity/page.tsx)
- Added [`frontend/app/admin-dashboard/view-messages/message-history.ts`](../frontend/app/admin-dashboard/view-messages/message-history.ts)
- Modified [`frontend/app/admin-dashboard/view-messages/page.tsx`](../frontend/app/admin-dashboard/view-messages/page.tsx)
- Modified [`frontend/app/admin-dashboard/view-messages/view-messages.css`](../frontend/app/admin-dashboard/view-messages/view-messages.css)

### frontend/app/lib

- Modified [`frontend/app/lib/acroform-helper.ts`](../frontend/app/lib/acroform-helper.ts)
- Modified [`frontend/app/lib/api-client.ts`](../frontend/app/lib/api-client.ts)
- Modified [`frontend/app/lib/chapters-api.ts`](../frontend/app/lib/chapters-api.ts)
- Added [`frontend/app/lib/documents-api.ts`](../frontend/app/lib/documents-api.ts)
- Modified [`frontend/app/lib/membership-api.ts`](../frontend/app/lib/membership-api.ts)
- Modified [`frontend/app/lib/membership-types.ts`](../frontend/app/lib/membership-types.ts)
- Added [`frontend/app/lib/messages-api.ts`](../frontend/app/lib/messages-api.ts)
- Added [`frontend/app/lib/post-body.tsx`](../frontend/app/lib/post-body.tsx)
- Added [`frontend/app/lib/public-post.ts`](../frontend/app/lib/public-post.ts)
- Added [`frontend/app/lib/use-document-library.ts`](../frontend/app/lib/use-document-library.ts)

### frontend/app/org-dashboard

- Modified [`frontend/app/org-dashboard/article-submission/page.tsx`](../frontend/app/org-dashboard/article-submission/page.tsx)
- Modified [`frontend/app/org-dashboard/create-post/page.tsx`](../frontend/app/org-dashboard/create-post/page.tsx)

### frontend/next.config.ts

- Modified [`frontend/next.config.ts`](../frontend/next.config.ts)

### frontend/test

- Added [`frontend/test/chapter-export.test.mjs`](../frontend/test/chapter-export.test.mjs)
- Added [`frontend/test/draft-queue.test.mjs`](../frontend/test/draft-queue.test.mjs)
- Added [`frontend/test/membership-pdf.test.mjs`](../frontend/test/membership-pdf.test.mjs)
- Added [`frontend/test/messages-page.test.mjs`](../frontend/test/messages-page.test.mjs)
- Added [`frontend/test/messages.test.mjs`](../frontend/test/messages.test.mjs)
- Added [`frontend/test/post-directory.test.mjs`](../frontend/test/post-directory.test.mjs)
- Added [`frontend/test/public-site-navigation.test.mjs`](../frontend/test/public-site-navigation.test.mjs)
