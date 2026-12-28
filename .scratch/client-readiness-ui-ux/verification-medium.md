# Medium priority verification, 21 December 2026

The local production builds of Next.js and Nest passed. Automated tests passed across 74 frontend tests, 166 backend unit tests and 71 backend HTTP tests. Scoped lint and whitespace checks passed. All database writes used disposable local PostgreSQL databases. The storage adapter served a local PDF for browser checks. Shared chapter records and storage were untouched.

## 12. Route transitions and reading position

At 1024 × 576, the public and admin chapter directories stayed visible at their original positions while Chrome held the destination responses. The live status showed “Loading page…” on first activation. Repeating Enter produced one router push per destination. After the response, the heading was in view and the status cleared.

| Starting list | Before leaving | Detail page | After Back with a delayed list request |
| --- | ---: | ---: | ---: |
| Public Regional Chapters | 5,307 px | 0 px | 5,307 px |
| Admin Regional Chapters | 1,845 px | 0 px | 1,845 px |

Choosing the Document Library or Approve posts during the delay superseded the old request. Releasing the older response left the newer page in place. Two taps on the same News link started one transition. A forced 503 on the article read cleared the pending indicator and offered Try again. Enter recovered the article. The Membership Requirements anchor reached its section below the fixed header at each phone width.

The regression tests cover duplicate activation, cancellation, choosing another route, anchors, list growth and stopping restoration on user input. Browsers without per-entry navigation keys use the path and query as the fallback key. Two visits to the same URL can share a position in those browsers.

## 13. Regional Chapter edits

Chrome opened Overview directly and reviewed only the updated value alongside the current publication status. A blank overview identified the section. Cancel sent no update. A forced save failure retained the edit and retry succeeded. Ordinary saves sent only the edited field. Reload confirmed the change and retained images, documents, officer records, activities, announcements, title and mission.

| Test | Stored outcome | Guest listing and direct link |
| --- | --- | --- |
| Edit a Draft Chapter | Draft, no publication date | Hidden, 404 |
| Edit a Published Chapter | Published, original date | Listed, 200 |
| Edit an Archived Chapter | Archived, original date retained | Hidden, 404 |
| Unpublish after opening the editor, then save | Draft, no publication date | Hidden, 404 |
| Save & Publish fails while replacing the cover | Original draft, content and cover intact | Hidden, 404 |
| Explicit Save & Publish of an archived entry | Published with the edit and a new date | Listed, 200 |

The HTTP suite exercised two different admin accounts for the intervening unpublish. The rollback test forced a database write error while replacing the cover and compared the full record before and after. No shared records were used.

## 14 and 15. Public navigation and admin sidebar

The desktop comparison used the same guest and admin fixtures at 1440 × 900. Counts are unique destinations, including the published test chapters. The narrow comparisons expanded the groups and included the admin footer link.

| Chrome viewport | Public destinations | Admin destinations | Keyboard and simulated touch |
| --- | ---: | ---: | --- |
| 520 × 576 | 63 of 63 | 16 of 16 | Passed |
| 375 × 490 | 63 of 63 | 16 of 16 | Passed |
| 320 × 400 | 63 of 63 | 16 of 16 | Passed |

The link inventory was also compared at 490 px high at all three widths. Public groups announced expansion and exposed the current destination. The overflow hint disappeared at the bottom. Tab reached Contact. Selecting National Conventions closed the panel and opened the matching heading. Escape returned focus to the toggle, and the page scrolled after dismissal.

In the admin drawer, More below changed to More above. Tab reached View public site without a fixed control obscuring focus. Selecting System Archives focused the new heading. Reopening revealed the selected link. The Documents group reopened expanded with Document archive marked current. Keyboard and tap checks reached the last link.

## 16. Document Library

Chrome and Guidepup’s virtual screen reader checked the public status region at 520 px. A delayed read and a 503 produced distinct loading and unavailable messages without cards, pagination or stale counts. Keyboard retry kept the search, Report type and oldest-first sort, returning ten matches. Clear filters returned focus to search, restored the default type and sort and showed 20 publications on page one. The frontend tests also exercise clearing filters after paging.

Enter opened the named PDF link in a new tab. The local endpoint served a PDF. The backend tests excluded drafts and archives from the public list and returned 404 for their file URLs. A successful empty response offered Contact PAGE National, which opened Contact Us.

## Scope of verification

The phone checks used desktop Chrome with small viewports and emulated touch. Accessibility checks used Chrome’s accessibility tree, keyboard interaction and a virtual reader. Physical phones, native screen readers and live file storage remain unverified. No deployment was performed.
