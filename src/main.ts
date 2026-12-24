import { skillPanel, seriesBar } from "./hud";
import { finishTrack } from "./finish";
import {
  completeMatch,
  currentStats,
  loadStats,
  saveStats,
  emptyStats,
} from "./eventStats";
import { stealGrade } from "./timing";
import { practice } from "./practice";
import { cycle, replayFrame, impact, type ReplayFrame } from "./replay";
import { escapeText, standings } from "./standings";
import type { LiveState } from "./display";
import { exportBoard } from "./download";
import { spritesReady } from "./barrage";
import { bosses, eventBoss, keys, lineup, cooldown, tieWindow } from "./battle";
import { Cpu, soloBattle, soloLevel, stepCpu } from "./cpu";
import {
  Venue,
  dayKey,
  rank,
  uid,
  reign,
  type Mode,
  type Board,
  type Crown,
} from "./venue";
import { healthBar, setText } from "./healthbar";
import { lossReason } from "./coach";
import { nameAllowed, suggestName, tidyName } from "./names";
import { showCard } from "./card";
import { SoundBank } from "./audio";
import "./fonts";

import { Battle, names, weapons, strikeDamage, type Side } from "./battle";
import { createArena } from "./arena";
const el = (id: string) => document.getElementById(id)!;

const root = document.querySelector("main")!;
const seats = [el("blue"), el("red")];
const skills = seats.map(skillPanel);
const series = seriesBar(el("round"));
const drawDuration = 3000;
const timeline = finishTrack(el("finishTrack"));
let stats = loadStats(dayKey());
let matchStart = 0;
function measureMatch() {
  stats = completeMatch(
    stats,
    dayKey(),
    Date.now(),
    now() - matchStart,
    crown?.wins ?? 0,
    shutdown,
  );
  saveStats(stats);
}
const readyDuration = 3000;
const bar = healthBar(root);
const arena = createArena(el("arena") as HTMLCanvasElement);
const quality = el("quality") as HTMLSelectElement;
quality.onchange = () => {
  arena.setQuality(Number(quality.value));
  saveSettings();
};
type Phase =
  | "names"
  | "idle"
  | "practice"
  | "demo"
  | "join"
  | "ready"
  | "play"
  | "result"
  | "end";
const panel = el("panel");
const venue = new Venue();
const query = new URLSearchParams(location.search);
let booth = true;
function setBooth(value: boolean) {
  booth = value;
  root.classList.toggle("booth", booth);
  if (booth) el("solo").before(el("hill"));
  else el("hill").before(el("solo"));
  el("boothSwitch").setAttribute("aria-checked", String(booth));
  el("boothLabel").textContent = booth ? "Booth mode ON" : "Booth mode OFF";
  el("settingsOpen").setAttribute(
    "aria-label",
    booth ? "Settings, booth mode on" : "Settings and booth mode",
  );
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let lowMotion = reduced.matches;
const motion = el("motion");
motion.onclick = () => {
  lowMotion = !lowMotion;
  if (phase === "result" && replay) {
    lastLap = -1;
    lastOffset = 0;
  }
  motion.setAttribute("aria-checked", String(lowMotion));
  root.classList.toggle("reduced", lowMotion);
  saveSettings();
};

let level = 1,
  soloWins = 0,
  best = 0,
  mode: Mode = "solo",
  human: Side = 0;
let phase: Phase = "idle",
  battle = new Battle(0, []),
  tie = 0,
  scores = [0, 0],
  points = [0, 0];
let crown: Crown | undefined,
  players = ["", ""],
  match = "",
  day = dayKey(),
  shutdown = false;
let since = 0,
  paused = 0,
  resuming = 0,
  muted = false,
  deadline = 0,
  lastFrame = 0;
let namesSince = 0,
  idleCount = 0,
  preview = 0,
  fastest = [Infinity, Infinity];
const noHighlight = "Waiting for the first steal";
let cpu = new Cpu(level),
  lastHighlight = noHighlight,
  menuTime = 0;
const bank = new SoundBank();
const musicVolume = el("musicVolume") as HTMLInputElement;
const sfxVolume = el("sfxVolume") as HTMLInputElement;
let musicMixVersion = 2;
function updateMix() {
  for (const input of [musicVolume, sfxVolume])
    input.nextElementSibling!.textContent = input.value + "%";
  bank.setVolumes(
    musicVolume.valueAsNumber / 100,
    sfxVolume.valueAsNumber / 100,
  );
}
for (const input of [musicVolume, sfxVolume]) {
  input.oninput = () => {
    if (input === musicVolume) musicMixVersion = 2;
    updateMix();
    saveSettings();
  };
}
let replay: Battle | undefined,
  lastLap = -1,
  lastOffset = 0,
  lastDamage = "",
  damageTime = -500;
const now = () => performance.now();
const opponent = () => (1 - human) as Side;
const formatSize = () => (mode === "solo" ? 1 : best);
const target = () => Math.ceil(formatSize() / 2);
const leaders = () => rank(venue.rows);
const top = () => leaders()[0]?.value ?? 0;
const session = () => (venue.db ? "Local board" : "Session only");
const title = {
  solo: "Solo vs AI",
  duel: "Custom Duel",
  hill: "King of the Hill",
};
const cpuSide = (i: number) => mode === "solo" && i !== human;
const label = (i: number) =>
  cpuSide(i) ? "Level " + level + " CPU" : names[i];
function unlock() {
  bank.unlock();
  bank.mute(muted);
}
function beginCountdown() {
  phase = "ready";
  since = lastFrame = now();
  countdown(String(readyDuration / 1000));
}
function countdown(value = "") {
  const host = el("countdown");
  if (host.dataset.beat === value) return;
  host.dataset.beat = value;
  host.hidden = !value;
  host.replaceChildren();
  if (!value) return;
  if (phase === "ready" || value === "GO!") bank.countdown(value === "GO!");
  // Replace only on a beat change to restart the animation without a layout read.
  const numeral = document.createElement("b");
  numeral.textContent = value;
  host.append(numeral);
}
function show(message: string, tip: string) {
  setText(el("message"), message);
  setText(el("tip"), tip);
}
root.addEventListener("pointerdown", () => {
  if (phase === "idle" || phase === "practice") menuTime = now();
});
el("menu").addEventListener("pointerdown", unlock, { once: true });
const lessonButtons = ["retryLesson", "soloLesson"];
let lessonSide: Side | undefined;
let lesson: ReturnType<typeof practice> | undefined;
function close() {
  lesson = undefined;
  panel.hidden = true;
  panel.replaceChildren();
  menuTime = now();
}
type Action = [string, () => void];
function dialog(
  kicker: string,
  heading: string,
  body: string,
  actions: Action[],
) {
  menuTime = now();
  namesSince = menuTime;
  panel.hidden = false;
  panel.innerHTML =
    '<article><div class="eyeline">' +
    kicker +
    "</div><h2>" +
    heading +
    "</h2>" +
    body +
    "</article>";
  const article = panel.firstElementChild!;
  actions.forEach(([text, fn], i) => {
    const btn = document.createElement("button");
    btn.textContent = text;
    btn.onclick = fn;
    if (!i) btn.className = "primary";
    article.append(btn);
  });
}
function refreshRecord() {
  el("record").textContent =
    "♛   Hill record   ·   " +
    top() +
    (top() === 1 ? " win" : " wins") +
    "   /   " +
    session();
}
function choose(id: number) {
  preview = (id + bosses.length) % bosses.length;
  battle = new Battle(0, [], preview);
  root.dataset.boss = String(preview);
  const number = el("number");
  const hp = bosses[preview].hp.toLocaleString("en-US") + " HP";
  if (preview === eventBoss && booth) {
    const badge = document.createElement("span");
    badge.className = "eventBoss";
    badge.textContent = "SPECIAL EVENT BOSS";
    number.replaceChildren(badge, "  ◆  " + hp);
  } else {
    number.textContent = `PREVIEW  ·  0${preview + 1}   /   0${bosses.length}     ◆     ${hp}`;
  }
  el("preview").textContent = bosses[preview].name;
  el("bossTip").textContent = bosses[preview].tip;
  menuTime = now();
}
const cardDialog = el("cardDialog") as HTMLDialogElement;
let leaveUntil = 0;
// One stray key must not end a match or a champion's reign.
function leave() {
  const live = phase === "ready" || phase === "play" || phase === "result";
  const streak = mode !== "solo" || soloWins > 0;
  if ((crown || (live && streak)) && now() > leaveUntil) {
    leaveUntil = now() + 3000;
    setText(
      el("leaveNotice"),
      crown
        ? "Press again to end " + crown.alias + "’s reign"
        : "Press again to leave this match",
    );
    el("leaveNotice").hidden = false;
    return;
  }
  home();
}
function home() {
  leaveUntil = 0;
  cardDialog.close();
  el("idleNotice").hidden = true;
  el("leaveNotice").hidden = true;
  root.classList.remove("training");
  delete el("center").dataset.cue;
  lessonButtons.forEach((id) => (el(id).hidden = true));
  countdown();
  clearReplay();
  close();
  bank.reset();
  phase = "idle";
  paused = resuming = 0;
  el("call").style.pointerEvents = "none";
  crown = undefined;
  day = dayKey();
  scores = [0, 0];
  players = ["", ""];
  el("demo").hidden = true;
  el("demo").replaceChildren();
  root.classList.add("home");
  el("call").textContent = "";
  choose(booth ? eventBoss : 0);
  refreshRecord();
  publish();
}
function leaderboard() {
  dialog(
    session(),
    "Top 10",
    '<div id="boards"><button>King of the Hill</button><button>Solo vs AI</button></div>' +
      standings(venue.rows),
    [["Back", close]],
  );
  const buttons = el("boards").querySelectorAll("button");
  buttons.forEach((button, i) => {
    button.setAttribute("aria-pressed", String(i === 0));
    button.onclick = () => {
      buttons.forEach((b) =>
        b.setAttribute("aria-pressed", String(b === button)),
      );
      panel.querySelector("table")!.outerHTML = standings(
        venue.rows,
        i === 0 ? "hill" : "solo",
      );
    };
  });
}
function moderator() {
  const rows = venue.rows;
  const s = currentStats(stats, dayKey(), Date.now());
  const solo = rows.filter((row) => row.board === "solo-streak").length;
  dialog(
    "Perfect Steal  /  " + session(),
    "Moderator settings",
    `<div class="moderation">
      <div class="recordCounts">
        <div>King of the Hill<strong>${rows.length - solo}</strong>saved reigns</div>
        <div>Solo vs AI<strong>${solo}</strong>saved runs</div>
      </div>
      <div class="metrics">
        <span><b>${s.recent.length}</b>Last 60 min</span>
        <span><b>${s.matches}</b>Today</span>
        <span><b>${s.matches ? Math.round(s.duration / s.matches / 1000) + "s" : "—"}</b>Avg. match</span>
        <span><b>${s.streak}</b>Top streak</span>
        <span><b>${s.shutdowns}</b>Shutdowns</span>
      </div>
      <section><div><b>Back up scores</b><small>Download both boards as one file.</small></div>
      <button class="primary" id="exportScores">Export JSON</button></section>
      <section><div><b>Remove a name</b><small>Delete one entry from the public boards.</small></div>
      <button id="manageNames">Manage names</button></section>
      <section class="dangerZone"><div><b>Clear local scores</b><small>Both boards and station stats on this device.</small></div>
      <button id="resetScores">Reset records</button></section>
      <button id="exitModerator">Lock &amp; close</button>
    </div>`,
    [],
  );
  el("exitModerator").onclick = close;
  el("exitModerator").focus();
  el("manageNames").onclick = manageNames;
  el("exportScores").onclick = () => exportBoard(venue.rows);
  el("resetScores").onclick = () => {
    dialog(
      "Moderator settings",
      "Reset all scores?",
      "<p>Both boards, station stats and all saved dates on this device will be erased, including older scores. This cannot be undone.</p>",
      [
        ["Cancel", moderator],
        [
          "Erase all",
          () => {
            venue.change();
            stats = emptyStats(dayKey());
            saveStats(stats);
            refreshRecord();
            publish();
            leaderboard();
          },
        ],
      ],
    );
    panel.querySelector("article")!.classList.add("confirmReset");
    panel.querySelector("button")!.focus();
  };
}
function manageNames() {
  dialog(
    "Moderator settings",
    "Remove a name",
    '<ul id="entries"></ul><p class="fine" id="noEntries">No saved names.</p>',
    [["Back", moderator]],
  );
  panel.querySelector("article")!.classList.add("manageNames");
  const list = el("entries");
  const rows = [...venue.rows].sort((a, b) => b.at - a.at);
  el("noEntries").hidden = rows.length > 0;
  for (const row of rows) {
    const item = document.createElement("li");
    const name = document.createElement("b");
    name.textContent = row.alias;
    const info = document.createElement("small");
    info.textContent =
      (row.board === "solo-streak" ? "Solo" : "Hill") +
      " · " +
      row.value +
      (row.value === 1 ? " win" : " wins");
    const button = document.createElement("button");
    button.textContent = "Remove";
    button.setAttribute("aria-label", "Remove " + row.alias);
    button.onclick = () => {
      // The last highlight can quote the same player on the spectator screen.
      if (lastHighlight.startsWith(row.alias + " ·"))
        lastHighlight = noHighlight;
      venue.remove(row.id);
      refreshRecord();
      publish();
      manageNames();
    };
    item.append(name, info, button);
    list.append(item);
  }
}
const settings = el("settings") as HTMLDialogElement;
let settingsSince = 0;
let settingsActivity = 0;
function touchSettings() {
  settingsActivity = now();
}
settings.addEventListener("pointerdown", touchSettings);
settings.addEventListener("keydown", touchSettings);
const gate = el("pinGate") as HTMLFormElement;
const pin = el("pin") as HTMLInputElement;
const note = el("settingsNote");
function lockSettings() {
  gate.hidden = true;
  el("settingsTitle").textContent = "Settings";
  el("moderator").setAttribute("aria-expanded", "false");
  pin.value = "";
  note.textContent = "";
}
function updateFullscreen() {
  el("full").setAttribute("aria-checked", String(!!document.fullscreenElement));
}
document.addEventListener("fullscreenchange", updateFullscreen);
el("settingsOpen").onclick = () => {
  if (phase === "demo") home();
  if (!panel.hidden || resuming) return;
  pause();
  updateFullscreen();
  lockSettings();
  const playing = phase !== "idle" || !!lesson;
  el("boothSwitch").hidden = el("moderator").hidden = playing;
  settingsSince = settingsActivity = now();
  el("demoNotice").hidden = true;
  settings.showModal();
};
// A busy browser can send the close event late, so the game loop also calls this.
function settingsClosed() {
  if (!settingsSince) return;
  lockSettings();
  menuTime = now();
  lesson?.shift(menuTime - settingsSince);
  if (phase === "result" && replay) since += menuTime - settingsSince;
  settingsSince = 0;
  if (paused && document.hasFocus()) resume();
}
settings.onclose = settingsClosed;
el("settingsClose").onclick = () => settings.close();
el("boothSwitch").onclick = () => {
  setBooth(!booth);
  saveSettings();
  if (query.has("booth")) {
    query.delete("booth");
    const url = new URL(location.href);
    url.searchParams.delete("booth");
    history.replaceState(null, "", url);
  }
  choose(booth ? eventBoss : 0);
  arena.render(battle, -1, now() / 1000, null, 0);
  publish();
};
el("moderator").onclick = () => {
  if (!gate.hidden) return lockSettings();
  gate.hidden = false;
  el("settingsTitle").textContent = "Moderator";
  el("moderator").setAttribute("aria-expanded", "true");
  pin.focus();
};
el("pinBack").onclick = () => {
  lockSettings();
  el("moderator").focus();
};
gate.onsubmit = (event) => {
  event.preventDefault();
  if (pin.value !== (import.meta.env.VITE_MODERATOR_PIN || "0909")) {
    note.textContent = "Incorrect PIN. Try again.";
    pin.value = "";
    pin.focus();
    return;
  }
  settings.close();
  moderator();
};
el("watch").onclick = () => demo(preview);
function rules() {
  lesson = undefined;
  dialog(
    `One attack each`,
    "How to play",
    `<div class="howto">
<figure><svg viewBox="0 0 120 70" aria-hidden="true"><path d="M66 6 40 40h16l-8 24 32-34H62l12-24z" class="bolt"/></svg>
<figcaption><b>Cast Stormcall</b>${strikeDamage} damage. 3 s cooldown.</figcaption></figure>
<figure><svg viewBox="0 0 120 70" aria-hidden="true"><circle cx="42" cy="36" r="24" class="ring"/><path d="M42 12a24 24 0 0 1 21 13" class="arc"/><path d="M42 36V20M42 36l11-6" class="hand"/><text x="90" y="40" text-anchor="middle">0.4 s</text></svg>
<figcaption><b>Time it</b>It lands 0.4 s after you press.</figcaption></figure>
<figure><svg viewBox="0 0 120 70" aria-hidden="true"><rect x="8" y="10" width="104" height="12" class="bar"/><rect x="8" y="10" width="18" height="12" class="zone"/><path d="M34 66 17 26M86 66 42 26" class="race"/><circle cx="34" cy="60" r="8" class="blue"/><circle cx="86" cy="60" r="8" class="red"/><text x="34" y="64" text-anchor="middle">A</text><text x="86" y="64" text-anchor="middle">L</text></svg>
<figcaption><b>Take the last hit</b>At ${strikeDamage} HP or less, the first Stormcall to land wins the round.</figcaption></figure></div>
<p class="fine">Shields, portals and clouds make Stormcall miss. White armor adds HP. A tie goes to sudden death. Touch players can tap their panel.</p>`,
    [
      ["Practice", () => startPractice()],
      ["Got it", close],
    ],
  );
}
function startPractice(side?: Side) {
  close();
  unlock();
  bank.reset();
  series.clear();
  root.classList.remove("home");
  root.classList.add("training");
  root.classList.remove("rewinding");
  phase = "practice";
  lessonSide = side;
  lesson = practice(booth ? eventBoss : 0, side);
  battle = lesson.battle;
  menuTime = since = now();
  seats.forEach((seat, i) => {
    skills[i].reset();
    seat.querySelector("strong")!.textContent = names[i];
    seat.querySelector("small")!.textContent =
      side === undefined
        ? "Choose a side"
        : i === side
          ? "Your side"
          : "Training";
    (seat as HTMLButtonElement).disabled = side !== undefined && i !== side;
  });
  el("round").textContent =
    "Practice " + (side === undefined ? 1 : 2) + " of 2  /  No score";
  lessonButtons.forEach((id) => (el(id).hidden = true));
  el("center").dataset.cue = "action";
  show(
    "Press A or L to cast",
    `Or tap a side. Stormcall deals ${strikeDamage} damage after 0.4 s.`,
  );
}
el("retryLesson").onclick = () => startPractice(lessonSide);
el("soloLesson").onclick = () => {
  home();
  el("solo").click();
};
el("rulesLesson").onclick = () => {
  home();
  rules();
};
el("guide").onclick = () => startPractice();
el("readRules").onclick = rules;
el("scores").onclick = leaderboard;
el("prev").onclick = () => choose(preview - 1);
el("next").onclick = () => choose(preview + 1);

const portraits = bosses.map((_, id) => {
  const image = new Image();
  image.alt = "";
  image.src = `/bosses/${id}.jpg`;
  return image;
});
export const portraitsReady = Promise.allSettled(
  portraits.map((img) => img.decode()),
);
const formats = `<div id="formats" role="group" aria-label="Match format">
  <button data-best="1">Express BO1</button>
  <button data-best="3">Best of 3</button><button data-best="5">Best of 5</button></div>
  <section id="matchPlan" aria-live="polite"></section>`;
function setupFormats() {
  const buttons = panel.querySelectorAll<HTMLButtonElement>("[data-best]");
  function select(value: number) {
    best = value;
    // P10–P90 from tests/durations.mjs. Lobby and replay waits are optional.
    const durations = booth
      ? ["16–19", "32–52", "48–83"]
      : ["14–17", "30–50", "44–79"];
    const bossesInOrder = lineup(best, booth);
    el("matchPlan").innerHTML =
      `<div class="planSummary"><b>First to ${Math.ceil(best / 2)}</b> · ~${durations[(best - 1) / 2]}s active play</div>
      <div class="lineup">${bossesInOrder.map((id, i) => `<div><b>${bosses[id].name}</b><small><span>R${i + 1}</span> ${bosses[id].hp.toLocaleString("en-US")}&nbsp;HP</small></div>`).join("")}</div>
      <div class="controls"><b>A · Blue</b> Cast Stormcall <b>Red · L</b></div>`;
    el("matchPlan")
      .querySelectorAll(".lineup > div")
      .forEach((cell, i) => cell.prepend(portraits[bossesInOrder[i]]));
    buttons.forEach((b) =>
      b.setAttribute("aria-pressed", String(Number(b.dataset.best) === best)),
    );
  }
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        select(Number(b.dataset.best));
        saveSettings();
      }),
  );
  select(best);
}
function customDuel() {
  if (phase === "demo") home();
  phase = "names";
  dialog(title.duel, "Choose match format", formats, [
    ["Start match", () => start("duel")],
    ["Back", home],
  ]);
  setupFormats();
  panel.querySelector<HTMLButtonElement>("button.primary")!.focus();
}
function saveSettings() {
  try {
    localStorage.setItem(
      "ps-settings",
      JSON.stringify({
        best,
        muted,
        lowMotion,
        booth,
        music: musicVolume.valueAsNumber,
        musicMixVersion,
        quality: quality.value,
        sfx: sfxVolume.valueAsNumber,
      }),
    );
  } catch {}
}
function restore() {
  try {
    const v = JSON.parse(localStorage.getItem("ps-settings") || "{}");
    if (["70", "85", "100"].includes(v.quality)) {
      quality.value = v.quality;
      arena.setQuality(Number(v.quality));
    }
    if ([1, 3, 5].includes(v.best)) best = v.best;

    lowMotion = v.lowMotion ?? reduced.matches;
    motion.setAttribute("aria-checked", String(lowMotion));
    root.classList.toggle("reduced", lowMotion);
    muted = v.muted === true;
    if (Number.isFinite(v.music)) {
      // Older settings saved the 12% default even when only changing video options.
      if (v.musicMixVersion || v.music !== 12) {
        musicVolume.valueAsNumber = v.music;
        musicMixVersion = v.musicMixVersion ?? 1;
      }
    }
    if (Number.isFinite(v.sfx)) sfxVolume.valueAsNumber = v.sfx;
    booth = v.booth !== false;
  } catch {}
  updateMix();
  setBooth(query.has("booth") ? query.get("booth") === "1" : booth);
  // A booth queue moves fastest with single rounds.
  best ||= booth ? 1 : 3;
  el("sound").setAttribute("aria-checked", String(!muted));
}
function join(i: Side) {
  home();
  unlock();
  human = i;
  phase = "join";
  deadline = now() + 5000;
  dialog(
    names[i] + " joined",
    "Opponent, press " + keys[opponent()],
    '<p id="clock"></p>',
    [
      ["Join " + names[opponent()], () => start("hill")],
      ["Play CPU", () => start("solo", i)],
      ["Cancel", home],
    ],
  );
}
function hillLobby(
  heading = "Who’s playing?",
  summary = "",
  extra: Action[] = [],
) {
  phase = "names";
  const fields = names
    .map(
      (name, i) =>
        "<label>" +
        name +
        " · " +
        keys[i] +
        (crown?.side === i ? " · Champion" : crown ? " · Challenger" : "") +
        '<input id="name' +
        i +
        '" maxlength="16" autocomplete="off" placeholder="Player name"></label>',
    )
    .join("");
  const hints: string[] = [];
  function submit() {
    // An empty field takes its suggested name, so a queue never has to type.
    const entries = inputs.map((input, i) => tidyName(input.value) || hints[i]);
    const banned = entries.findIndex(
      (name, i) => crown?.side !== i && !nameAllowed(name),
    );
    const duplicate = entries[0].toLowerCase() === entries[1].toLowerCase();
    if (banned >= 0 || duplicate) {
      el("nameError").textContent =
        banned >= 0
          ? "Choose a different name for the public board."
          : "Choose two different names.";
      inputs[banned >= 0 ? banned : crown?.side === 1 ? 0 : 1].focus();
      return;
    }
    start("hill", 0, entries);
  }
  dialog(
    title.hill,
    heading,
    summary +
      (crown ? "" : formats) +
      '<div class="playerNames">' +
      fields +
      '</div><div id="nameError" role="alert"></div>',
    [
      [crown ? "Start challenge" : "Start match", submit],
      [crown ? "Retire" : "Menu", home],
      ...extra,
    ],
  );
  if (!crown) setupFormats();
  const inputs = Array.from(panel.querySelectorAll("input"));
  if (crown) {
    inputs[crown.side].value = crown.alias;
    inputs[crown.side].disabled = true;
  }
  inputs.forEach((input, i) => {
    hints[i] = suggestName([...hints, crown?.alias ?? ""]);
    if (!input.disabled) input.placeholder = hints[i];
  });
  inputs.forEach(
    (input, i) =>
      (input.onkeydown = (e) => {
        if (e.key !== "Enter" || e.isComposing) return;
        e.preventDefault();
        if (!crown && i === 0) inputs[1].focus();
        else submit();
      }),
  );
  inputs[crown?.side === 0 ? 1 : 0].focus();
}
function start(m: Mode, side: Side = 0, entries?: string[]) {
  if (m === "hill" && !entries) {
    hillLobby();
    return;
  }

  leaveUntil = 0;
  el("idleNotice").hidden = el("leaveNotice").hidden = true;
  clearReplay();
  close();
  unlock();
  root.classList.remove("home");
  el("demo").hidden = true;
  el("demo").replaceChildren();
  day = dayKey();
  match = uid();
  mode = m;
  soloWins = 0;
  level = 1;
  human = side;
  idleCount = 0;
  fastest = [Infinity, Infinity];
  if (!entries || m !== "hill" || crown?.day !== day) crown = undefined;
  players =
    entries ??
    names.map((_, i) =>
      cpuSide(i)
        ? "Level " + level + " CPU"
        : crown?.side === i
          ? crown.alias
          : suggestName(),
    );
  if (mode === "solo" && /^level (?:[1-9]|10) cpu$/i.test(players[human]))
    players[human] += " ★";
  if (players[0] === players[1])
    players[crown?.side === 1 ? 0 : 1] = suggestName(players);
  series.clear();
  scores = [0, 0];
  points = [0, 0];
  paused = resuming = tie = 0;
  shutdown = false;
  prepare();
}
el("solo").onclick = () => {
  phase = "names";
  const alias = suggestName();
  const play = () => {
    const input = el("soloName") as HTMLInputElement;
    const name = tidyName(input.value) || alias;
    if (!nameAllowed(name)) {
      el("nameError").textContent =
        "Choose a different name for the public board.";
      input.focus();
      return;
    }
    start("solo", 0, [name, "Level 1 CPU"]);
  };
  dialog(
    "Solo vs AI · BO1",
    "Start a streak",
    '<p>Random boss each game. Beat the CPU to level up. Keep winning at level 10.</p><div class="playerNames soloName"><label>Display name<input id="soloName" maxlength="16" autocomplete="off" placeholder="' +
      alias +
      '"></label></div><div id="nameError" role="alert"></div>',
    [
      ["Start run", play],
      ["Back", home],
    ],
  );
  const input = el("soloName");
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      play();
    }
  };
  input.focus();
};
el("duel").onclick = customDuel;
el("hill").onclick = () => start("hill");
function paintHealth(view: Battle, sim: number, t: number, rewinding = false) {
  if (root.dataset.boss !== String(view.boss))
    root.dataset.boss = String(view.boss);
  setText(el("bossName"), bosses[view.boss].name);
  const total = bar.paint(
    view,
    sim,
    phase === "play" || (phase === "practice" && !rewinding),
  );
  const damageText = phase === "play" && t - damageTime < 240 ? lastDamage : "";
  setText(el("damage"), damageText);
  return total;
}
function prepare() {
  if (!tie && scores[0] + scores[1] === 0) matchStart = now();
  clearReplay();
  bank.reset();
  cpu = new Cpu(level);
  const round = scores[0] + scores[1];
  const boss =
    mode === "solo"
      ? tie
        ? battle.boss
        : Math.floor(Math.random() * bosses.length)
      : lineup(best, booth)[round];
  battle =
    mode === "solo" && !tie
      ? soloBattle(boss)
      : new Battle(tie, undefined, boss);
  replay = undefined;
  damageTime = -500;
  beginCountdown();
  paintHealth(battle, -1, 0);
  if (mode === "solo") el("matchIntro").hidden = true;
  else introduce();
  el("call").textContent = "";
  if (mode !== "solo") series.show(best, scores, tie);
  else
    el("round").textContent =
      (tie ? "Sudden death" : "Solo · BO1") +
      " / Level " +
      level +
      " / " +
      soloWins +
      " streak";
  seats.forEach((seat, i) => {
    skills[i].reset(cpuSide(i));
    seat.querySelector("small")!.textContent = cpuSide(i)
      ? "Avg · " + cpu.target + " ms"
      : players[i];
    seat.querySelector("em")!.textContent = "READY";
    seat.querySelector("strong")!.textContent = cpuSide(i)
      ? "Level " + level
      : names[i] + (crown?.side === i ? " ♛ " + crown.wins : "");

    (seat as HTMLButtonElement).disabled = cpuSide(i);
  });
  // Explain the button while nobody can press it yet.
  el("brief").hidden = false;
  el("brief").dataset.only = mode === "solo" ? String(human) : "";
  setText(
    el("briefTitle"),
    tie
      ? "Sudden death"
      : target() > 1 && scores.includes(target() - 1)
        ? "Match point"
        : mode === "solo"
          ? "Beat the CPU to the last hit"
          : "Land the last hit",
  );
  show("Get ready", "");
  publish();
}
function record(w: Side) {
  lastHighlight =
    players[w] +
    " · " +
    bosses[battle.boss].name +
    " · " +
    stealGrade(battle.result!.reactionMs!) +
    " · " +
    battle.result!.reason;
  fastest[w] = Math.min(fastest[w], battle.result!.reactionMs!);
  if (mode === "solo" && w === human) {
    soloWins++;
    venue.change({
      id: match,
      match,
      day,
      board: "solo-streak",
      alias: players[w],
      value: soloWins,
      fastestMs: fastest[w],
      at: Date.now(),
    });
  }
  if (scores[w] !== target() || mode !== "hill") {
    publish();
    return;
  }
  const result = reign(crown, day, w, players[w], fastest[w]);
  crown = result.crown;
  shutdown = result.shutdown;
  venue.change({
    id: crown.id,
    day,
    board: "hill-" + best,
    alias: players[w],
    value: crown.wins,
    fastestMs: crown.fastestMs,
    match,
    at: Date.now(),
  });
  publish();
}
function finish() {
  clearReplay();
  phase = "end";
  endedAt = now();
  if (mode !== "hill") deadline = now() + 10000;

  const w = scores.indexOf(target());
  const heading =
    mode === "solo"
      ? "Run over · " + soloWins + (soloWins === 1 ? " win" : " wins")
      : (w < 0 ? "Draw" : label(w) + " wins") + " · " + scores.join(" – ");
  const detail =
    mode === "solo"
      ? players[human] +
        " · Level " +
        level +
        (w < 0 ? " · Draw" : " · CPU wins")
      : (shutdown ? "Shutdown! · " : "") +
        (w < 0
          ? "No score"
          : players[w] +
            (crown
              ? " · " +
                crown.wins +
                " win streak · Fastest " +
                crown.fastestMs +
                " ms"
              : cpuSide(w)
                ? ""
                : " · " + points[w] + " pts"));
  const body =
    "<p>" +
    escapeText(detail) +
    "</p>" +
    (mode === "hill"
      ? '<p class="fine">Hill record · ' +
        top() +
        (top() === 1 ? " win" : " wins") +
        " · " +
        session() +
        "</p>"
      : "") +
    (mode === "hill" ? "" : '<p id="clock"></p>');
  const card: Action = [
    "Save card",
    () =>
      showCard({
        title: title[mode] + " · Bo" + formatSize(),
        heading,
        detail,
        highlight: w < 0 ? "Draw" : lastHighlight,
        day,
        booth,
      }),
  ];
  if (mode === "hill") {
    if (w < 0) crown = undefined;
    hillLobby(heading, body, [card]);
  } else {
    crown = undefined;
    dialog(title[mode], heading, body, [
      [mode === "solo" ? "New run" : "Rematch", restartMatch],
      ["Menu", home],
      card,
    ]);
  }
  publish();
}
// The results can open by themselves under a key that was meant for the replay.
let endedAt = 0;
const mashed = () => now() - endedAt < 600;
function restartMatch() {
  start(
    mode,
    human,
    mode === "solo"
      ? players.map((name, i) => (i === human ? name : "Level 1 CPU"))
      : undefined,
  );
}
function waiting() {
  // Leave time to scan the code on an open score card.
  if (cardDialog.open)
    deadline = Math.max(deadline, Math.min(now() + 10000, activity + 60000));
  const sec = Math.ceil((deadline - now()) / 1000);
  if (phase === "join") {
    if (sec <= 0) start("solo", human);
    else setText(el("clock"), "Solo vs Level 1 CPU in " + sec);
    return;
  }
  if (sec <= 0) home();
  else setText(el("clock"), "Returning to menu · " + sec + "s");
}
function refreshSkills(t: number) {
  skills.forEach((skill, i) =>
    skill.render(
      t,
      battle.remaining(i, t),
      cpuSide(i),
      battle.missed[i] || (battle.early[i] ? "Hit" : ""),
    ),
  );
}
function update(t: number) {
  const cursor = battle.cursor;
  const previousDamage = battle.damage.length;
  if (mode === "solo" && stepCpu(cpu, battle, opponent(), t)) {
    bank.play("magic.ogg", 0.44, human ? 1.1 : 1.3, human ? -0.4 : 0.4, 0.4);
    publish();
  }
  battle.advance(t);
  bank.tick(battle, t);
  for (let index = previousDamage; index < battle.damage.length; index++) {
    const d = battle.damage[index];
    if (
      [0.75, 0.5, 0.25, 0].some(
        (k) => d.hp <= battle.max * k && d.hp + d.loss > battle.max * k,
      )
    ) {
      bank.play(
        battle.boss === 2
          ? "shock.ogg"
          : battle.boss === 3
            ? "plasma.ogg"
            : battle.boss === 4
              ? "magic.ogg"
              : "cannon-hit-wall.ogg",
        d.hp === 0 ? 0.35 : 0.19,
        [1.32, 0.78, 1.73, 0.69, 1.21, 1.55][battle.boss],
        0,
        0.52,
        0,
        3600,
      );
      break;
    }
  }
  if (battle.cursor > cursor) {
    const hit = battle.events
      .slice(cursor, battle.cursor)
      .filter(
        (e) =>
          !e.cleared &&
          !e.skill &&
          e.kind !== "gun" &&
          (e.side === undefined || battle.blocked(e.at) > 0),
      )
      .sort((a, b) => weapons[b.kind][0] - weapons[a.kind][0])[0];
    if (hit) {
      const dmg = weapons[hit.kind][0];
      lastDamage = battle.blocked(hit.at)
        ? battle.boss === 4
          ? "IMMUNE"
          : "MISS"
        : "−" + dmg;
      damageTime = hit.at;
    }
  }
  refreshSkills(t);
  const r = battle.result;
  if (!r) return;

  idleCount = seats.some((_, i) => !cpuSide(i) && battle.shots[i])
    ? 0
    : idleCount + 1;

  phase = "result";
  since = now();
  if (r.winner !== undefined) {
    scores[r.winner]++;

    points[r.winner] += 1000 + battle.lethalHP;
    record(r.winner);
    if (scores[r.winner] === target()) measureMatch();
    timeline.show(battle);
    replay = new Battle(tie, battle.events, battle.boss);
    lastLap = -1;
    lastOffset = 0;
    root.classList.add("cinema");
    root.style.setProperty("--rival", r.winner ? "#55dfff" : "#ff8496");
    root.style.setProperty("--winner", r.winner ? "#ff5064" : "#55dfff");
    el("winner").textContent =
      names[r.winner] +
      (cpuSide(r.winner) ? " CPU" : "") +
      " has defeated " +
      bosses[battle.boss].name;
    const matchOver = scores.includes(target());
    el("winScore").textContent =
      (matchOver
        ? "Match victory"
        : "Round " + (scores[0] + scores[1]) + " won") +
      "   /   Blue " +
      scores[0] +
      " – " +
      scores[1] +
      " Red";
    el("nextLabel").textContent = matchOver ? "Results" : "Next Game　›";
    if (mode === "solo") {
      const won = r.winner === human;
      el("winner").textContent = won
        ? "You stole " + bosses[battle.boss].name
        : "You lost the steal to level " + level;
      el("winScore").textContent =
        "Solo · Level " + level + " / " + soloWins + " win streak";
      el("winScore").textContent += won ? " · Level cleared" : " · Run over";
      el("nextLabel").textContent = won
        ? level === 10
          ? "Keep going"
          : "Level " + (level + 1) + "　›"
        : "Results";
    }
    el("reactionMs").textContent = r.reactionMs + " ms";
    const grade = stealGrade(r.reactionMs!);
    el("grade").textContent = grade;
    const tag = el("gradeTag");
    tag.dataset.grade = grade;
    tag.querySelector("strong")!.textContent = grade;
    root.classList.toggle("perfect", grade === "Perfect Steal");
    const stopped =
      shutdown && mode === "hill" && scores[r.winner] === target();
    const lead =
      r.leadMs === undefined
        ? ""
        : names[r.winner] + " faster by " + r.leadMs + "ms";
    el("finishMedal").querySelector("span")!.textContent =
      lead || label(r.winner) + "  /  " + r.reactionMs + " ms";
    el("finishMedal").querySelector("strong")!.textContent = stopped
      ? "Shutdown!"
      : tie
        ? "Sudden death"
        : lead
          ? ""
          : grade;
    // Award once, outside the replay loop.
    if (grade === "Perfect Steal" || grade === "Incredible")
      bank.announce(grade);
    const loser = (1 - r.winner) as Side;
    const lesson = lossReason(battle, loser);
    el("margin").textContent =
      players[r.winner] +
      "  ·  " +
      (lead || r.reason) +
      // A close finish already states the gap. The CPU needs no coaching.
      (cpuSide(loser) || lead
        ? ""
        : "  ·  " + (mode === "solo" ? "You" : names[loser]) + " " + lesson);
    el("margin").classList.toggle("close-finish", !!lead);

    show(label(r.winner) + " steals!", r.reason);

    if (mode !== "solo") series.win(r.winner, best, scores);
  } else {
    publish();
    const final = tie === 2;
    el("drawBanner").hidden = false;
    el("drawTitle").textContent = final
      ? "Match drawn"
      : r.reason === "Simultaneous hit"
        ? "Round tied"
        : "No winner";
    el("drawReason").textContent =
      r.reason === "Simultaneous hit"
        ? `Both Stormcalls landed within ${tieWindow} ms`
        : r.reason === "Time expired"
          ? "Time ran out"
          : "Neither player got the last hit";
    el("drawNext").textContent = nextDrawText(drawDuration / 1000);
    root.classList.add("unclaimed");
  }
}
function nextDrawText(seconds: number) {
  return (
    (idleCount >= 2 && tie === 2
      ? "Returning to menu"
      : tie === 2
        ? "Results"
        : "Sudden death") +
    " in " +
    seconds +
    "s"
  );
}
function introduce() {
  const intro = el("matchIntro");
  intro.hidden = false;
  intro.replaceChildren();
  for (const side of [0, 1]) {
    const player = document.createElement("div");
    const name = document.createElement("strong");
    const role = document.createElement("small");
    name.textContent = players[side];
    role.textContent =
      keys[side] +
      " · " +
      (crown?.side === side
        ? "Champion · " + crown.wins + (crown.wins === 1 ? " win" : " wins")
        : crown
          ? "Challenger"
          : names[side]);
    player.append(role, name);
    intro.append(player);
  }
}
function clearReplay() {
  el("brief").hidden = true;
  root.classList.remove("stealing");
  el("matchIntro").hidden = true;
  root.classList.remove(
    "cinema",
    "rewinding",
    "demoReplay",
    "unclaimed",
    "perfect",
  );
  el("drawBanner").hidden = true;
  replay = undefined;
}
// Continue without a press, once the replay has shown the winning Stormcall twice.
const autoNext = 11000;
function nextGame() {
  if (phase !== "result" || !replay || paused) return;
  bank.resetVoices();
  if (mode === "solo" && battle.result?.winner === human) {
    level = soloLevel(soloWins);
    players[opponent()] = "Level " + level + " CPU";
    scores = [0, 0];
    tie = 0;
    prepare();
  } else if (scores.includes(target())) finish();
  else {
    tie = 0;
    prepare();
  }
}
el("nextGame").onclick = nextGame;
function fire(i: Side, stamp: number) {
  if (lesson) {
    menuTime = now();
    if (lesson.press(i, menuTime)) {
      bank.play("magic.ogg", 0.44, i ? 1.3 : 1.1, i ? 0.4 : -0.4, 0.4);
      seats.forEach((seat, index) => {
        (seat as HTMLButtonElement).disabled = i !== index;
        seat.querySelector("small")!.textContent =
          i === index ? "Your side" : "Training";
      });
    }
    return;
  }
  if (phase === "idle" || phase === "demo") {
    if (panel.hidden) join(i);
    return;
  }
  if (phase === "join") {
    if (i !== human) start("hill");
    return;
  }
  if (phase === "end") {
    if (!mashed()) restartMatch();
    return;
  }
  if (cpuSide(i)) return;
  if (paused) {
    resume();
    return;
  }
  if (phase !== "play") return;
  const time = stamp - since;
  if (time < 0) return;
  update(time);
  if (phase !== "play") return;
  if (battle.fire(i, time)) {
    bank.play("magic.ogg", 0.44, i ? 1.3 : 1.1, i ? 0.4 : -0.4, 0.4);
    publish();
  } else if (battle.remaining(i, time) > 0 && skills[i].reject(time)) {
    bank.play("alert.ogg", 0.22, 0.63, i ? 0.5 : -0.5, 0.19, 0, 1800);
  }
  refreshSkills(time);
}
function pause() {
  if (phase === "result" && replay) return;
  if (paused || !(phase === "ready" || phase === "play" || phase === "result"))
    return;
  bank.resetVoices();
  countdown();
  paused = now();
  resuming = 0;
  el("call").style.pointerEvents = "auto";
  el("call").textContent = "Paused · Tap to resume";
  publish();
}
function resume() {
  if (!paused || resuming) return;
  if (now() - paused >= 30000) {
    home();
    return;
  }
  unlock();
  // A paused intro already has its own countdown. Restart it only once.
  if (phase === "ready") {
    paused = 0;
    el("call").style.pointerEvents = "none";
    el("call").textContent = "";
    beginCountdown();
    publish();
    return;
  }
  resuming = now() + 2000;
}
el("restart").onclick = leave;
el("sound").onclick = () => {
  muted = !muted;
  if (muted) el("soundPrompt").hidden = true;
  bank.mute(muted);
  saveSettings();
  el("sound").setAttribute("aria-checked", String(!muted));
  if (!muted) unlock();
};
el("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    note.textContent = "Fullscreen unavailable in this browser.";
  }
};
seats.forEach(
  (seat, i) =>
    (seat.onpointerdown = (e) => {
      e.preventDefault();
      if (e.button) return;
      fire(i as Side, e.timeStamp);
    }),
);
el("call").onclick = resume;
window.addEventListener("keydown", (e) => {
  if (
    settings.open ||
    cardDialog.open ||
    !loaded ||
    e.repeat ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (e.code === "Escape") {
    if (phase === "idle" && !panel.hidden) close();
    else leave();
    return;
  }
  if (phase === "names" || e.isComposing) return;
  if (e.code === "Space" && e.target instanceof HTMLButtonElement && !paused)
    return;
  if (e.code === "KeyA" || e.code === "KeyL")
    fire(e.code === "KeyA" ? 0 : 1, e.timeStamp);
  if (e.code === "Space" && !(phase === "idle" && !panel.hidden)) {
    e.preventDefault();
    if (paused) resume();
    else if (phase === "result" && replay) nextGame();
    else if ((phase === "idle" && panel.hidden) || phase === "demo")
      customDuel();
    else if (phase === "end" && !crown && !mashed()) restartMatch();
  }
});
window.addEventListener("blur", () => {
  if (resuming) {
    resuming = 0;
    countdown();
    el("call").textContent = "Paused · Space or tap to resume";
  }
  pause();
});
let channel: BroadcastChannel | undefined;
try {
  channel = new BroadcastChannel("perfect-steal-live");
  channel.onmessage = (e) => {
    if (e.data === "hello") publish();
  };
} catch {}
function publish() {
  const showing = ["ready", "play", "result", "demo"].includes(phase);
  channel?.postMessage({
    booth,
    best: formatSize(),
    players,
    scores,
    phase,
    crown,
    top: leaders(),
    lastHighlight,
    // The other window replays the same events on its own clock.
    live: showing && {
      tie,
      boss: battle.boss,
      events: battle.events,
      elapsed: (paused || now()) - since,
      paused: !!paused,
    },
  } satisfies LiveState);
}
let switchAt = 0,
  demoMode: Board = "hill";
function demoBoard() {
  el("demoMode").textContent = (booth ? "Cloud9 · " : "") + title[demoMode];
  el("demoTable").innerHTML = standings(venue.rows, demoMode);
}
function demo(boss: number) {
  clearReplay();
  if (phase !== "demo") {
    demoMode = "hill";
    switchAt = now() + 6000;
  }
  series.clear();
  phase = "demo";
  root.classList.remove("home");
  since = now();
  el("demo").hidden = false;
  el("demo").innerHTML =
    '<div class="eyeline" id="demoMode"></div><h2>Top 10</h2><div id="demoTable"></div>' +
    '<button id="demoMenu">Main menu</button>';
  demoBoard();
  el("demoMenu").onclick = home;
  el("round").textContent = "DEMO  /  PRESS A OR L TO JOIN";
  seats.forEach((seat, i) => {
    skills[i].reset();
    seat.querySelector("strong")!.textContent = names[i];
    seat.querySelector("small")!.textContent = "PRESS TO JOIN";

    seat.querySelector("em")!.textContent = "JOIN";
    (seat as HTMLButtonElement).disabled = false;
  });
  // Schedule two competing casts against a real wave, outside the scoring path.
  const probe = new Battle(0, undefined, boss);
  probe.advance(probe.limit);
  const open = probe.damage.find((hit) => hit.hp <= weapons.player[0])!.at;
  battle = new Battle(0, probe.events, boss);
  const blueFirst = Math.random() < 0.5;
  const first = open - weapons.player[1] + Math.floor(15 + Math.random() * 50);
  const gap = Math.floor(22 + Math.random() * 65);
  battle.fire(0, first + (blueFirst ? 0 : gap));
  battle.fire(1, first + (blueFirst ? gap : 0));
  show("Time your Stormcall", `${strikeDamage} damage · 0.4 s cast time`);
  publish();
}
restore();
export const storageReady = venue.open().then(() => {
  refreshRecord();
  publish();
});
home();
let loaded = false;
let activity = 0;
for (const event of ["pointerdown", "keydown"])
  window.addEventListener(event, () => (activity = now()), { capture: true });
// An idle menu shows a countdown ring before the demo starts.
const demoWarning = 5000;
// Return an abandoned booth to attract mode. A champion waits longer.
function unattended(current: number) {
  if (!booth || phase !== "names") return false;
  const limit = crown ? 120000 : 60000;
  const from = Math.max(activity, namesSince);
  const left = Math.ceil((limit - current + from) / 1000);
  const notice = el("idleNotice");
  notice.hidden = left > 10;
  if (left <= 10)
    setText(
      notice,
      "Returning to menu in " + Math.max(0, left) + "s · Press any key to stay",
    );
  if (left > 0) return false;
  notice.hidden = true;
  home();
  return true;
}
export { spritesReady };
export const audioReady = bank.ready;
export const arenaReady = arena.ready;
// Chrome compiles its drawing code on first use. Without this step, a new
// browser stops for about 0.4 s on its first winning Stormcall.
async function warmScreens() {
  const sample = new Battle(
    0,
    Array.from({ length: 12 }, (_, i) => ({ kind: "bomb", at: 100 * i })),
    battle.boss,
  );
  sample.advance(1200);
  sample.fire(0, 1300);
  sample.fire(1, 1390);
  sample.advance(2000);
  if (sample.result?.winner === undefined) return;
  timeline.show(sample);
  introduce();
  el("brief").hidden = false;
  // Without the winner's color and text, their gradients and glyphs are skipped.
  root.style.setProperty("--rival", "#ff8496");
  root.style.setProperty("--winner", "#55dfff");
  const tag = el("gradeTag");
  tag.dataset.grade = "Perfect Steal";
  const texts = [
    tag.querySelector("strong")!,
    el("finishMedal").querySelector("span")!,
    el("finishMedal").querySelector("strong")!,
    ...["winScore", "winner", "margin", "reactionMs", "grade", "shotName"].map(
      el,
    ),
  ];
  for (const node of texts) node.textContent = "Perfect Steal 25 ms";
  el("margin").classList.add("close-finish");
  root.classList.add("cinema", "perfect", "rewinding");
  // Chrome paints on other threads, so hold the screen instead of a few frames.
  const { at } = sample.result;
  // A hidden tab slows its timers, and shows no strike to protect.
  for (let after = 0; after < 400 && !document.hidden; after += 40) {
    arena.render(sample, at, (at + after) / 1000, null, after);
    bar.paint(sample, at, false);
    bar.react(sample, at + after, sample.max, false);
    await new Promise((done) => setTimeout(done, 40));
  }
  for (const node of texts) node.textContent = "";
  el("margin").classList.remove("close-finish");
  delete tag.dataset.grade;
  root.style.removeProperty("--rival");
  root.style.removeProperty("--winner");
}
export async function warmEffects() {
  // Include the real match compositor layers in the existing GPU warm-up.
  // The boot scrim is nearly opaque so Chrome cannot cull the layers under it.
  root.classList.remove("home");
  skills.forEach((skill) => skill.reset());
  countdown("3");
  try {
    await arena.warmEffects(battle, (sample, time) => {
      // Exercise first-hit flash, damage trail and casting glow before input opens.
      bar.paint(sample, time, true);
      bar.react(sample, time, sample.max, false);
      for (const skill of skills)
        skill.render(time, sample.remaining(0, time), false, "");
    });
    await warmScreens();
  } finally {
    clearReplay();
    bar.react(battle, -1, bar.paint(battle, -1, false), true);
    skills.forEach((skill) => skill.reset());
    countdown();
    root.classList.add("home");
  }
}
export function enableInput() {
  loaded = true;
  menuTime = now();
  bank.onAutoplayBlocked = (blocked) => {
    el("soundPrompt").hidden = !blocked || muted;
  };
  if (!muted) unlock();
  // Browsers may require a trusted gesture even when Sound was saved as on.
  for (const event of ["pointerup", "click", "keydown"])
    window.addEventListener(event, unlock, { once: true, capture: true });
}
function musicMix() {
  if (document.hidden) return 0;
  if (phase === "idle" || phase === "names" || phase === "join") return 1;
  // Preserve existing custom mixes until the music slider is adjusted.
  const base = musicMixVersion === 1 ? 1 : 12 / 20;
  if (settings.open) return base;
  if (phase === "demo") return base * 0.75;
  if (phase === "result") {
    if (
      battle.result?.reactionMs !== undefined &&
      battle.result.reactionMs <= 25 &&
      now() - since < 1300
    )
      return base * 0.15;
    return base * 0.6;
  }
  if (phase === "play" || phase === "practice" || phase === "ready")
    return (
      base *
      (battle.effective <= weapons.player[0] && !battle.blocked(now() - since)
        ? 0.25
        : 0.5)
    );
  return base;
}
document.addEventListener("visibilitychange", () =>
  bank.setMusicMix(musicMix()),
);
arena.run(() => {
  if (!loaded) return;
  bank.setMusicMix(musicMix());
  if (settings.open) {
    lastFrame = now();
    if (booth && lastFrame - settingsActivity > 30000) {
      settings.close();
      home();
    }
    return;
  }
  settingsClosed();
  const current = now();
  if (phase === "play" && current - lastFrame > 250 && !paused) {
    pause();
    paused = lastFrame;
  }
  lastFrame = current;
  if (paused) {
    if (current - paused >= 30000) {
      home();
      return;
    }
    if (!resuming) {
      setText(el("call"), "Paused · Space or tap to resume");
      return;
    }
    if (current < resuming) {
      setText(el("call"), "");
      countdown(String(Math.ceil((resuming - current) / 1000)));
      return;
    }
    countdown();
    since += current - paused;
    paused = resuming = 0;
    publish();
    el("call").style.pointerEvents = "none";
    el("call").textContent = "";
  }
  if (current > leaveUntil && !el("leaveNotice").hidden)
    el("leaveNotice").hidden = true;
  if (phase === "join" || phase === "end") waiting();
  if (unattended(current)) return;

  const demoLeft =
    phase === "idle" && (panel.hidden || booth)
      ? Math.max(menuTime, activity) + (panel.hidden ? 15000 : 30000) - current
      : Infinity;
  el("demoNotice").hidden = demoLeft > demoWarning || demoLeft <= 0;
  if (demoLeft <= 0) {
    close();
    demo(preview);
  } else if (demoLeft <= demoWarning) {
    setText(el("demoCount"), String(Math.ceil(demoLeft / 1000)));
    el("demoRing").style.setProperty("--left", String(demoLeft / demoWarning));
  }
  if (phase === "idle" || phase === "join" || phase === "names") {
    arena.render(battle, -1, current / 1000, null, 0);
    return;
  }
  let t = now() - since;
  let view = battle,
    sim = -1,
    replayAfter = 0;
  let camera: ReplayFrame | null = null;
  let rewinding = false;
  if (phase === "practice" && lesson) {
    if (current - menuTime > 30000) return home();
    let step = lesson.draw(current, lowMotion);
    if (step.next !== undefined) {
      const idleSince = menuTime;
      startPractice(step.next);
      menuTime = idleSince;
      step = lesson.draw(current, lowMotion);
    }
    rewinding = !!step.rewind;
    root.classList.toggle("rewinding", rewinding);
    if (step.rewind) {
      setText(el("shotName"), "◀◀  Rewind");
      view = step.rewind;
    }
    sim = step.sim;
    replayAfter = step.after;
    if (sim >= 0 && !rewinding) bank.tick(battle, sim);
    if (step.title && el("message").textContent !== step.title) {
      el("center").dataset.cue = step.cue;
      show(step.title, step.tip);
      // Only the last lesson ends in a choice. The others continue alone.
      if (step.cue === "done" && lessonSide !== undefined)
        el("retryLesson").hidden = el("soloLesson").hidden = false;
    }
    skills.forEach((skill, i) => {
      if ((seats[i] as HTMLButtonElement).disabled) {
        setText(seats[i].querySelector("em")!, "Spectating");
        return;
      }
      const remaining = rewinding ? 0 : battle.remaining(i, sim);
      const caption = rewinding
        ? undefined
        : battle.result?.winner !== undefined
          ? "Secured"
          : lessonSide === undefined &&
              sim >= 0 &&
              !remaining &&
              battle.hp > weapons.player[0]
            ? "Wait for bomb"
            : undefined;
      skill.render(sim, remaining, false, "", caption);
    });
  }
  if (phase === "demo") {
    if (current >= switchAt) {
      switchAt = current + 6000;
      demoMode = demoMode === "hill" ? "solo" : "hill";

      demoBoard();
    }
    battle.advance(t);
    if (!battle.result)
      skills.forEach((skill, i) => {
        const shot = battle.shots[i];
        if (shot && t >= shot.at - weapons.player[1])
          skill.render(t, battle.remaining(i, t), false, "");
      });
    const result = battle.result;
    sim = result?.at ?? t;
    if (result) {
      const elapsed = t - result.at;
      const winner = result.winner;
      if (elapsed >= 2 * cycle || winner === undefined) {
        demo((battle.boss + 1) % bosses.length);
        return;
      }
      const frame = replayFrame(elapsed);
      if (!replay || frame.lap !== lastLap || frame.offset < lastOffset)
        replay = new Battle(0, battle.events, battle.boss);
      lastLap = frame.lap;
      lastOffset = frame.offset;
      sim = Math.max(0, result.at + Math.min(0, frame.offset));
      replayAfter = Math.max(0, frame.offset);
      replay.advance(sim);
      view = replay;
      camera = lowMotion ? null : frame;
      root.classList.add("demoReplay");
      root.classList.toggle("rewinding", frame.reverse && !lowMotion);
      setText(el("shotName"), "Replay " + (frame.lap + 1) + " / 2");
      const gap = Math.round(battle.shots[1 - winner]!.at - result.at);
      seats.forEach((seat, i) => {
        const diff = i === winner ? 0 : gap;
        const castAge = frame.offset - diff + weapons.player[1];
        skills[i].render(
          sim,
          castAge >= 0
            ? Math.max(0, weapons.player[1] + cooldown - castAge)
            : 0,
          false,
          "",
          result.reactionMs! + diff + " ms",
        );
        setText(
          seat.querySelector("small")!,
          i === winner ? "Winning hit" : "Projected hit",
        );
      });
      show(
        names[winner] + " wins · " + gap + " ms ahead",
        `Time from ${strikeDamage} HP · Press A or L to play`,
      );
    }
  }
  if (phase === "ready") {
    if (t < readyDuration)
      countdown(String(Math.ceil((readyDuration - t) / 1000)));
    else {
      el("matchIntro").hidden = true;
      phase = "play";
      since += readyDuration;
      t -= readyDuration;
      // Publish after the shift, or the second screen runs 3 s ahead.
      publish();

      el("brief").hidden = true;
      if (tie)
        show("Watch the pulse", "Land Stormcall as the pulse hits for 400.");
      else show("", "");
    }
  }
  if (phase === "play") {
    sim = t;
    countdown(t < 440 ? "GO!" : "");
    update(t);
    if (battle.result) t = 0;
    else if (battle !== view) return;
  }
  if (phase === "result") {
    const r = battle.result!;
    sim = r.at;
    countdown();

    if (replay && r.winner !== undefined) {
      el("nextGame").style.setProperty(
        "--progress",
        String(Math.min(1, t / autoNext)),
      );
      if (t >= autoNext) {
        nextGame();
        // Do not start a round that cannot receive any keys.
        if (!document.hasFocus()) pause();
        return;
      }
      const frame = replayFrame(t);
      timeline.seek(lowMotion ? 0 : frame.offset);
      const { offset, reverse, lap } = frame;
      root.classList.toggle("rewinding", reverse && !lowMotion);
      setText(
        el("shotName"),
        lowMotion
          ? "Replay"
          : reverse
            ? "◀◀  REWIND"
            : frame.t >= 2160 && frame.t < 4160
              ? "Replay  /  0.1×"
              : frame.t >= 1280 && frame.t < 2160
                ? "Replay  /  0.32×"
                : "Replay",
      );

      if (!lowMotion) {
        camera = frame;
        if (lap !== lastLap || offset < lastOffset)
          replay = new Battle(tie, battle.events, battle.boss);
        sim = Math.max(0, r.at + Math.min(0, offset));
        replayAfter = Math.max(0, offset);
        replay.advance(sim);
        view = replay;
        if (lap === 0 && lastOffset < 0 && frame.t >= impact) {
          bank.play("shock.ogg", 0.5, 0.78, 0, 0.85, 0.05, 4400);
          bank.play("explosion-somewhere-far.mp3", 0.32, 1.44, 0, 0.86);
        }
        lastOffset = offset;
        lastLap = lap;
      } else replayAfter = Math.min(t, 1450);
    } else if (t < drawDuration) {
      setText(
        el("drawNext"),
        nextDrawText(Math.ceil((drawDuration - t) / 1000)),
      );
    } else {
      if (idleCount >= 2 && tie === 2) {
        home();
        return;
      }
      if (tie === 2) {
        measureMatch();
        finish();
        return;
      } else {
        tie++;
        prepare();
        return;
      }
    }
  }
  const total = paintHealth(view, sim, t, rewinding);
  if (phase === "end") {
    sim = view.result?.at ?? -1;
    camera = null;
  }
  const after =
    phase === "demo" || phase === "practice"
      ? replayAfter
      : phase === "end"
        ? 2000
        : phase === "result"
          ? replay
            ? replayAfter
            : t
          : 0;
  bar.react(view, sim + after, total, lowMotion);
  arena.render(
    view,
    sim,
    now() / 1000,
    camera,
    after,
    phase === "ready" ? t : undefined,
  );
});
