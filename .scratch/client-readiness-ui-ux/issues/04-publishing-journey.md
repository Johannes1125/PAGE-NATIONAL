# 04: Verify the complete publishing journey

**Status:** ready-for-agent

**Priority:** Critical

**What to build:** An author, reviewer and anonymous reader can follow the same post from draft through review to publication on staging.

**Blocked by:** 01 — Restore public News loading and recovery · 02 — Restore Approve posts queue · 03 — Restore Post directory

## Acceptance criteria

- [ ] Use isolated staging accounts and a uniquely named test post. Record the build and evidence for each transition across creation, Approve posts, Post directory and public News.
- [ ] Save and reopen a draft, edit it and submit it. Decline it with feedback, correct it and resubmit. Verify private states stay inaccessible to guests in the feed and by direct link.
- [ ] Approve the revision and verify its actual publication state. Check the published title, body, image and supporting file in the directory, anonymous feed and article detail after refresh.
- [ ] Exercise invalid content and an interrupted submission or upload. Verify actionable feedback, retained work and a successful retry without duplicate posts or partial publication.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._
