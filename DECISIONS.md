# Decisions

- Use original procedural assets and synthesized sound to fit the initial download budget.
- Keep scene updates outside React and physics independent of the Three.js scene graph. Rapier handles collision queries and slide clearance.
- Use a compact route alphabet for campaign layouts, daily seeds and the local editor. A shared traversal kit makes individual courses easy to revise.
- Keep network actions explicit. Public leaderboard scores remain unverified even when replay velocity passes the basic check.
- Generate the offline asset list from Vite output. Removing Workbox reduced the dependency tree by 317 packages and cleared the development audit findings.
