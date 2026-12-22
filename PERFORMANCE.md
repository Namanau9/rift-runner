# Performance

Local headless Chrome at 1280 × 720 recorded 730 animation callbacks over 12.133 wall seconds during a 12.12 second Awakening run, approximately 60 callbacks per second. This single run includes automated controls and adaptive resolution. It does not establish device or GPU targets. Touch emulation used 844 × 390.

Vite reported approximately 1.89 MB of gzipped JavaScript. Rapier dominates at 1.67 MB. The renderer and physics bundles exceed Vite's 500 kB uncompressed warning threshold. The build separates these bundles for caching.

Reproduce with the production walkthrough in README. The test prints callback count, run time and wall time. Auto resolution samples smoothed frame rate every three seconds, stepping down under 43 FPS or up above 57 FPS. Manual presets change pixel ratio. Still needed are percentile frame times, sustained phone tests, GPU memory and long-run profiling.
