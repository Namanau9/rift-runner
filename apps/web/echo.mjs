import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage();
  p.on("pageerror", console.error);
  await p.goto("http://localhost:4173");
  await p.getByText("Game Modes").click();
  await p.getByRole("button", { name: "Echo Lab" }).click();
  await p.waitForSelector("#time");
  const out = await p.evaluate(async () => {
    const send = (code, down = true) =>
      window.dispatchEvent(
        new KeyboardEvent(down ? "keydown" : "keyup", { code }),
      );
    const wait = async (s) => {
      while (60 - Number(document.querySelector("#time").textContent) < s)
        await new Promise(requestAnimationFrame);
    };
    send("KeyR");
    await new Promise(requestAnimationFrame);
    send("KeyW");
    send("KeyA");
    await wait(0.5);
    send("KeyA", false);
    await wait(0.97);
    send("Space");
    await wait(1.64);
    send("Space", false);
    send("KeyW", false);
    await wait(3.5);
    const before = document.querySelector("#danger").textContent;
    send("KeyR");
    send("KeyW");
    await new Promise(requestAnimationFrame);
    await wait(0.8);
    send("Space");
    await wait(2.45);
    return [
      before,
      document.querySelector("#stats").textContent,
      document.querySelector("#danger").textContent,
    ];
  });
  console.log(out);
  assert.match(out[0], /Hold/);
  assert.match(out[1], /1 OF 3/);
} finally {
  await b.close();
}
