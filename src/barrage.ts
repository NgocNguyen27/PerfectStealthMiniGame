import { ordnance } from "./ordnance";
import { drawCloud } from "./cloud";
import { weapons, warnings, type Battle, type Hit } from "./battle";

const sprites = ["tracer", "energy", "smoke"] as const;
type Sprite = (typeof sprites)[number];
const images = new Map<Sprite, HTMLImageElement>();
for (const name of sprites) {
  const image = new Image();
  image.src = "/fx/" + name + ".png";
  images.set(name, image);
}
export const spritesReady = Promise.all(
  [...images.values()].map((img) => img.decode()),
);
function layer(parent: HTMLElement, before?: HTMLElement) {
  const el = document.createElement("canvas");
  el.style.pointerEvents = "none";
  el.style.inset = "0";
  parent.insertBefore(el, before ?? null);
  return el.getContext("2d")!;
}
export function barrage(canvas: HTMLCanvasElement) {
  const parent = canvas.parentElement!;
  const floor = layer(parent, canvas),
    ctx = layer(parent);
  const drawProjectile = ordnance(ctx);
  const badges = ["bomb", "meteor", "rocket"].map((kind) => {
    const div = document.createElement("div");
    div.className = "danger " + kind;
    div.hidden = true;
    div.innerHTML = "<b></b><span></span>";
    div.children[0].textContent =
      kind === "bomb" ? "SUPER BOMB" : kind === "rocket" ? "MISSILE" : "METEOR";
    parent.append(div);
    return { kind, div };
  });
  function image(
    name: Sprite,
    x: number,
    y: number,
    w: number,
    h: number,
    angle = 0,
    alpha = 1,
    frame = 0,
    cols = 1,
    rows = 1,
  ) {
    const img = images.get(name)!;
    if (!img.naturalWidth) return;
    const sw = img.naturalWidth / cols,
      sh = img.naturalHeight / rows;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;
    ctx.drawImage(
      img,
      (frame % cols) * sw,
      Math.floor(frame / cols) * sh,
      sw,
      sh,
      -w / 2,
      -h / 2,
      w,
      h,
    );
    ctx.restore();
  }
  // UI reticles live below the 3D mesh and follow the same zoom as the arena.
  function lock(left: number, y: number) {
    const f = 1 - left / (weapons.rocket[1] + warnings.rocket!);
    const locked = left <= weapons.player[1];
    const blink = 0.62 + 0.38 * Math.cos((f + f * f) * Math.PI * 4);
    const r = 0.62 + (1 - f) * 1.08;
    ctx.save();
    ctx.translate(0, y);
    ctx.globalAlpha = locked ? 1 : blink;
    ctx.strokeStyle = locked ? "#fff4ac" : "#ff5539";
    ctx.shadowColor = "#ff2700";
    ctx.shadowBlur = 12;
    ctx.lineWidth = 0.067;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.arc(0, 0, r, -0.46, 0.46);
      ctx.moveTo(r + 0.24, 0);
      ctx.lineTo(r - 0.17, 0);
      ctx.stroke();
    }
    ctx.strokeStyle = "#fff7bc";
    ctx.lineWidth = 0.034;
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.11, -Math.PI / 2, -Math.PI / 2 + f * 2 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }
  function reticle(
    progress: number,
    meteor: boolean,
    ground: number,
    locked: boolean,
  ) {
    floor.save();
    floor.translate(0, ground);
    floor.scale(1, 0.37);
    const color = meteor ? "#ff9e1c" : "#ff2725";
    floor.fillStyle = color;
    floor.strokeStyle = color;
    floor.shadowColor = color;
    floor.shadowBlur = 12;
    floor.globalAlpha =
      0.14 +
      (0.23 *
        (1 + Math.sin(Math.PI * 2 * (progress * 2 + progress ** 2 * 3)))) /
        2;
    floor.beginPath();
    floor.arc(0, 0, 3.05, 0, Math.PI * 2);
    floor.fill();
    floor.globalAlpha = 0.93;
    floor.lineWidth = 0.09;
    floor.stroke();
    floor.beginPath();
    floor.arc(0, 0, 3.05 * (1 - progress), 0, Math.PI * 2);
    floor.stroke();
    floor.setLineDash([0.39, 0.16]);
    floor.strokeStyle = "#fff2c1";
    floor.lineWidth = 0.035;
    floor.beginPath();
    floor.arc(0, 0, 2.88, 0, Math.PI * 2);
    floor.stroke();
    floor.fillStyle = locked ? "#fff9cb" : color;
    for (let i = 0; i < 8; i++) {
      floor.rotate(Math.PI / 4);
      floor.beginPath();
      floor.moveTo(3.1, 0);
      floor.lineTo(3.39, -0.14);
      floor.lineTo(3.39, 0.14);
      floor.closePath();
      floor.fill();
    }
    floor.restore();
  }
  function impact(hit: Hit, age: number, targetY: number) {
    const p = age / 760;
    if (p < 0 || p >= 1) return;
    switch (hit.kind) {
      case "plasma":
      case "pulse":
        if (p < 0.36)
          image(
            "energy",
            0,
            targetY,
            1 + 4 * p,
            1 + 4 * p,
            0,
            1 - p / 0.36,
            3,
            5,
          );
    }
  }
  let empty = true;
  return function draw(
    b: Battle,
    t: number,
    half: number,
    y: number,
    after: number,
    offset = 0,
  ) {
    if (t < 0 && empty) return;
    empty = t < 0;
    const width = canvas.clientWidth,
      height = canvas.clientHeight,
      scale = height / (2 * half);
    const edge = width / (2 * scale),
      ground = 1.7;
    const dpr = Math.max(
      1,
      Math.min(devicePixelRatio, 2, 1440 / Math.max(width, height)),
    );
    const pw = Math.round(width * dpr),
      ph = Math.round(height * dpr);
    for (const c of [ctx, floor]) {
      if (c.canvas.width !== pw || c.canvas.height !== ph) {
        c.canvas.width = pw;
        c.canvas.height = ph;
      }
      c.resetTransform();
      c.clearRect(0, 0, pw, ph);
      c.scale(dpr, dpr);
      c.translate(width / 2 + offset, height / 2);
      c.scale(scale, scale);
    }
    if (t < 0) {
      badges.forEach(({ div }) => (div.hidden = true));
      return;
    }

    drawCloud(ctx, b, t + after, y);
    for (const skill of b.skills) {
      const age = t + after - skill.at;
      if (skill.skill === "cloud") continue;
      if (age < -850 || age > 900 || (b.result && skill.at > b.result.at))
        continue;
      const f = Math.max(0, age / 900);
      const fire = skill.skill === "fire",
        heal = skill.skill === "heal";
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(0, y);
      ctx.strokeStyle = ctx.fillStyle = fire
        ? "#ff731a"
        : heal
          ? "#5dff9a"
          : skill.skill === "void"
            ? "#b94aff"
            : skill.skill === "ice"
              ? "#afffff"
              : "#ffc245";
      // Batch the aura into two strokes and one particle fill. Per-particle
      // shadow blur allocates many temporary surfaces, especially on Fire Pulse.
      if (fire && age >= 0) {
        const r = 0.6 + f * edge * 3.3;
        const corona = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        corona.addColorStop(0, "#fc4c0000");
        corona.addColorStop(0.56, "#ff3c0014");
        corona.addColorStop(0.89, "#ff420077");
        corona.addColorStop(0.97, "#ffd359b0");
        corona.addColorStop(1, "#ff280000");
        ctx.save();
        ctx.globalAlpha = (1 - f) ** 2;
        ctx.fillStyle = corona;
        ctx.fillRect(-r, -r, 2 * r, 2 * r);
        ctx.restore();
      }
      const opacity =
        age < 0
          ? 0.18 + (0.21 * Math.sin(age * 0.023)) ** 2
          : 0.82 * (1 - f) ** 2;
      const stroke = age > 0 && fire ? 0.165 : 0.045;
      ctx.beginPath();
      for (let j = 0; j < 3; j++) {
        const radius =
          age < 0
            ? 1.5 - age * 0.0017 + j * 0.09
            : fire
              ? 0.6 + Math.max(0, f * 3.3 - j * 0.16) * edge
              : 1 + f * 2 + j * 0.14;
        if (fire && age >= 0) {
          for (let n = 0; n <= 128; n++) {
            const a = (n * Math.PI) / 64,
              r =
                radius *
                (1 +
                  0.021 * Math.sin(19 * a + age * 0.012) +
                  0.018 * Math.sin(31 * a + j));
            if (n === 0) ctx.moveTo(r, 0);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
        } else {
          ctx.moveTo(radius, 0);
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
        }
      }
      ctx.globalAlpha = opacity * 0.26;
      ctx.lineWidth = stroke + 0.18;
      ctx.stroke();
      ctx.globalAlpha = opacity;
      ctx.lineWidth = stroke;
      ctx.stroke();
      ctx.globalAlpha = age < 0 ? 0.45 : 1 - f;
      ctx.beginPath();
      for (let i = 0; i < 32; i++) {
        const a = i * 2.4 + age * 0.0007,
          r =
            age < 0
              ? 1.5 - age * 0.0017
              : (fire ? f * edge * 3 : 1.3 + f * 1.9) * (0.58 + (i % 6) * 0.14);
        const x = r * Math.cos(a),
          v = r * Math.sin(a) - (heal ? f * 2 : 0);
        if (heal) {
          ctx.rect(x - 0.09, v, 0.21, 0.055);
          ctx.rect(x - 0.015, v - 0.075, 0.055, 0.21);
        } else ctx.rect(x, v, 0.046, 0.12);
      }
      ctx.fill();
      ctx.restore();
    }
    const shown = new Set<string>();
    for (const e of b.events) {
      const { kind: k, at } = e;
      if (k === "player" || e.skill) continue;
      const erased = e.cleared !== undefined && t >= e.cleared;
      if (erased && t + after - e.cleared! > 360) continue;
      const left = at - t,
        duration = weapons[k][1],
        warn = warnings[k] ?? 0;
      if (left <= 0 && !erased) {
        if (after - left < 760 && !b.blocked(at)) impact(e, -left + after, y);
        continue;
      }
      if (left > duration + warn || b.result) continue;
      const side = e.direction ?? 1;
      if (warn && !erased && !shown.has(k)) {
        shown.add(k);
        if (k === "rocket") lock(left, y);
        const badge = badges.find((a) => a.kind === k)!.div;
        if (badge.hidden) badge.hidden = false;
        badge.classList.toggle("right", side > 0);
        badge.classList.toggle("urgent", left < 700);
        const warningText =
          "−" +
          weapons[k][0] +
          " HP  ·  " +
          (Math.ceil(left / 100) / 10).toFixed(1) +
          "s";
        if (badge.children[1].textContent !== warningText)
          badge.children[1].textContent = warningText;
        if (k !== "rocket")
          reticle(
            1 - left / (duration + warn),
            k === "meteor",
            ground,
            left <= weapons.player[1],
          );
      }
      if (left > duration) continue;
      const p = 1 - left / duration;
      // Coordinates on the projected combat plane, starting beyond the actual viewport.
      function position(f: number) {
        const x = side * (edge + 0.8) * (1 - f);
        if (k === "meteor") {
          // In portrait, enter from the side below the HUD instead of
          // spending most of the flight behind the health bar.
          const portrait = height > width;
          const startX = portrait ? edge + 0.85 : edge * 0.68;
          const startY = portrait ? Math.min(6.7, half * 0.39) : half + 0.7;
          const travel = portrait ? 0.65 * f + 0.35 * f * f : f * f;
          return [
            side * startX * (1 - travel),
            -startY + (startY + ground) * (0.65 * f + 0.35 * f * f),
          ];
        }
        if (k === "bomb")
          return [x, ground - (1 - f) * 2 - 2.9 * Math.sin(f * Math.PI)];
        if (k === "pulse") return [0, -half + (half + y) * f];
        const start =
          k === "rocket"
            ? -1.45
            : k === "arrow"
              ? 0.86
              : k === "plasma"
                ? -1.6
                : ((at % 700) / 700 - 0.5) * 2.2;
        return [
          x,
          start * (1 - f) +
            y * f -
            (k === "arrow" ? 2.5 * Math.sin(f * Math.PI) : 0),
        ];
      }
      if (erased) {
        const [x, v] = position(1 - (at - e.cleared!) / duration);
        const f = (t + after - e.cleared!) / 360;
        ctx.save();
        ctx.globalAlpha = 1 - f;
        ctx.fillStyle = "#ffbc42";
        ctx.beginPath();
        for (let i = 0; i < 9; i++)
          ctx.rect(
            x + Math.cos(i * 2.4) * f * 0.7,
            v + Math.sin(i * 2.4) * f * 0.7 + 0.4 * f * f,
            0.1,
            0.07,
          );
        ctx.lineWidth = 0.045;
        ctx.strokeStyle = "#ff4219";
        ctx.stroke();
        ctx.fill();
        ctx.restore();
        continue;
      }
      const [x, v] = position(p),
        [x0, v0] = position(p - 0.01);
      const angle = Math.atan2(v - v0, x - x0) + Math.PI / 2;
      if (k === "gun") {
        image("tracer", x, v, 0.095, 1.45, angle + Math.PI);
        continue;
      }
      ctx.save();
      if (k === "rocket" || k === "meteor") {
        for (let j = 15; j > 0; j--) {
          const f = p - j * 0.019;
          if (f < 0) continue;
          const [sx, sy] = position(f),
            r = 0.42 + j * 0.055;
          image("smoke", sx, sy, r, r, j * 0.74, 0.98 * (1 - j / 16));
        }
      }
      if (k !== "ability") drawProjectile(k, x, v, angle, duration - left);
      ctx.restore();
    }
    for (const { div, kind } of badges)
      if (!div.hidden && !shown.has(kind)) div.hidden = true;
  };
}
