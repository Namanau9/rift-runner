# Architecture

The Vite entry mounts React menus backed by Zustand. Input events and pad polling feed a shared set of action codes. The frame callback in game.ts consumes a fixed 1/120 second accumulator. Rapier sweeps a kinematic capsule against active boxes. Routes describe centered boxes, ordered gates, and optional pads. Player positions refer to the feet.

stage.ts owns Three.js objects for a single course. city.ts batches buildings and cars, draws texture atlases and runs sky and rain shaders. threats.ts updates encounters. World disposal releases physics and scene resources on course changes. Retry reuses the current scene.

The active clock pauses outside Play. Slow time scales character physics, while countdown and hazards keep running. Frame deltas are capped at 250 ms. A track records 12 floats per sample at approximately 30 Hz. Position and view angles interpolate. Each sample also stores elapsed time, dimension, gate index, velocity and slide/grapple flags. Results can play back the current track. IndexedDB stores the best local campaign track for each course. Shared challenges transmit only position samples.

The API is optional. Session tokens live in memory. Cloud progress has a revision counter. Merge combines progression, memories and fastest times. Upload writes the local snapshot. The production service worker caches a build-specific list of static files and ignores API calls.
