import { audioProbe } from "./audioProbe.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  server: { host: "127.0.0.1", port: 5224, strictPort: true },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on("request", (req) => {
    if (new URL(req.url()).pathname.endsWith(".fx"))
      errors.push("Unexpected shader fallback " + req.url());
  });
  p.on("console", (m) => {
    if (m.text().includes("SHADER ERROR")) errors.push(m.text());
  });
  p.on("pageerror", (e) => errors.push(e.message));
  // Advance the browser clock explicitly. Render sampled frames only, keeping
  // all battle, keyboard, HUD, IndexedDB, replay and handoff logic active.
  await p.route("**/src/main.ts*", async (route) => {
    const res = await route.fetch();
    const js = await res.text();
    await route.fulfill({
      response: res,
      body: js.replaceAll("arena.render(", "if(window.paint)arena.render("),
    });
  });
  await p.route("**/src/arena.ts*", async (route) => {
    const res = await route.fetch();
    const js = await res.text();
    if (!js.includes("engine.runRenderLoop(fn)")) throw Error("loop missing");
    await route.fulfill({
      response: res,
      body: js.replace("engine.runRenderLoop(fn)", "window.draw=fn"),
    });
  });
  await p.addInitScript(audioProbe);
  await p.goto(server.resolvedUrls.local[0] + "?booth=0");
  await p.waitForSelector("#boot", { state: "detached" });
  await p.waitForFunction(() => window.draw !== undefined);

  await p.evaluate(async () => {
    const { Battle } = await import(
      performance
        .getEntriesByType("resource")
        .find((r) => r.name.includes("/src/battle.ts")).name
    );
    // The warning must track the nearest approaching hit, even when
    // another missile is already in its warning window on the other side.
    const { barrage } = await import(
      performance
        .getEntriesByType("resource")
        .find((r) => r.name.includes("/src/barrage.ts")).name
    );
    const host = document.createElement("div"),
      canvas = document.createElement("canvas");
    document.body.append(host);
    host.append(canvas);
    const draw = barrage(canvas);
    const missiles = new Battle(0, [
      { kind: "rocket", at: 2000, direction: -1 },
      { kind: "rocket", at: 3350, direction: 1 },
    ]);
    const badge = host.querySelector(".rocket");
    draw(missiles, 1800, 5.6, 0, 0);
    if (
      badge.classList.contains("right") ||
      !badge.textContent.includes("0.2s")
    )
      throw Error("Wrong missile warning");
    draw(missiles, 2001, 5.6, 0, 0);
    if (!badge.classList.contains("right"))
      throw Error("Missing second missile warning");
    draw(missiles, -1, 5.6, 0, 0);
    if (!badge.hidden) throw Error("Stale missile warning");
    host.remove();
    const advance = Battle.prototype.advance;
    Battle.prototype.advance = function (t) {
      window.inspectRound = this;
      return advance.call(this, t);
    };
    window.sim = 100;
    performance.now = () => window.sim;
    window.press = (code) => {
      const key = new KeyboardEvent("keydown", { code: "Key" + code });
      Object.defineProperty(key, "timeStamp", { value: window.sim });
      dispatchEvent(key);
    };
  });
  const tick = (ms) =>
    p.evaluate(async (ms) => {
      window.sim += ms;
      window.draw();
    }, ms);
  // Leaving a match or a champion takes a second press.
  const leave = async () => {
    await p.keyboard.press("Escape");
    if (await p.locator("main.home").count()) return;
    assert.match(await p.textContent("#leaveNotice"), /Press again/);
    await p.keyboard.press("Escape");
    assert.ok(await p.isVisible("#menu"));
  };
  const key = (k) => p.evaluate((k) => window.press(k), k);

  await p.evaluate(() => {
    window.tick = (ms) => {
      window.sim += ms;
      window.draw();
    };
    window.playTestRound = (k, paint = false, timing = 0) => {
      window.paint = paint;
      window.tick(3000);
      const b = window.inspectRound,
        probe = new b.constructor(0, b.events, b.boss);
      probe.advance(18000);
      const opened = probe.damage.find((d) => d.hp <= 1000).at;
      let wait = opened - 400 + timing;
      while (wait > 0) {
        const dt = Math.min(wait, 240);
        window.tick(dt);
        wait -= dt;
      }
      window.press(k);
      window.tick(200);
      window.tick(200);
      if (b.result?.winner !== (k === "A" ? 0 : 1))
        throw Error("Wrong winner at " + window.sim);
      window.press(k === "A" ? "L" : "A");
      window.tick(750);
      window.tick(1250);
      window.tick(1000);
      if (paint) {
        const score = document.querySelector("#winScore").textContent;
        const background = () =>
          new DOMMatrix(
            getComputedStyle(document.querySelector("main"), "::before")
              .transform,
          );
        const peak = background().a;
        if (peak <= 1) throw Error("Expected zoom during the strike");
        window.tick(2800);
        if (background().a !== 1)
          throw Error("Expected a wide view after the collapse");
        window.tick(3000);
        const matrix = background();
        if (matrix.a !== peak || matrix.e !== 0 || matrix.f !== 0)
          throw Error("Replay drifted");
        if (document.querySelector("#winScore").textContent !== score)
          throw Error("Replay changed score");
      }
      if (
        !document
          .querySelector("#winner")
          .textContent.startsWith(
            document.querySelector("#winScore").textContent.startsWith("Solo")
              ? "You stole "
              : (k === "A" ? "Blue" : "Red") + " has defeated ",
          )
      )
        throw Error("Missing winner");
      const series = document.querySelector("#series");
      if (
        !series.hidden &&
        series.querySelector(".secured")?.dataset.side !==
          (k === "A" ? "0" : "1")
      )
        throw Error("Incorrect round marker");
      const shown = document.querySelector("#reactionMs").textContent;
      if (
        shown === "0 ms" &&
        document.querySelector("#grade").textContent !== "Perfect Steal"
      )
        throw Error("Missing perfect grade");
      if (shown !== Math.round(b.result.at - opened) + " ms")
        throw Error(
          JSON.stringify({ shown, opened, result: b.result, boss: b.boss }),
        );
      if (document.querySelector("#finishTrack .cast")?.textContent !== k)
        throw Error("Wrong replay key");
      if (!document.querySelector("#finishTrack .impact"))
        throw Error("Missing timeline");
      const action = document.getElementById("nextGame");
      const score = document.getElementById("winScore").textContent;
      if (!score.startsWith("Solo")) {
        const expected = score.startsWith("Match victory")
          ? "Results"
          : "Next Game　›";
        const label = document.getElementById("nextLabel").textContent;
        if (label !== expected) throw Error(score + " / " + label);
      }
      if (!timing) action.click();
      window.paint = false;
      return b.boss;
    };
  });
  assert.deepEqual(
    await p
      .locator("#menu .mode")
      .evaluateAll((nodes) => nodes.map((n) => n.id)),
    ["solo", "hill", "duel"],
  );
  assert.equal(await p.locator("[data-best]").count(), 0);
  await p.click("#guide");
  await tick(1);
  assert.match(await p.locator("#hp").textContent(), /2,500/);
  await key("L");
  await tick(400);
  assert.match(await p.locator("#hp").textContent(), /1,500/);
  await tick(3000);
  await key("L");
  await tick(900);
  assert.match(await p.locator("#hp").textContent(), /^800/);
  await key("A");
  assert.ok(await p.isEnabled("#red"));
  await p.click("#red");
  await tick(400);
  assert.match(await p.locator("#message").textContent(), /Steal secured/);
  // The lesson rewinds by itself into the prediction lesson.
  assert.ok(await p.isHidden("#soloLesson"));
  await tick(3200);
  await tick(800);
  assert.match(await p.locator("#shotName").textContent(), /Rewind/);
  assert.match(await p.locator("#message").textContent(), /predict it/);
  await tick(900);
  await tick(1);
  assert.equal(await p.locator("main.rewinding").count(), 0);
  assert.match(await p.locator("#hp").textContent(), /^1,500/);
  assert.ok(await p.isDisabled("#blue"));
  // Too early: the same lesson comes back without a button press.
  await key("L");
  await tick(4000);
  assert.match(await p.locator("#message").textContent(), /Too early/);
  await tick(4300);
  await tick(2900);
  await key("L");
  await tick(500);
  assert.match(await p.locator("#message").textContent(), /Perfect Steal/);
  await p.click("#retryLesson");
  await tick(1);
  assert.match(await p.locator("#hp").textContent(), /^1,500/);
  await p.keyboard.press("Escape");
  assert.equal(await p.locator(".training").count(), 0);
  async function unlockModerator() {
    await p.click("#settingsOpen");
    await p.click("#moderator");
    await p.fill("#pin", "00000000");
    await p.press("#pin", "Enter");
    assert.match(await p.locator("#settingsNote").textContent(), /Incorrect/);
    await p.fill("#pin", process.env.VITE_MODERATOR_PIN || "0909");
    await p.press("#pin", "Enter");
  }
  await p.click("#settingsOpen");
  await p.click("#boothSwitch");
  assert.equal(await p.locator(".mode").first().getAttribute("id"), "hill");
  assert.match(await p.locator("#preview").textContent(), /Nimbus/);
  assert.equal(
    await p.textContent("header .tools #eventName"),
    "CLOUD9 FAN EVENT",
  );
  assert.equal(
    await p.textContent("#tagline"),
    "Time your Stormcall. Land the last hit.",
  );
  assert.ok(await p.isVisible("#eventName"));
  assert.match(await p.textContent("#number"), /SPECIAL EVENT BOSS/);
  await p.click("#settingsClose");
  await p.click("#next");
  assert.doesNotMatch(await p.textContent("#number"), /SPECIAL EVENT BOSS/);
  await p.click("#prev");
  await tick(9000);
  assert.ok(await p.isHidden("#demoNotice"));
  await tick(2000);
  assert.equal(await p.textContent("#demoCount"), "4");
  // Any key keeps the menu open and restarts the wait.
  await p.keyboard.press("Tab");
  await tick(1);
  assert.ok(await p.isHidden("#demoNotice"));
  await tick(14998);
  assert.ok(await p.isVisible("#menu"));
  assert.equal(await p.textContent("#demoCount"), "1");
  await tick(1);
  assert.ok(await p.isHidden("#demoNotice"));
  assert.ok(await p.isVisible("#demo"));
  assert.ok(await p.isHidden("#eventName"));
  await p.click("#restart");
  // An abandoned booth lobby returns to the menu. Any input restarts the wait.
  await p.click("#hill");
  await p.locator("#name0").fill(["sh", "it"].join(""));
  await p.click("button.primary");
  assert.match(await p.textContent("#nameError"), /different name/);
  await tick(55000);
  assert.ok(await p.isVisible("#idleNotice"));
  await p.keyboard.press("Tab");
  await tick(55000);
  assert.ok(await p.isVisible("#panel"));
  await tick(5001);
  assert.ok(await p.isVisible("#menu"));
  await p.click("#duel");
  await p.getByText("Start match", { exact: true }).click();
  assert.equal(await p.evaluate(() => window.playTestRound("L", true)), 5);
  await leave();
  await p.click("#settingsOpen");
  await p.click("#boothSwitch");
  await p.click("#settingsClose");
  assert.ok(await p.isHidden("#eventName"));
  await p.click("#solo");
  await p.fill("#soloName", "Solo Lan");
  await p.getByText("Start run", { exact: true }).click();
  await tick(1);
  assert.match(await p.locator("#red").innerText(), /level 1/i);
  assert.match(await p.locator("#red small").innerText(), /avg · 1000 ms/i);
  await p.evaluate(() => {
    for (let i = 0; i < 12; i++) {
      const round = document.getElementById("round").textContent;
      if (
        !round.includes(
          "BO1 / Level " + Math.min(i + 1, 10) + " / " + i + " streak",
        )
      )
        throw Error(round);
      window.playTestRound("A");
    }
    window.tick(3000);
    for (let i = 0; i < 80 && !document.querySelector(".cinema"); i++)
      window.tick(230);
  });
  assert.match(await p.locator("#winScore").innerText(), /12 win streak/i);
  assert.match(await p.locator("#red small").textContent(), /avg · 100 ms/i);
  const reaction = parseInt(await p.locator("#reactionMs").textContent(), 10);
  assert.ok(reaction >= 85 && reaction <= 115);
  assert.equal(await p.textContent("#nextLabel"), "Results");
  await p.click("#nextGame");
  await p.getByText("New run", { exact: true }).click();
  assert.match(await p.locator("#round").innerText(), /level 1 .*0 streak/i);
  await leave();
  await p.click("#duel");
  await p.click('[data-best="3"]');
  await p.getByText("Start match", { exact: true }).click();
  const beat = () => p.locator("#countdown").textContent();
  assert.equal(await beat(), "3");
  await tick(500);
  await p.evaluate(() => dispatchEvent(new Event("blur")));
  assert.equal(await beat(), "");
  await p.keyboard.press("Space");
  await tick(999);
  assert.equal(await beat(), "3");
  await tick(2);
  assert.equal(await beat(), "2");
  await key("A");
  await tick(999);
  assert.equal(await p.locator("#countdown b").textContent(), "1");
  await tick(999);
  await key("L");
  assert.equal(await beat(), "1");
  await tick(1);
  assert.equal(await beat(), "GO!");
  assert.equal(await p.evaluate(() => window.inspectRound.shots.length), 0);
  assert.equal(await p.locator("#series .step").count(), 3);
  assert.equal(await p.locator("#blue em").textContent(), "Ready");
  assert.equal(await p.locator("#red em").textContent(), "Ready");
  await key("A");
  await key("L");
  await tick(200);
  assert.equal(await p.locator("#blue").getAttribute("data-skill"), "cast");
  assert.match(
    await p.locator("#blue .castArc").evaluate((n) => n.style.strokeDasharray),
    /^50/,
  );
  await tick(200);
  assert.equal(await p.locator("#blue .stormIcon b").textContent(), "3.0");
  await key("A");
  assert.equal(await p.locator("#blue em").textContent(), "Not ready");
  await p.evaluate(() => {
    for (let j = 0; j < 14; j++) window.tick(200);
    window.tick(199);
  });
  await key("A");
  const count = () =>
    p.evaluate(
      () =>
        window.inspectRound.events.filter((e) => e.side !== undefined).length,
    );
  assert.equal(await count(), 2);
  await tick(1);
  await key("A");
  await key("A");
  await key("L");
  assert.equal(await count(), 4);
  await tick(200);
  await tick(200);
  assert.equal(
    await p.evaluate(
      () => window.inspectRound.damage.filter((e) => e.loss >= 1800).length,
    ),
    2,
  );
  await leave();
  await p.click("#duel");
  await p.getByText("Start match", { exact: true }).click();
  await tick(3000);
  await p.evaluate(() => {
    for (let i = 0; i < 90 && !window.inspectRound.result; i++)
      window.tick(220);
  });
  assert.match(await p.locator("#drawReason").textContent(), /Neither player/);
  await tick(2999);
  assert.match(
    await p.locator("#drawNext").textContent(),
    /Sudden death in 1s/,
  );
  await tick(1);
  await tick(3000);
  await p.evaluate(() => {
    let wait = window.inspectRound.events[0].at - 400;
    while (wait > 0) {
      window.tick(Math.min(200, wait));
      wait -= 200;
    }
    window.press("A");
    window.press("L");
    window.tick(200);
    window.tick(200);
  });
  assert.match(await p.locator("#drawReason").textContent(), /Both Stormcalls/);
  assert.equal(await p.locator("#series .current").textContent(), "1");
  await tick(3000);
  assert.match(await p.locator("#round").textContent(), /Sudden death 2/);
  await leave();
  // A series can end before the last scheduled boss.
  await p.click("#duel");
  await p.click('[data-best="3"]');
  await p.getByText("Start match", { exact: true }).click();
  await p.evaluate(() => window.playTestRound("A", false, 12));
  assert.match(await p.textContent("#nextLabel"), /Next Game/);
  // The next game starts by itself. Open settings hold the countdown.
  const progress = () =>
    p.evaluate(() =>
      Number(
        document
          .querySelector("#nextGame")
          .style.getPropertyValue("--progress"),
      ),
    );
  await tick(6000);
  assert.ok((await progress()) > 0.75 && (await progress()) < 1);
  await p.click("#settingsOpen");
  await tick(9000);
  assert.ok(await p.isVisible("#nextGame"));
  await p.click("#settingsClose");
  await tick(1);
  assert.ok(await p.isVisible("#nextGame"));
  await tick(2500);
  assert.ok(await p.isHidden("#nextGame"));
  await tick(1);
  assert.equal(await p.locator("#series .step[data-side]").count(), 1);
  await p.evaluate(() => window.playTestRound("A", false, 12));
  assert.equal(await p.textContent("#nextLabel"), "Results");
  await tick(8000);
  assert.ok(await p.getByText("Rematch", { exact: true }).isVisible());
  // A late press for the replay must not skip the results.
  await p.keyboard.press("a");
  await tick(500);
  assert.ok(await p.getByText("Rematch", { exact: true }).isVisible());
  // An open score card stays long enough to scan, but not forever.
  await p.getByText("Save card", { exact: true }).click();
  for (let i = 0; i < 5; i++) await tick(9000);
  assert.ok(await p.isVisible("#cardPreview"));
  for (let i = 0; i < 3; i++) await tick(9000);
  assert.ok(await p.isHidden("#cardPreview"));
  assert.ok(await p.isVisible("#menu"));
  await p.click("#hill");
  await p.click('[data-best="5"]');
  await p.locator("#name0").fill("Lan Anh");
  await p.locator("#name1").fill("Minh");
  await p.getByText("Start match", { exact: true }).click();
  assert.deepEqual(
    await p.evaluate(() =>
      Array.from("ALALA", (k) => window.playTestRound(k, true)),
    ),
    [0, 1, 2, 3, 4],
  );
  const panel = p.locator("#panel");
  assert.match(await panel.innerText(), /3 – 2/);
  const tag = "Lan Anh";
  assert.equal(await p.inputValue("#name0"), tag);
  assert.ok(await p.isDisabled("#name0"));
  const download = p.waitForEvent("download");
  await p.getByText("Save card", { exact: true }).click();
  assert.ok(await p.isVisible("#cardPreview"));
  // A phone cannot open a localhost address, so this station has no code.
  assert.ok(await p.isHidden("#cardCode"));
  await p.click("#cardDownload");
  assert.match((await download).suggestedFilename(), /\.png$/);
  await p.click("#cardClose");
  await tick(120000);
  await p.locator("#name1").fill("Challenger");
  await p.keyboard.press("Enter");
  await tick(1);
  assert.ok((await p.locator("#blue").innerText()).includes(tag.toUpperCase()));
  await p.evaluate(() => {
    for (let m = 1; m < 100; m++) {
      const key = m % 4 === 3 ? "L" : "A";
      for (let i = 0; i < 3; i++) window.playTestRound(key);
      const text = document.getElementById("panel").innerText;
      if (m === 3 && !text.includes("Shutdown!"))
        throw Error("Missing shutdown");
      if (m < 99) {
        document.querySelector("#panel input:enabled").value = "Player " + m;
        document.querySelector("#panel button.primary").click();
      }
    }
  });
  await tick(120000);
  assert.ok(await p.isDisabled("#name1"));
  await p.getByText("Retire", { exact: true }).click();
  assert.ok(await p.locator("#menu").isVisible());
  await p.click("#scores");
  assert.equal(await panel.locator("tbody tr.filled").count(), 10);
  assert.equal(await panel.getByText("Reset records").count(), 0);
  await leave();
  await unlockModerator();
  const json = p.waitForEvent("download");
  await p.getByText("Export JSON").click();
  const rows = JSON.parse(
    await (
      await import("node:fs/promises")
    ).readFile(await (await json).path(), "utf8"),
  );
  assert.equal(rows.length, 51);
  assert.equal(rows.find((r) => r.board === "solo-streak").value, 12);
  assert.ok(rows.every((r) => Number.isInteger(r.fastestMs)));
  assert.equal(
    rows
      .filter((r) => r.board !== "solo-streak")
      .reduce((n, row) => n + row.value, 0),
    100,
  );
  await leave();
  await p.click("#duel");
  await p.click('[data-best="3"]');
  await p.getByText("Start match", { exact: true }).click();
  await tick(3000);
  await key("A");
  await p.evaluate(() => dispatchEvent(new Event("blur")));
  await p.keyboard.press("Space");
  await tick(500);
  assert.equal(await beat(), "2");
  await p.evaluate(() => dispatchEvent(new Event("blur")));
  await tick(100);
  assert.equal(await beat(), "");
  assert.match(await p.locator("#call").textContent(), /Paused/);
  await tick(30001);
  assert.ok(await p.locator("#menu").isVisible());
  await key("L");
  await tick(5001);
  await tick(3000);
  await key("A");
  assert.ok(await p.evaluate(() => !window.inspectRound.shots[0]));
  await p.evaluate(() => {
    for (let i = 0; i < 230; i++) {
      if (document.querySelector("main.home")) break;
      window.tick(230);
      if (document.querySelector(".cinema"))
        document.getElementById("nextGame").click();
    }
  });
  assert.ok(await p.locator("#menu").isVisible());
  await tick(31000);
  assert.equal(await p.locator("#demo tbody tr.filled").count(), 10);
  for (const boss of [1, 2, 3, 4, 5, 0]) {
    await tick(6000);
    if (boss === 1)
      assert.match(await p.locator("#demoMode").textContent(), /Solo vs AI/);
    await p.evaluate(() => {
      for (let i = 0; i < 22 && !document.querySelector(".demoReplay"); i++)
        window.tick(500);
    });
    assert.match(await p.locator("#shotName").textContent(), /1 \/ 2/);
    await tick(5800);
    assert.match(await p.locator("#shotName").textContent(), /2 \/ 2/);
    await tick(5800);
    await tick(100);
    assert.equal(await p.evaluate(() => window.inspectRound.boss), boss);
  }
  await key("A");
  assert.match(await panel.innerText(), /OPPONENT/);
  await leave();
  await p.click("#hill");
  await p.click('[data-best="1"]');
  assert.equal(await p.locator(".lineup img").count(), 1);
  await p.fill("#name0", "Ace");
  for (let win = 1; win <= 10; win++) {
    await p.fill("#name1", "Rival " + win);
    await p
      .getByText(win === 1 ? "Start match" : "Start challenge", { exact: true })
      .click();
    await tick(1);
    if (win > 1)
      assert.match(
        await p.textContent("#matchIntro"),
        new RegExp("Champion · " + (win - 1) + " win"),
      );
    await p.evaluate(() => window.playTestRound("A"));
    assert.ok(await p.isDisabled("#name0"));
    assert.ok((await panel.textContent()).includes(win + " win streak"));
    assert.doesNotMatch(
      await panel.textContent(),
      /Cloud 9 Champion|Title earned/,
    );
  }
  await p.getByText("Retire", { exact: true }).click();
  await unlockModerator();
  const metrics = await p.locator(".metrics b").allTextContents();
  assert.ok(Number(metrics[1]) >= 110);
  assert.equal(metrics[3], "10");
  assert.ok(Number(metrics[4]) >= 1);
  await leave();
  await p.click("#settingsOpen");
  await p.selectOption("#quality", "85");
  await p.click("#settingsClose");
  for (const [ms, grade, expected] of [
    [12, "Perfect Steal", ["perfect-steal"]],
    [56, "Incredible", ["incredible"]],
    [105, "Excellent", []],
    [215, "Great", []],
    [380, "Secured", []],
  ]) {
    await p.click("#duel");
    await p.getByText("Start match", { exact: true }).click();
    await p.evaluate((ms) => {
      window.calls = [];
      window.playTestRound("A", true, ms);
    }, ms);
    assert.equal(await p.textContent("#gradeTag"), grade);
    assert.deepEqual(await p.evaluate(() => window.calls), expected);
    await leave();
  }
  await p.reload();
  await p.waitForSelector("#boot", { state: "detached" });
  assert.equal(await p.inputValue("#quality"), "85");
  await p.click("#scores");
  assert.ok((await panel.innerText()).includes(tag));
  await p.locator("#boards button").last().click();
  assert.equal(await panel.locator("tbody tr.filled").count(), 1);
  assert.match(await panel.innerText(), /Solo Lan/i);
  await p.locator("#boards button").first().click();
  assert.equal(await panel.locator("#period").count(), 0);
  assert.ok((await panel.innerText()).includes(tag));
  await leave();
  await unlockModerator();
  await p.getByText("Manage names").click();
  const entries = panel.locator("#entries li");
  const saved = await entries.count();
  await p.getByRole("button", { name: "Remove Ace" }).click();
  assert.equal(await entries.count(), saved - 1);
  assert.equal(await panel.getByText("Ace", { exact: true }).count(), 0);
  await p.getByText("Back", { exact: true }).click();
  await p.getByText("Reset records").click();
  await p.getByRole("button", { name: "Erase all", exact: true }).click();
  assert.equal(await panel.locator("tr.vacant").count(), 10);
  await p.addInitScript(() => {
    for (const name of ["indexedDB", "localStorage", "BroadcastChannel"])
      Object.defineProperty(window, name, {
        get() {
          throw Error("Unavailable");
        },
      });
  });
  await p.reload();
  await p.waitForSelector("#boot", { state: "detached" });
  assert.match(await p.locator("#record").innerText(), /SESSION ONLY/);
  // Slow files keep loading behind the menu. Let them finish first.
  await p.waitForLoadState("networkidle");
  const failed = [];
  p.on("requestfailed", (r) => failed.push(r.url()));
  await ctx.setOffline(true);
  await p.click("#duel");
  await p.click('[data-best="3"]');
  await p.getByText("Start match", { exact: true }).click();
  await p.evaluate(() => {
    window.paint = true;
    window.draw();
  });
  await p.waitForTimeout(300);
  assert.deepEqual(failed, []);
  await ctx.setOffline(false);
  await p.route("**/fx/gun.wav", () => {});
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForSelector("#boot", { state: "detached", timeout: 6500 });
  await p.keyboard.press("a");
  assert.match(await panel.innerText(), /OPPONENT/);
  assert.deepEqual(errors, []);
  console.log(
    "100 BO5 matches, 10 Express wins and five announcer checks passed, including replay, named challengers, retention, shutdown, demo replays, board switching, timeout, card, export, reload and reset.",
  );
} finally {
  await browser.close();
  await server.close();
}
