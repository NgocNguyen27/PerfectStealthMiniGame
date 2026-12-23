import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

// Run after npm run build. Chrome CPU throttling does not emulate a weak GPU.
const rate = Number(process.argv[2] ?? 1);
const booth = process.argv[3] !== "standard";
const quality = process.argv[4] ?? "100";
assert.ok(["70", "85", "100"].includes(quality));
assert.ok(Number.isFinite(rate) && rate >= 1);
await mkdir(".test-artifacts", { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 5298 } });
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    let seed = 223;
    Math.random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  });
  await page.goto(
    server.resolvedUrls.local[0] + (booth ? "?booth=1" : "?booth=0"),
  );
  await page.waitForSelector("#boot", { state: "detached" });
  const bootMs = await page.evaluate(() => performance.now());
  assert.equal(await page.locator("#moderator").count(), 1);
  assert.equal(
    await page.locator(".mode").first().getAttribute("id"),
    booth ? "hill" : "solo",
  );
  await page.click("#settingsOpen");
  await page.selectOption("#quality", quality);
  await page.click("#settingsClose");
  await page.click("#duel");
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate });
  await page.evaluate(() => {
    const main = document.querySelector("main");
    const hp = document.getElementById("hp");
    const call = document.getElementById("call");
    const countdown = document.getElementById("countdown");
    const blue = document.getElementById("blue");
    const events = [];
    const frames = [];
    const longTasks = [];
    const tasks = new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        longTasks.push({ start: entry.startTime, duration: entry.duration });
    });
    tasks.observe({ type: "longtask" });
    document.addEventListener(
      "click",
      () => {
        events.push({ t: performance.now(), start: true });
      },
      { capture: true, once: true },
    );
    let prev;
    let id;
    function sample(t) {
      if (prev !== undefined) frames.push({ t, gap: t - prev });
      prev = t;
      id = requestAnimationFrame(sample);
    }
    id = requestAnimationFrame(sample);
    window.addEventListener("keydown", (e) =>
      events.push({ t: performance.now(), key: e.code }),
    );
    let state;
    const observer = new MutationObserver(() => {
      const beat = countdown.textContent;
      const next = [
        main.className,
        hp.textContent,
        call.textContent,
        beat,
        blue.dataset.skill,
      ].join(" ");
      if (next !== state)
        events.push({
          t: performance.now(),
          state: next,
          beat,
          skill: blue.dataset.skill,
        });
      state = next;
    });
    observer.observe(main, { attributes: true, attributeFilter: ["class"] });
    observer.observe(blue, {
      attributes: true,
      attributeFilter: ["data-skill"],
    });
    for (const node of [hp, call, countdown])
      observer.observe(node, { childList: true });
    window.finishSample = () => {
      observer.disconnect();
      cancelAnimationFrame(id);
      tasks.disconnect();
      return { frames, events, longTasks };
    };
  });
  await page.getByText("Start match", { exact: true }).click();
  await page.waitForTimeout(4800);
  await page.keyboard.press("a");
  await page.waitForTimeout(7600);
  const data = await page.evaluate(() => window.finishSample());
  const start = data.events.find((e) => e.start)?.t;
  const go = data.events.find((e) => e.beat === "GO!")?.t;
  const press = data.events.find((e) => e.key === "KeyA")?.t;
  const cast = data.events.find((e) => e.skill === "cast")?.t;
  const gaps = data.frames
    .filter((f) => f.t >= start)
    .map((f) => f.gap)
    .sort((a, b) => a - b);
  const intro = data.frames.filter((f) => f.t >= start && f.t - f.gap < go);
  const live = data.frames
    .filter((f) => f.t - f.gap >= go)
    .map((f) => f.gap)
    .sort((a, b) => a - b);
  const summary = {
    quality,
    rate,
    booth,
    bootMs,
    countdownMs: go - start,
    introMax: Math.max(...intro.map((f) => f.gap)),
    liveMax: live.at(-1),
    liveP95: live[Math.floor(live.length * 0.95)],
    keyToHudMs: cast - press,
    samples: gaps.length,
    p50: gaps[Math.floor(gaps.length * 0.5)],
    p95: gaps[Math.floor(gaps.length * 0.95)],
    over50: gaps.filter((gap) => gap > 50).length,
    max: gaps.at(-1),
    errors,
  };
  const path = ".test-artifacts/frames-" + rate + "x-" + Date.now() + ".json";
  await writeFile(path, JSON.stringify({ summary, ...data }, null, 2));
  console.log(path, summary);
  assert.ok(
    Number.isFinite(summary.keyToHudMs),
    "No accepted A input in sample",
  );
  assert.ok(Number.isFinite(summary.countdownMs), "Countdown never reached GO");
  assert.deepEqual(errors, []);
  assert.ok(
    data.events.some((e) =>
      e.state?.includes(booth ? "9,000 / 9,000" : "6,000 / 6,000"),
    ),
  );
  assert.ok(!data.events.some((e) => e.state?.includes("Paused")));
} finally {
  await browser?.close();
  server.httpServer.close();
}
