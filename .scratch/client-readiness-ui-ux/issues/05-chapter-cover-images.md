# 05: Repair Regional Chapter cover images

**Status:** needs-info

**Priority:** High

**What to build:** Visitors see a usable cover or a PAGE-branded fallback for every Published Chapter. Admins can verify a replacement cover before relying on it.

**Blocked by:** Approved covers and staging access for final verification.

## Acceptance criteria

- [x] Recheck all three reported covers and trace missing assets, inaccessible URLs or rendering failures from the admin record to the public page. Record the cause for each affected chapter.
- [ ] Repair recoverable references or replace assets with approved covers. Verify a saved cover survives reload and is delivered to a guest on staging.
- [x] Test absent, broken and inaccessible images. A stable branded fallback replaces the broken-image icon without obscuring chapter names, exposing raw alt text or repeatedly fetching a failed asset.
- [x] Verify meaningful accessible image treatment and stable layout at 1024 × 576 and around 520 px. Saving a replacement preserves publication status and the Chapter Publication Date.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._

## Comments

21 December 2026. All three covers failed DNS resolution. The PAGE fallback and replacement flow passed locally. Approved assets and guest delivery on staging remain pending per the requested local scope. See the [cover diagnosis](../chapter-review.md) and [verification results](../verification-high.md).
