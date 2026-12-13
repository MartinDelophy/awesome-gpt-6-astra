# Prototype Instructions

## User-approved production direction

- Follow the owner's gallery video reference. Use a warm off-white full-screen perspective gallery with unframed images, a signature wordmark, compact slash navigation, a red active tab and a live frame counter. Scrolling or dragging moves through the works. Keep search and filters available in the catalog view.
- This is a showcase for every kind of GPT-6 Astra work, not only games. Render only real entries from the upstream catalog; never ship the mockup's example projects.
- Production is the [GitHub Pages project site](https://martindelophy.github.io/awesome-gpt-6-astra/). Keep all static assets and catalog URLs relative to the project directory. Leave custom domains and DNS unchanged.
- The Pages workflow publishes the repository's README catalog on updates to main. Run `npm run build:pages` in `website` to generate and verify the static site. Keep the five-minute client refresh and the live upstream API for server-backed builds.
- Keep the optional Sites-ready starter runtime intact; Vercel uses the Node handlers in `api/` and static files in `dist/client`.

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.
