# 20: Conduct final accessibility and device verification

**Status:** ready-for-agent

**Priority:** Release verification

**What to build:** A release reviewer can see which public and admin tasks work on real phones, with a keyboard, with a screen reader and at 200% zoom.

**Blocked by:** 09 — Improve Messages layout at small viewport heights · 10 — Improve public readability and interaction targets · 11 — Improve admin table and form accessibility · 12 — Improve route transitions and scroll restoration · 13 — Simplify existing Regional Chapter edits · 14 — Organize public mobile navigation · 15 — Improve admin mobile sidebar discoverability

## Acceptance criteria

- [ ] Record staging build, physical phone models, operating systems, browsers, assistive technology and tested widths. Include the original 1024 × 576 and approximately 520 px checks separately from physical device runs.
- [ ] On real phones, open lower public and admin menu entries, use Back, browse a card, select a table action, reply to a thread and review a chapter edit. Record touch issues, scrolling and on-screen keyboard obstruction.
- [ ] Repeat representative tasks by keyboard and screen reader and at 200% zoom. Check focus order and return, headings, accessible names, announcements, validation, text clipping and non-color status cues.
- [ ] Attach measured contrast and target sizes for representative controls and labels. Record expected and actual outcomes, evidence, severity and reproduction steps per failure. Explicitly identify untested combinations and avoid a WCAG certification claim.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._
