import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { mkdir } from "node:fs/promises";

await mkdir(".test-artifacts", { recursive: true });
const server = await createServer({
  server: { host: "127.0.0.1", port: 5381 },
  logLevel: "error",
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/src/arena.ts*", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      "engine.runRenderLoop(fn)",
      "window.stage = render",
    );
    await route.fulfill({ response, body });
  });
  await p.goto(server.resolvedUrls.local[0]);
  await p.waitForSelector("#boot", { state: "detached" });
  await p.evaluate(async () => {
    const { Battle, bosses } = await import("/src/battle.ts");
    const main = document.querySelector("main");
    main.classList.remove("home");
    document.querySelector("footer").hidden = true;
    document.querySelector("header").hidden = true;
    const frames = new Map();
    window.paint = (id, mode) => {
      const b = new Battle(0, [], id);
      main.dataset.boss = id;
      main.classList.toggle("reduced", mode === "still");
      const t = mode === "arrival" ? -1 : 9400;
      if (mode !== "full" && t >= 0) b.hp = 1000;
      if (mode === "finish") b.fire(0, 9000);
      b.advance(t);
      document.querySelector("#bossName").textContent = bosses[id].name;
      document.querySelector("#hp").textContent = b.hp + " / " + b.max;
      document.querySelector("#health").style.width =
        (b.hp / b.max) * 100 + "%";
      document.querySelector("#zone").style.width = 100000 / b.max + "%";
      document.querySelector("#hint").textContent =
        b.hp === 0
          ? "IMPACT"
          : b.hp === 1000
            ? "STEAL NOW · 1,000 HP"
            : "▼ 1,000 HP STEAL ZONE";
      window.stage(
        b,
        t,
        0,
        null,
        mode === "finish" ? 290 : 0,
        t < 0 ? 430 : undefined,
      );
      const sky = document.querySelector("#weather");
      const pixels = sky
        .getContext("2d")
        .getImageData(0, 0, sky.width, sky.height).data;
      const ref = frames.get(id);
      if (mode === "low" && !ref) frames.set(id, pixels);
      if (!ref) return 0;
      let delta = 0,
        changed = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const diff = Math.abs(pixels[i + 3] - ref[i + 3]);
        delta += diff;
        if (diff > 8) changed++;
      }
      return { mean: delta / (pixels.length / 4), changed };
    };
  });
  for (let id = 0; id < 6; id++) {
    const paint = (mode) =>
      p.evaluate(([id, mode]) => window.paint(id, mode), [id, mode]);
    const shot = (mode) =>
      p.screenshot({
        path: `.test-artifacts/arena-${id}-${mode}.jpg`,
        quality: 90,
      });
    await paint("arrival");
    await p.waitForTimeout(100);
    await paint("arrival");
    await shot("arrival");
    await paint("low");
    await shot("low");
    const calm = await paint("full");
    const fin = await paint("finish");
    await shot("finish");
    const seek = await paint("low");
    await paint("still");
    const restore = await paint("low");
    console.log({ id, calm, fin, seek, restore });
    assert.ok(calm.changed > 1000 && fin.changed > 1000);
    // Allow subpixel antialiasing differences between canvas rasterizers.
    assert.ok(
      seek.mean < 0.1 && restore.mean < 0.1,
      "Replay must restore the environment",
    );
    console.log("Arena", id, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
