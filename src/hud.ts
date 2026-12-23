import { cooldown, names, weapons, type Side } from "./battle";

// Use the simulation clock for both rings, including after a pause.
export function skillPanel(seat: HTMLElement, index: number) {
  const id = seat.id;
  const key = index ? "L" : "A";
  const tone = index ? "#ff4056" : "#32dbff",
    dark = index ? "#680828" : "#063789",
    hot = index ? "#ffaf58" : "#98ffff";
  const icon = document.createElement("span");
  icon.className = "stormIcon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = `<svg viewBox="0 0 100 100">
    <defs>
      <radialGradient id="${id}Sky" cx="44%" cy="57%" r="60%">
        <stop stop-color="${hot}"/><stop offset=".29" stop-color="${tone}"/>
        <stop offset=".66" stop-color="${dark}"/><stop offset="1" stop-color="#020822"/>
      </radialGradient>
      <linearGradient id="${id}Gold" x2="0" y2="1">
        <stop stop-color="#ffedab"/><stop offset=".54" stop-color="#8a5a2a"/><stop offset="1" stop-color="#f3cb72"/>
      </linearGradient>
      <clipPath id="${id}Orb"><circle cx="50" cy="50" r="40"/></clipPath>
    </defs>
    <circle cx="50" cy="50" r="47" fill="#020917" stroke="url(#${id}Gold)" stroke-width="2"/>
    <g clip-path="url(#${id}Orb)">
      <circle cx="50" cy="50" r="40" fill="url(#${id}Sky)"/>
      <path fill="${dark}" d="M0 81L17 42 19 62 27 57 37 75 71 57 82 29 82 58 99 40V100H0Z"/>
      <path fill="${tone}" d="M7 79L28 57 26 66 45 70 13 85ZM71 84L62 69 75 62 88 36 83 65 92 63 82 88Z"/>
      <path fill="none" stroke="${hot}" stroke-width="2.3" d="M5 27L27 44 24 35 46 52M52 64L77 43 75 51 96 23M67 3L55 28 49 20 42 34M54 61L77 81 74 72 91 80"/>
      <path fill="${tone}" stroke="${dark}" stroke-width="3" d="M61 6L28 54 43 53 29 94 74 39 56 41 79 6Z"/>
      <path fill="#fffef4" d="M63 6L32 52 49 48 32 91 69 42 51 46 75 6Z"/>
      <path fill="#fff" d="M40 65L43 74 64 75 44 78 46 89 39 79 12 78 37 74Z"/>
    </g>
    <circle class="rechargeArc" cx="50" cy="50" r="44" fill="none" stroke="${tone}" stroke-width="4" pathLength="100" transform="rotate(-90 50 50)" />
    <circle class="castArc" cx="50" cy="50" r="37" fill="none" stroke="#fff1a2" stroke-width="5" pathLength="100" transform="rotate(-90 50 50)" />
  </svg><b></b><kbd>${key}</kbd>`;
  seat.prepend(icon);
  const cast = icon.querySelector<SVGCircleElement>(".castArc")!;
  const recharge = icon.querySelector<SVGCircleElement>(".rechargeArc")!;
  const counter = icon.querySelector("b")!;
  const status = seat.querySelector("em")!;
  let rejected = -Infinity;
  function reset(bot = false) {
    rejected = -Infinity;
    seat.dataset.skill = "ready";
    seat.classList.remove("denied");
    icon.querySelector("kbd")!.textContent = bot ? "CPU" : key;
    counter.textContent = "";
    recharge.style.strokeDasharray = "100 100";
    cast.style.strokeDasharray = "0 100";
  }
  function reject(time: number) {
    const play = time - rejected >= 240;
    rejected = time;
    return play;
  }
  function render(
    time: number,
    remaining: number,
    bot: boolean,
    feedback: string,
    caption?: string,
  ) {
    const elapsed = weapons.player[1] + cooldown - remaining;
    const casting = elapsed < weapons.player[1];
    const denied = remaining > 0 && time - rejected < 520;
    const state = casting ? "cast" : remaining > 0 ? "cooldown" : "ready";
    if (seat.dataset.skill !== state) seat.dataset.skill = state;
    seat.classList.toggle("denied", denied);
    const seconds = (Math.ceil(remaining / 100) / 10).toFixed(1);
    const text = denied
      ? "Not ready"
      : casting
        ? "Casting"
        : remaining > 0
          ? (feedback || "Cooldown") + " · " + seconds + "s"
          : bot
            ? "Watching"
            : "Press " + key + " to cast";
    if (status.textContent !== (caption ?? text))
      status.textContent = caption ?? text;
    const count = state === "cooldown" ? seconds : "";
    if (counter.textContent !== count) counter.textContent = count;
    recharge.style.strokeDasharray =
      (100 * Math.max(0, cooldown - remaining)) / cooldown + " 100";
    cast.style.strokeDasharray =
      (casting ? (100 * elapsed) / weapons.player[1] : 0) + " 100";
  }
  reset();
  return { reset, render, reject };
}

export function seriesBar(host: HTMLElement) {
  const winners: Side[] = [];
  const bar = document.createElement("div");
  bar.id = "series";
  bar.hidden = true;
  host.after(bar);
  function show(best: number, scores: number[], tie: number, animate = false) {
    host.hidden = !tie;
    host.textContent = tie ? "Sudden death " + tie : "";
    bar.hidden = false;
    bar.replaceChildren();
    for (let i = 0; i < best; i++) {
      const step = document.createElement("span");
      const winner = winners[i];
      step.className = "step";
      if (winner !== undefined) {
        step.dataset.side = String(winner);
        step.textContent = names[winner][0];
        if (animate && i === winners.length - 1) step.classList.add("secured");
      } else {
        step.textContent = String(i + 1);
        if (!animate && i === winners.length) step.classList.add("current");
      }
      bar.append(step);
    }
    const blue = document.createElement("b"),
      red = document.createElement("b");
    blue.textContent = "Blue " + scores[0];
    red.textContent = scores[1] + " Red";
    bar.prepend(blue);
    bar.append(red);
    bar.setAttribute(
      "aria-label",
      blue.textContent + ", Red " + scores[1] + ", best of " + best,
    );
  }
  return {
    clear() {
      winners.length = 0;
      bar.hidden = true;
      host.hidden = false;
    },
    show,
    win(side: Side, best: number, scores: number[]) {
      winners.push(side);
      show(best, scores, 0, true);
    },
  };
}
