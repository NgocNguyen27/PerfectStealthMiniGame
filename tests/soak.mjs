// Continuous production rendering in an isolated browser. No real player data.
import { chromium } from "playwright-core";
import { preview } from "vite";
import { appendFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const minutes = Number(process.argv[2] ?? 30);
assert.ok(Number.isFinite(minutes) && minutes > 0);
mkdirSync(".test-artifacts", { recursive: true });
const file = ".test-artifacts/soak-" + Date.now() + ".jsonl";
console.log(file);
const log = (data) =>
  appendFileSync(file, JSON.stringify({ at: Date.now(), ...data }) + "\n");
const server = await preview({
  preview: { host: "127.0.0.1", port: 5399, strictPort: true },
});
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  const error = (e) => {
    errors.push(String(e));
    log({ error: String(e) });
  };
  p.on("pageerror", error);
  p.on("crash", () => error("crash"));
  const client = await p.context().newCDPSession(p);
  await client.send("Performance.enable");
  await p.goto(server.resolvedUrls.local[0] + "?booth=1");
  await p.waitForSelector("#boot", { state: "detached" });
  await p.exposeFunction("lost", () => error("context lost"));
  await p.evaluate(() => {
    document
      .querySelector("#arena")
      .addEventListener("webglcontextlost", window.lost);
    let count = 0,
      max = 0,
      prev;
    requestAnimationFrame(function frame(t) {
      if (prev) max = Math.max(max, t - prev);
      prev = t;
      count++;
      requestAnimationFrame(frame);
    });
    window.report = () => {
      const data = {
        count,
        max,
        boss: document.querySelector("#bossName").textContent,
        phase: document.querySelector("main").className,
        hp: document.querySelector("#hp").textContent,
        board: document.querySelector("#demoMode")?.textContent,
      };
      count = max = 0;
      return data;
    };
  });
  await p.click("#watch");
  const start = Date.now(),
    end = start + minutes * 60000;
  const bosses = new Set();
  while (Date.now() < end) {
    await p.waitForTimeout(Math.min(10000, end - Date.now()));
    const report = await p.evaluate(() => window.report());
    bosses.add(report.boss);
    const { metrics } = await client.send("Performance.getMetrics");
    const stats = Object.fromEntries(
      metrics
        .filter((m) =>
          [
            "JSHeapUsedSize",
            "Nodes",
            "JSEventListeners",
            "LayoutCount",
            "Documents",
          ].includes(m.name),
        )
        .map((m) => [m.name, m.value]),
    );
    log({ ...report, ...stats });
    assert.ok(report.count > 0 && report.board && !errors.length);
  }
  if (minutes >= 5) assert.equal(bosses.size, 6);
  await p.keyboard.press("a");
  await p
    .getByText(/opponent/i)
    .first()
    .waitFor({ timeout: 4000 });
  assert.deepEqual(errors, []);
  log({ done: true, bosses: [...bosses], duration: Date.now() - start });
} finally {
  await browser?.close();
  server.httpServer.close();
}
