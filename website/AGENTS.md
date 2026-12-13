# Prototype Instructions

## User-approved production direction

- Keep the owner's second header and footer design from [design QA](design-qa.md). Use the centered italic Astra wordmark, blue active view, live catalog count, four speed buttons and a draggable position scale. Default to English and keep the Chinese switch and explicit language links.
- Keep the warm paper background, staggered covers on a two-dimensional curved sheet and a full-screen viewer with neighboring previews. Preserve each original aspect ratio, with titles and credits outside the image. Preserve panning, pause, reduced motion and the searchable catalog.
- This is a showcase for every kind of GPT-6 Astra work, not only games. Render only real entries from the upstream catalog; never ship the mockup's example projects.
- Production is the [GitHub Pages project site](https://martindelophy.github.io/awesome-gpt-6-astra/). Keep all static assets and catalog URLs relative to the project directory. Leave custom domains and DNS unchanged.
- The Pages workflow publishes the repository's README catalog on updates to main. Run `npm run build:pages` in `website` to generate and verify the static site. Keep the five-minute client refresh and the live upstream API for server-backed builds.
- Keep the optional Sites-ready starter runtime intact; Vercel uses the Node handlers in `api/` and static files in `dist/client`.

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.
