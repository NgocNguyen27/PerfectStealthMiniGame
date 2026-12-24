import { audioProbe } from "./audioProbe.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";

// Production-only paths: native modal focus, touch, expiry and storage across reloads.
await mkdir(".test-artifacts", { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 5317 } });
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const errors = [];
  const ctx = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    hasTouch: true,
  });
  const p = await ctx.newPage();
  // Use one repeatable wave for the real-time press in the lethal window.
  await p.addInitScript(audioProbe);
  await p.addInitScript(() => {
    let seed = 223;
    Math.random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  });
  const watch = (page) => page.on("pageerror", (e) => errors.push(e.message));
  watch(p);
  const url = server.resolvedUrls.local[0];
  const shot = (name) =>
    p.screenshot({
      path: ".test-artifacts/event-" + name + ".jpg",
      quality: 88,
    });
  const boot = async () => {
    await p.waitForSelector("#boot", { state: "detached" });
    await p.locator("#settingsOpen").waitFor();
  };
  const open = () => p.click("#settingsOpen");
  const close = async () => {
    await p.click("#settingsClose");
    await p.waitForSelector("#settings", { state: "hidden" });
  };
  const on = async (selector) =>
    (await p.getAttribute(selector, "aria-checked")) === "true";
  await p.goto(url);
  await boot();
  await p.waitForFunction(
    () =>
      window.track?.context.state === "running" ||
      !document.querySelector("#soundPrompt").hidden,
  );
  assert.equal(await p.locator("header .tools button:visible").count(), 1);
  assert.ok(await p.isHidden("#restart"));
  await open();
  assert.equal(await on("#boothSwitch"), true);
  assert.equal(await p.inputValue("#musicVolume"), "20");
  assert.equal(await p.inputValue("#sfxVolume"), "100");
  await p.press("#musicVolume", "ArrowRight");
  await p.press("#sfxVolume", "ArrowLeft");
  await p.click("#boothSwitch");
  assert.equal(await on("#boothSwitch"), false);
  await p.click("#boothSwitch");
  await p.click("#motion");
  await p.click("#sound");
  await close();
  await p.reload();
  await boot();
  assert.equal(await p.locator(".mode").first().getAttribute("id"), "hill");
  assert.equal(await p.textContent("#preview"), "Nimbus Sovereign");
  await open();
  assert.ok(await on("#boothSwitch"));
  assert.ok(await on("#motion"));
  assert.ok(!(await on("#sound")));
  assert.equal(await p.inputValue("#musicVolume"), "21");
  assert.equal(await p.inputValue("#sfxVolume"), "99");
  await shot("music");
  await p.waitForFunction(() => window.track?.context.state === "running");
  assert.ok(
    await p.evaluate(
      () =>
        window.musicStart === 40 &&
        Math.abs(
          window.track.loopEnd - window.track.loopStart - (23 * 4 * 60) / 95,
        ) < 0.001,
    ),
  );
  await p.click("#sound");
  assert.equal(await p.evaluate(() => window.samples + window.tones.length), 0);
  const size = await p.locator("#settings").boundingBox();
  await p.click("#moderator");
  assert.deepEqual(await p.locator("#settings").boundingBox(), size);
  await p.fill("#pin", "123");
  await p.keyboard.press("Escape");
  await p.waitForSelector("#settings", { state: "hidden" });
  await open();
  assert.ok(await p.isHidden("#pinGate"));
  assert.equal(await p.inputValue("#pin"), "");
  await p.click("#moderator");
  await p.fill("#pin", process.env.VITE_MODERATOR_PIN || "0909");
  await p.keyboard.press("Enter");
  await p.getByText("Export JSON").waitFor();
  const moderatorBounds = await p.locator("#panel article").boundingBox();
  assert.equal(moderatorBounds.width, size.width);
  assert.equal(moderatorBounds.height, size.height);
  await shot("moderator");
  await p.click("#resetScores");
  assert.deepEqual(
    await p.locator("#panel article").boundingBox(),
    moderatorBounds,
  );
  await p.getByText("Cancel", { exact: true }).click();
  assert.ok(await p.isVisible("#exportScores"));
  await p.keyboard.press("Escape");
  await open();
  assert.equal(await p.isVisible("#pinGate"), false);
  await p.click("#full");
  await p.waitForSelector('#full[aria-checked="true"]');
  await p.click("#full");
  await p.waitForSelector('#full[aria-checked="false"]');
  await p.click("#motion");
  await close();
  await shot("menu");
  const board = await ctx.newPage();
  watch(board);
  await board.goto(url + "?display=1");
  await board.waitForSelector("main.booth #board");
  assert.match(
    await board.locator(".eyeline").first().innerText(),
    /Cloud9 · Live/i,
  );
  // The second screen must mirror a live round, not only the score.
  await p.bringToFront();
  await p.click("#hill");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(300);
  await p.click("button.primary").catch(() => {});
  await p.waitForFunction(
    () => document.querySelector("#countdown").textContent === "GO!",
  );
  // Before anybody casts, both screens must show the first hit together.
  const firstHit = (page) =>
    page.evaluate(
      () =>
        new Promise((done) => {
          const timer = setInterval(() => {
            const [hp, max] = document
              .querySelector("#hp")
              .textContent.split(" / ");
            if (hp === max) return;
            clearInterval(timer);
            done(Date.now());
          }, 10);
        }),
    );
  const [gameHit, boardHit] = await Promise.all([firstHit(p), firstHit(board)]);
  assert.ok(
    Math.abs(gameHit - boardHit) < 500,
    `The second screen is ${gameHit - boardHit} ms ahead`,
  );
  await p.keyboard.press("a");
  await board.waitForFunction(
    () => {
      const hp = document.querySelector("#hp").textContent;
      return /^[78],/.test(hp);
    },
    null,
    { polling: 100 },
  );
  assert.equal(
    await board.textContent("#blue small"),
    await p.textContent("#blue small"),
  );
  await p.click("#restart");
  await p.click("#restart");
  await board.close();
  await p.evaluate(() => (window.tones.length = 0));
  await p.bringToFront();
  await p.click("#guide");
  await p.tap("#blue");
  await p.waitForFunction(() =>
    document.querySelector("#hp").textContent.startsWith("1,500"),
  );
  await open();
  await p.waitForTimeout(600);
  await close();
  await p.waitForFunction(() =>
    document.querySelector("#hp").textContent.startsWith("800"),
  );
  await p.waitForTimeout(950);
  assert.equal(
    await p.locator("#damage-flash").evaluate((el) => el.style.opacity),
    "0",
  );
  await shot("steal");
  await p.tap("#blue");
  await p.waitForFunction(() =>
    /predict/.test(document.querySelector("#message").textContent),
  );
  await p.click("#restart");
  await p.click("#duel");
  await shot("lineup");
  await p.getByText("Start match", { exact: true }).click();
  await shot("intro");
  await p.waitForFunction(
    () => document.querySelector("#countdown").textContent === "GO!",
  );
  await p.waitForFunction(
    () => document.querySelector("#hp").textContent !== "9,000 / 9,000",
  );
  assert.equal(await p.textContent("#bossName"), "Nimbus Sovereign");
  assert.deepEqual(await p.evaluate(() => window.tones), [
    ["3", 523],
    ["2", 523],
    ["1", 523],
    ["GO!", 1046],
  ]);
  await p.waitForFunction(() =>
    document.querySelector("#hint").textContent.startsWith("Dodging"),
  );
  const hiddenHP = await p.textContent("#hp");
  await p.keyboard.press("a");
  await p.waitForTimeout(500);
  assert.equal(await p.textContent("#hp"), hiddenHP);
  await shot("cloud");
  await p.waitForSelector('#hint[data-skill="cloud"]', { state: "detached" });
  await shot("return");
  await open();
  const hp = await p.textContent("#hp");
  await p.keyboard.press("a");
  await p.waitForTimeout(600);
  assert.equal(await p.textContent("#hp"), hp);
  assert.ok(await p.isHidden("#moderator"));
  await close();
  await p.waitForFunction(
    (hp) => document.querySelector("#hp").textContent !== hp,
    hp,
  );
  assert.equal(await p.locator("#settings #restart").count(), 0);
  await p.getByRole("button", { name: "Back to Menu" }).click();
  assert.ok(await p.isVisible("#leaveNotice"));
  await p.getByRole("button", { name: "Back to Menu" }).click();
  await p.waitForSelector("main.home");
  await p.click("#duel");
  await p.getByText("Start match", { exact: true }).click();
  // Poll each animation frame. Selector backoff can exceed the steal window.
  await p.waitForFunction(
    () => !!document.querySelector(".track.lethal"),
    null,
    {
      timeout: 32000,
    },
  );
  await p.keyboard.press("a");
  await p.waitForTimeout(90);
  await p.keyboard.press("l");
  await p.waitForSelector(".cinema #victory", { timeout: 5000 });
  assert.match(await p.textContent("#margin"), /Blue faster by \d+ms/);
  assert.match(
    await p.textContent("#finishMedal span"),
    /Blue faster by \d+ms/,
  );
  await p.waitForTimeout(420);
  assert.equal(await p.textContent("#finishTrack .cast"), "A");
  assert.equal(await p.textContent("#finishTrack .rival"), "L");
  assert.equal(await p.textContent("#finishTrack"), "AL");
  assert.ok(await p.isVisible("#finishTrack .range"));
  assert.ok(await p.isVisible("#finishTrack .impact"));
  await shot("victory");
  const lead = p.locator("#finishMedal span");
  const message = await lead.textContent();
  await p.waitForTimeout(2200);
  assert.ok(await lead.isVisible());
  await shot("replay-lead");
  const tag = p.locator("#gradeTag");
  assert.ok(await tag.isVisible());
  assert.equal(await tag.textContent(), await p.textContent("#grade"));
  assert.equal(await lead.textContent(), message);
  const grade = await tag.textContent();
  assert.deepEqual(
    await p.evaluate(() => window.calls),
    grade === "Perfect Steal" || grade === "Incredible"
      ? [grade.toLowerCase().replace(" ", "-")]
      : [],
  );
  assert.match(await p.textContent("#winner"), /Blue.*Nimbus Sovereign/);
  // Nobody presses the button. The results open after eleven seconds.
  await p.getByText("Rematch", { exact: true }).waitFor({ timeout: 12000 });
  await lead.waitFor({ state: "hidden" });
  await tag.waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press("Escape");
  await p.waitForSelector("main.home");
  assert.ok(await p.isHidden("#restart"));
  await shot("mobile");
  await p.tap("#guide");
  await shot("lesson");
  await p.tap("#red");
  await p.waitForFunction(() =>
    document.querySelector("#hp").textContent.startsWith("800"),
  );
  await p.tap("#red");
  await p.waitForSelector("main.rewinding");
  await p.waitForSelector("main:not(.rewinding)");
  await p.waitForFunction(() =>
    document.querySelector("#hp").textContent.startsWith("1,500"),
  );
  await shot("complete");
  await p.tap("#rulesLesson");
  await p.getByText("Got it", { exact: true }).click();
  await p.goto(url + "?booth=0");
  await boot();
  assert.equal(await p.textContent("#preview"), "Storm Titan");
  await open();
  await p.tap("#boothSwitch");
  assert.ok(!new URL(p.url()).searchParams.has("booth"));
  await shot("panel");
  assert.deepEqual(errors, []);
  console.log(
    "Event settings, PIN, fullscreen, spectator display, booth persistence, pause/resume, keyboard and touch passed.",
  );
} finally {
  await browser?.close();
  server.httpServer.close();
}
