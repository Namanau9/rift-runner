# RIFT//RUNNER

Race the deletion clock through rooftop gates. Shift into fracture reality for cyan decks. R starts a new timeline with a visible echo of your last attempt.

![Neon District](docs/menu.jpg)

## Play locally

Use Node 24 and a WebGL 2 browser. Guest mode runs without a server account.

```sh
cd apps/web
npm ci
npm run dev
```

Open http://localhost:5173 and select **Enter Simulation**. Hold W and jump at each orange takeoff stripe. Keep Space pressed until you clear the gap. Press Q before the cyan roof. Follow the gates in order to the lime finish. Practice removes the countdown. Escape opens the guide.

| Input | Action |
| --- | --- |
| WASD, mouse | Move and look |
| Alt, Shift | Walk, sprint |
| Tap Shift | Dash |
| Space | Jump, wall jump or assist a climb |
| C or Ctrl | Slide |
| Left mouse | Hold to grapple a diamond, release to let go |
| Right mouse | Spend limited slow time |
| E | Use the equipped ability |
| Q | Switch reality |
| R | Restart and keep up to three echoes |
| Tab | Show performance information during ordinary navigation |

On touch screens use landscape orientation, the left stick and right-side camera drag. On pad use the sticks, A to jump, B to slide, Y to shift and right bumper to grapple. A violet pad opens its associated gate when touched by you or an echo.

![First course](docs/play.jpg)

## Verify

In apps/web run npm run lint, npm test and npm run build. Run npm run preview, then in another terminal run npx playwright install chromium and npm run browser. For installed Chrome set BROWSER_CHANNEL to chrome. Screenshots go into test-results. Production builds precache the game for offline use after first load.

[API setup](API.md) · [Deployment](DEPLOYMENT.md) · [Current scope](PROGRESS.md) · [Known limitations](KNOWN_ISSUES.md) · [Mobile screenshot](docs/mobile.jpg)
