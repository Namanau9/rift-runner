# Progress

Current milestone is a playable browser build. Release acceptance remains open.

- WebGL 2 skyline, responsive React menus, 120 Hz Rapier movement, grappling, sliding, wall runs, dash, shift, slow time and three equipped skill choices.
- Ordered gates, countdown, falls, rewinds, interactive echoes, style bonuses, results, chase and first-person replay, local personal records, memories, achievements and tint customization.
- Five themed city variants with 25 authored route sequences. Finale hazards include waves, moving lasers and drones. Daily seeds, practice, time attack, ghost race, hardcore, sector-based infinite mode and a local route editor are accessible.
- IndexedDB progress, record export and merge, cached offline build, optional FastAPI accounts, progress revisions, unverified runs, shared replay samples and migrations.

## Local checks

10 Vitest tests passed. The API integration test passed on SQLite. TypeScript, Prettier, production build and npm audit passed. The Chrome walkthrough started and paused a run, resumed, restarted, completed Awakening with keyboard events, watched a replay, retried, then loaded practice offline. Menu and gameplay captures are under docs. Only the first course has end-to-end completion evidence.

See [remaining work](ROADMAP.md) and [limitations](KNOWN_ISSUES.md).
GitHub Actions run 51087976570 passed both the web and API jobs on Ubuntu.
