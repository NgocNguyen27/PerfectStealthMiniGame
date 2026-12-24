import "./fonts";
import { createArena } from "./arena";
import {
  Battle,
  bosses,
  eventBoss,
  names,
  type Hit,
  type Side,
} from "./battle";
import { healthBar, setText } from "./healthbar";
import { skillPanel, seriesBar } from "./hud";
import { cycle, replayFrame, type ReplayFrame } from "./replay";
import { standings } from "./standings";
import { stealGrade } from "./timing";
import type { Crown, Entry } from "./venue";

export type LiveState = {
  booth: boolean;
  best: number;
  players: string[];
  scores: number[];
  phase: string;
  crown?: Crown;
  top: Entry[];
  lastHighlight: string;
  live:
    | false
    | {
        tie: number;
        boss: number;
        events: Hit[];
        elapsed: number;
        paused: boolean;
      };
};

// A second screen for the crowd. It receives the events of each round and
// runs the same simulation, so it shows the real fight without any video.
const el = (id: string) => document.getElementById(id)!;
const root = document.querySelector("main")!;
const countdownTime = 3000;
for (const id of [
  "menu",
  "panel",
  "settings",
  "cardDialog",
  "lessonNav",
  "restart",
  "settingsOpen",
  "soundPrompt",
  "nextGame",
  "retryLesson",
  "soloLesson",
])
  el(id).remove();
root.classList.remove("home");
root.classList.add("spectator");
const board = el("demo");
board.hidden = false;
board.setAttribute("aria-label", "Live leaderboard");
board.innerHTML =
  '<div class="eyeline" id="liveLabel"></div><h2>Top 10</h2><div id="crown"></div><div id="board"></div><div id="last"></div>';

const seats = [el("blue"), el("red")];
seats.forEach((seat) => ((seat as HTMLButtonElement).disabled = true));
const skills = seats.map(skillPanel);
const series = seriesBar(el("round"));
const bar = healthBar(root);
const arena = createArena(el("arena") as HTMLCanvasElement);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
root.classList.toggle("reduced", still);

let state: LiveState | undefined;
let start = 0;
let battle = new Battle(0, [], eventBoss);
let replay: Battle | undefined;
let lastOffset = 0;
let lastLap = -1;
let signature = "";

function receive(data: LiveState) {
  if (!data?.players) return;
  state = data;
  root.classList.toggle("booth", data.booth);
  el("liveLabel").textContent = data.booth
    ? "Cloud9 · Live"
    : "Perfect Steal · Live";
  el("board").innerHTML = standings(data.top);
  const { crown, live, players, scores } = data;
  el("crown").textContent = crown
    ? "♛ " +
      crown.alias +
      " · " +
      crown.wins +
      (crown.wins === 1 ? " win" : " wins")
    : "The hill is open";
  el("last").textContent = data.lastHighlight;
  replay = undefined;
  if (live) {
    battle = new Battle(live.tie, live.events, live.boss);
    start = performance.now() - live.elapsed;
  } else battle = new Battle(0, [], battle.boss);
  seats.forEach((seat, i) => {
    seat.querySelector("strong")!.textContent = names[i];
    seat.querySelector("small")!.textContent =
      players[i] || "Press " + "AL"[i] + " to join";
  });
  const next = [data.best, scores.join(), live && live.tie].join("/");
  if (data.phase === "demo" || !players[0]) {
    series.clear();
    el("round").textContent = "Demo";
    signature = "";
  } else if (next !== signature) {
    series.show(data.best, scores, live ? live.tie : 0);
    signature = next;
  }
}

function invite() {
  if (!state) return ["Waiting for the game", "Open it on this computer."];
  if (state.crown)
    return ["Who’s next?", "Challenge " + state.crown.alias + " for the seat."];
  return ["Two seats open", "Press A or L on the game screen to play."];
}
function replayed(elapsed: number) {
  const r = battle.result!;
  const frame = replayFrame(elapsed);
  if (!replay || frame.lap !== lastLap || frame.offset < lastOffset)
    replay = new Battle(
      battle.max === 1200 ? 1 : 0,
      battle.events,
      battle.boss,
    );
  lastLap = frame.lap;
  lastOffset = frame.offset;
  const offset = still ? 0 : frame.offset;
  const sim = Math.max(0, r.at + Math.min(0, offset));
  replay.advance(sim);
  return {
    view: replay,
    sim,
    after: Math.max(0, offset),
    camera: still ? null : frame,
  };
}
function draw() {
  const now = performance.now();
  const live = state?.live;
  let view = battle;
  let sim = -1;
  let after = 0;
  let intro: number | undefined;
  let camera: ReplayFrame | null = null;
  const t = live && live.paused ? live.elapsed : now - start;
  let [title, tip] = live ? ["", ""] : invite();
  if (live && state!.phase === "ready") {
    if (t < countdownTime) {
      intro = t;
      title = "Get ready";
      tip = bosses[battle.boss].tip;
    } else sim = t - countdownTime;
  } else if (live && state!.phase === "result") {
    battle.advance(battle.limit);
    after = t;
    sim = battle.result!.at;
  } else if (live) sim = t;
  if (live && sim >= 0) {
    battle.advance(sim);
    const r = battle.result;
    if (r) {
      const elapsed = state!.phase === "result" ? t : sim - r.at;
      sim = r.at;
      if (r.winner !== undefined && elapsed < 60 * cycle)
        ({ view, sim, after, camera } = replayed(elapsed));
      else after = Math.min(2000, elapsed);
      title =
        r.winner === undefined
          ? "No winner"
          : (state!.players[r.winner] || names[r.winner]) + " steals it!";
      tip =
        r.winner === undefined
          ? "Sudden death is next."
          : (r.leadMs === undefined ? "" : r.leadMs + " ms ahead · ") +
            stealGrade(r.reactionMs!) +
            " · " +
            r.reactionMs +
            " ms";
    }
  }
  const winner = battle.result?.winner;
  root.classList.toggle("won", winner !== undefined && !!title && !!live);
  if (winner !== undefined)
    root.style.setProperty("--winner", winner ? "#ff5064" : "#55dfff");
  root.dataset.boss = String(battle.boss);
  setText(el("bossName"), bosses[battle.boss].name);
  setText(el("message"), title);
  setText(el("tip"), tip);
  const total = bar.paint(view, sim, !!live && !battle.result);
  bar.react(view, sim + after, total, still);
  skills.forEach((skill, i) => {
    if (!live || sim < 0) return skill.reset();
    // Ignore a cast that this replay frame has not reached yet.
    const shot = [...view.events]
      .reverse()
      .find((e) => e.side === (i as Side) && e.at - 400 <= sim + after);
    const remaining = shot ? Math.max(0, shot.at + 3000 - sim - after) : 0;
    skill.render(sim, remaining, false, "", remaining ? undefined : "Ready");
  });
  arena.render(view, sim, now / 1000, camera, after, intro);
}
try {
  const channel = new BroadcastChannel("perfect-steal-live");
  channel.onmessage = ({ data }) => {
    if (typeof data === "object") receive(data);
  };
  channel.postMessage("hello");
} catch {
  el("last").textContent = "This browser does not support the live display.";
}
receive({
  booth: true,
  best: 1,
  players: ["", ""],
  scores: [0, 0],
  phase: "idle",
  top: [],
  lastHighlight: "",
  live: false,
});
state = undefined;
export const ready = arena.ready.then(() => arena.run(draw));
