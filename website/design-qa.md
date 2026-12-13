# Design QA — Astra gallery

final result: passed

## Source and rendered evidence

- On 2026-12-13 the maintainer chose the second header and footer mockup and requested English by default. The English artboard is `exec-e37a26fc-8b19-43c8-94cc-005963bfee84.png` in the design thread. The gallery and detail interaction reference is the 14-second Marrow clip, with the wall at 5.35 s and the viewer at 1.45 s.
- Implementation capture in the same thread at `/awesome-gpt-6-astra/` from the production Pages build, 1440 × 816 CSS pixels, 1440 × 816 screenshot at DPR 1. The local `/gallery-check.html` comparison fitted the 1665 × 944 artboard to that same rectangle. Both full views appeared side by side at half scale, followed by the two headers and two footers at full CSS size. The comparison page and artwork are local QA inputs, excluded from the site.
- Compared the English gallery at 2× with 185 items. The cover positions change as the visitor travels. The opening centers Starry Night Stroll. The mockup showed the wall after horizontal travel. The gallery and viewer were also compared with the clip at the same 1280 × 800 frame size, using actual community covers.

## Findings and fixes

- The earlier two-line footer pushed controls below the viewport at 320 × 568 in English. Replaced it with compact speed buttons, a native range control and desktop hints. At 320 × 568 both languages fit, including all four speeds, language, submission and catalog controls. The narrow header puts the logo above the two navigation groups.
- A scrolled catalog could show through the top of the work dialog. An opaque paper backdrop now covers that area when entering from the catalog.
- The top and bottom bars measure 64 and 80 CSS pixels at the target size. The central wordmark spans 360 pixels. The blue selection, speed underline and black labels sit on warm ivory. The four speed settings, thin scale and drag and click hints follow the same baseline and grouping as the mockup. The ruler tracks vertical movement, so its marker changes position.
- The transparent wordmark preserves the extended italic lettering and blue mark. Bold Arial with Helvetica and CJK fallbacks keeps navigation and controls on one line. Phosphor supplies the icons. Small differences in icon curves and type weight remain. Portrait crops, staggered columns and soft edges preserve the central artwork. Detail view shows adjacent works and a slanted paper label. The expanded view shows the full image and description.
- English navigation, metadata, category names, details and About text are present on first visit. The language button switches the interface and persists an explicit choice. Creator titles retain their source spelling.

## Checks

- Checked desktop, 960, 844 × 390, 761, 651, 568 × 320, 390 × 844 and 320 × 568 browser viewports. Physical touchscreens were not tested.
- Verified gallery dragging, wheel travel, pause, 3× persistence after reload, returning to 2×, slider dragging and keyboard adjustment, reset, previous and next, full image, credits and Escape.
- Checked the catalog and the summerness search link in both languages. Single-result navigation omits previous and next. The standalone gallery and catalog produced no console errors. A MutationObserver error seen in the local multi-frame comparison tab did not recur in the standalone build.
- No remaining blocking visual differences. Third-party demos were outside this interface check.
