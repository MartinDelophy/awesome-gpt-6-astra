# Design QA — Astra gallery

final result: passed

## Reference and comparison

On 2026-12-13 we compared the owner's 1680 × 1050 gallery video against the GitHub Pages production build served under `/awesome-gpt-6-astra/`. The browser showed the video and the app side by side in two 1280 × 800 frames, scaled together. We repeated the comparison after adjustments and inspected the app alone at 1280 × 800, 390 × 844 and 320 × 568.

The first pass had a heavier foreground and darker distant images. We reduced projected image sizes slightly, varied the distance from the center and started fading the distant layers earlier. The repeat comparison showed a warm paper background, a handwritten wordmark, a red active tab, sharp unframed covers approaching from the center, a small title following the pointer and a two-line counter. A light text shadow keeps the navigation readable as covers pass underneath.

The showcase uses real Astra works in place of the reference photographs. Its four navigation items open the gallery, catalog, project information and submission form. Pause and language controls remain accessible on the left. The catalog has a separate responsive grid and shares the gallery's work dialog.

## Checks

- The opening frame showed 59 loaded covers at both 1280 × 800 and 390 × 844. No horizontal document overflow appeared at any tested width.
- Checked forward and reverse scrolling, dragging, hover titles, arrow keys, pause, return to the opening shot and the keyboard search shortcut. Clicking the wordmark while paused now resets the counter and composition. Tab navigation excludes offscreen frames and Escape closes a dialog and returns focus to its opener. Leaving an empty catalog search with Escape focuses the Astra wordmark.
- Checked the two languages, experiment filter, About and author search. The existing `?q=summerness` link opened the matching entry in the catalog. Its dialog displayed the full image, author, description, demo and project links.
- The build contained 185 entries. Tests cover both catalog variants, image hashes and sizes, relative asset paths, perspective, wrapping, fading and keyboard visibility.

Mobile checks used browser viewports. Physical device gestures and third-party demo availability were outside this visual check.
