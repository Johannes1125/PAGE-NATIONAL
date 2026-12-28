# High priority verification, 21 December 2026

Chrome ran against local production builds of Next.js and Nest with a disposable PostgreSQL database. The only shared data checks for these tickets were reads. All edits, replies, simulated failures and uploads used local fixtures.

## Chapters, 05 and 06

The [review record](chapter-review.md) lists each stored identity and the failed image checks. The three public entries remain unchanged pending content-owner review. Public pages show the stored island group and actual officer count. A record creation date cannot establish when a chapter was founded.

- All three directory links opened the expected slug, title and region. Names and regions remain visible outside the decorative cover. The editor announces preview status.
- With a simulated 403, each image was requested once across the directory, viewport changes and three detail visits within one page session. No broken images remained. Covers stayed 190 CSS pixels high at 1024 × 576, 520 × 760 and 512 × 288. A 404 also fell back. Unit tests cover absent and malformed sources.
- The editor showed the failed preview, accepted a simulated upload, selected the replacement as cover and saved through the local API. Admin and guest reloads displayed the replacement. Status and publication date stayed unchanged. The HTTP tests also checked ordinary edits to published, draft and archived chapters and guest access restrictions.
- The original storage host failed DNS lookup. Approved replacement files and a staging guest check remain outstanding. The requested interim behavior is the PAGE fallback.

## History, 07

The shared snapshot had six entries in section JSON and 22 active historical records with zero archived. Both screens now read the active record total. The timeline reports search matches separately.

With 22 active local records, two archived and ten visible per page, both screens showed 22, then 23 after creation, 22 after archiving and 23 after restoration. Each result survived reload. Searching for one milestone left the total intact. A forced 503 offered retry on both screens without displaying zero. Retry returned 23. A successful empty response showed zero.

## Messages, 08 and 09

The payment thread opened with “Re: Payment Verification Issue”. A second thread with repeated prefixes opened with “Re: Annual Meeting”. The missing-subject fallback is “Re: (No subject)”. Subject, text and file stayed with the original conversation through thread and filter changes. Regression tests cover late history and failed sends. A forced failure retained the draft. One retry saved one reply for the original recipient and left the second thread unchanged after reload.

At 1024 × 576 the fixture had 40 messages and two-digit filter counts. Compare [before](evidence/before-messages.png) and [after](evidence/after-messages.png). The following positions are measured from the top of the viewport in CSS pixels.

| Element | Before | After |
| --- | ---: | ---: |
| Subject | 586–612 | 475–508 |
| Message | 618–657 | 514–553 |
| Send | 601–641 | 492–536 |
| Filter area height | 182 | 132 |

The history scrolls independently in a 200 px panel. Filters wrap as whole buttons. At 520 × 760, 375 × 667 and 512 × 288, Back, attachment removal and error recovery remained reachable. Tab moved through the filters, conversations, history, subject, message, attachment and Send with visible focus.

## Public and admin readability, 10 and 11

The table compares computed CSS pixels and contrast against solid backgrounds at 1024 × 576. Each cell gives the baseline followed by the updated value. Ratios describe the named sample or the lowest measured text contrast in the section. Decorative icons, initials and text printed on miniature book covers are excluded from label sizes.

| Area | Text size | Contrast ratio | Control dimensions |
| --- | --- | --- | --- |
| Home | Section label 12 → 14, date 13 → 14 | Date 4.02 → 7.53 | View all news 117 × 22 → 118 × 44 |
| Navigation | National badge 10 → 14 | Badge 3.25 → 6.70 | Toggle menu 40 × 40 → 44 × 44 |
| News | Badge 9 → 14, date 11 → 14 | Date 4.02 → 7.53 | Read more 85 × 18 → 100 × 44 |
| Events | Badge 10 → 14, date 11 → 14 | Date 4.02 → 7.53 | View details 95 × 18 → 111 × 44 |
| Chapters | Region 10 → 14, metadata 12.5 → 14 | Metadata 7.53 → 7.53 | View chapter 119 × 21 → 121 × 44 |
| Membership | Dues note 12 → 14 | Note 3.86 → 7.23, section minimum 2.35 → 7.09 | First tab 128 × 42 → 134 × 44 |
| Approval queue | Metadata 12 → 14, count 13 | 5.61 → 5.61 | Refresh 44 × 44 → 44 × 44 |
| Post directory | Labels 14 → 14 | 4.83 → 6.39 | Pagination 36 × 36 → 36 × 36 |
| Applications | Labels 14 → 14 | 6.51 → 6.51 | Review 64 × 56 → 62 × 56 |
| Users | Statistic labels 10 → 14, footer 13 | 5.64 → 5.64 | Search input 367 × 21 → 367 × 24 |
| Documents | File type 11 → 14 | 5.66 → 5.66 | Select 17 × 17 → 24 × 24 |
| Post editor | Word count 13 → 14 | 5.64 → 5.64 | Bold 32 × 32 → 32 × 32 |
| Messages | Filter count 9.5 → 12 | 3.06 → 5.68 | Search input 211 × 21 → 174 × 24 |

On white, sampled public field borders and focus outlines measured 4.76 and 8.65 to 1. Admin samples measured 3.88 and 7.83 to 1. Scoped axe checks reported no remaining violations for the selected contrast, target size, names, labels, table markup, nested controls and scrollable focus rules. Gradients and images were excluded from computed solid-color ratios.

- At 1024 × 576, 520 × 760 and 512 × 288, keyboard navigation opened News, event and chapter details and membership application. Escape closed the menu. Desktop dropdown order and focus return also passed at 1440 × 900. Home event links use Manila dates.
- Admin searches found the intended post and user. The account dialog closed on Escape. Saving an invalid draft focused the title with an associated error that cleared after correction. The document list exposed named selection and detail controls. No root horizontal overflow appeared in the tested views.
- Chrome exposed five Post directory column headers, seven user headers and six application headers at all three widths. Guidepup's virtual screen reader read the card links, record actions, form labels, required state and title error. These were automated checks. A 512 × 288 CSS viewport models 200% reflow on a 1024 × 576 display. Native screen reader and browser zoom controls were not tested.

Both production builds passed. The automated suites passed 57 frontend tests, 164 backend unit tests and 69 HTTP tests. Broader lint checks still report findings in the historical-records test, convention and membership application code and chapter wizard.
