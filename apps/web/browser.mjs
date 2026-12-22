import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 844, height: 390 }
        : { width: 1280, height: 720 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(process.env.URL || "http://localhost:4173");
    await p.getByText("Enter Simulation").first().waitFor({ timeout: 10000 });
    await p.evaluate(() => document.fonts.ready);
    const snap = (name) =>
      p.screenshot({ path: "test-results/" + name + ".jpg" });
    await snap(mobile ? "mobile-menu" : "menu");
    if (!mobile && process.env.LOCAL_API_TEST) {
      await p.getByText("Leaderboards", { exact: true }).click();
      await p.getByPlaceholder("Username").fill("test" + Date.now());
      await p.getByPlaceholder("Password").fill("local-test-" + Date.now());
      await p.getByRole("button", { name: "register" }).click();
      await p.getByText("Signed in", { exact: true }).waitFor();
      await p.getByText("Upload progress").click();
      await p.getByText("Saved", { exact: true }).waitFor();
      await p.getByText("Merge records").click();
      await p.getByText("Merged", { exact: true }).waitFor();
      await p.getByText("Main menu").click();
      await p.getByText("Game Modes").click();
      await p.getByText("Level Editor").click();
      await p.getByPlaceholder("Course name").fill("Test course");
      await p.getByText("Save named copy").click();
      await p.getByText("Publish to community").click();
      await p
        .getByText("Published", { exact: true })
        .waitFor({ timeout: 4000 });
      await p.getByText("Unpublish", { exact: true }).click();
      await p.getByText("Confirm removal").click();
      await p.getByText("No more courses").waitFor({ timeout: 4000 });
      await p.getByText("Main menu", { exact: false }).click();
    }
    await p.getByText("Enter Simulation").first().click();
    await p.waitForSelector("#time");
    await p.waitForTimeout(1050);
    await snap(mobile ? "mobile" : "play");
    if (!mobile) {
      await p.keyboard.press("Escape");
      await p.getByText("Resume").click();
      await p.keyboard.press("r");
      await p.waitForFunction(() =>
        document.querySelector("#stats")?.textContent.includes("LOOP 2"),
      );
      const start = Date.now();
      const result = await p.evaluate(async () => {
        const events = (code, down) =>
          window.dispatchEvent(
            new KeyboardEvent(down ? "keydown" : "keyup", { code }),
          );
        events("KeyW", true);
        let frames = 0,
          last = false,
          q = false;
        while (document.querySelector("#stats") && frames < 1200) {
          await new Promise(requestAnimationFrame);
          frames++;
          const hint = document.querySelector("#hint")?.textContent || "";
          if (!q && hint.includes("Shift")) {
            events("KeyQ", true);
            events("KeyQ", false);
            q = true;
          }
          const jump =
            hint.includes("Jump now") || hint.includes("Shift and jump");
          if (jump && !last) {
            events("Space", true);
            setTimeout(() => events("Space", false), 520);
          }
          last = jump;
          if (document.querySelector("#stats")?.textContent.includes("LOOP 3"))
            break;
        }
        events("KeyW", false);
        return [frames, document.body.innerText.slice(0, 200)];
      });
      console.log(result, Date.now() - start, "ms");
      if (process.env.LOCAL_API_TEST) {
        p.on("response", async (r) => {
          if (r.status() >= 400)
            console.log(r.status(), (await r.text()).slice(0, 300));
        });
        await p.getByText("Share unverified").click();
        await p
          .getByText("Submitted", { exact: true })
          .waitFor({ timeout: 4000 });
      }
      await p.getByText("Watch replay").click({ timeout: 3000 });
      await p.waitForSelector("#seek");
      await p.getByText("Exit", { exact: true }).click();
      await p.getByText("Retry").click();
      await p.waitForSelector("#time");
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.context().setOffline(true);
      await p.reload();
      await p.getByText("Game Modes").click();
      await p.getByText("Practice", { exact: true }).click();
      await p.waitForSelector("#time");
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
