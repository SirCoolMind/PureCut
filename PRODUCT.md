# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Anyone, on a phone or a PC, who wants the background removed from their photos and does not want those photos uploaded anywhere. Many are on phones, where a ZIP of results is a dead end, so results must be viewable and savable in the page itself.

## Product Purpose
PureCut removes image backgrounds in the browser: one photo at a time in a studio with manual refinement tools, or several at once in a batch. Success is a clean cutout the user can save, without sending data to a server.

## Positioning
Everything runs on the user's device (Transformers.js on WebGPU or WASM). No photo is uploaded, and once installed as a PWA with a model downloaded, it works offline.

## Capabilities and Constraints
- Single-image studio: model choice, tuning presets and sliders, brush, lasso, rectangle, magic wand, subject detection, backdrop preview, custom background, PNG/JPG export.
- Batch: several photos processed in sequence with the selected model and current tuning; the results download as one ZIP, and each PNG can also be saved on its own.
- Installable PWA with offline use after the first visit.
- Processing speed depends on the user's hardware.
- Vue 3 + Vite, client-side only. App.vue has a 600-line budget and other files 800 lines (`npm run context:check`).

## Brand Commitments
Name: PureCut (by SirCoolMind). The existing dark slate interface with an indigo accent (`#6366f1`) is the incumbent visual system.

## Evidence on Hand
Sample and showcase photos with per-model results in `public/` (`giselle-*`, `winter-*`, `Example1.jpg`). No testimonials, user counts or benchmarks exist; do not invent them.

## Product Principles
- Private by construction: photos never leave the device. The only thing sent is feedback the user chooses to write, and the form says what is included.
- Results must be usable where they are made: viewable and savable on a phone without extra tools.
- One studio, one way of working: batch and studio share models, tuning and visual language.
- Be honest about cost: model downloads and processing speed depend on the device, and the UI says so.
