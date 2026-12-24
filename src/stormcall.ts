import { Battle, weapons } from "./battle";

// Paths are deterministic so replays show exactly the same forks.
export function stormcall(parent: HTMLElement) {
  const overlay = document.createElement("canvas");
  overlay.style.pointerEvents = "none";
  overlay.style.inset = "0";
  overlay.setAttribute("aria-hidden", "true");
  parent.append(overlay);
  const ctx = overlay.getContext("2d")!;
  const path = new Path2D(
    "M 4.6 -8 L 3.54 -4.42 L 3.94 -4.58 L 2.94 -3.04 L 3.24 -3.10 L 2.12 -1.97 L 2.54 -2.04 L 1.03 -.87 L 1.35 -.93 L 0 0",
  );
  const forks = new Path2D(
    "M 2.94 -3.04 l -.81 -.23 .12 .24 -.82 .23 M 2.12 -1.97 l .81 .56 -.15 .08 .71 .46 M 3.54 -4.42 l -.77 -.4 .27 -.09 -.66 -.67 M 1.03 -.87 l -.49 -.62 .14 -.07 -.43 -.46",
  );
  const tagDuration = 820;
  const label = "−" + weapons.player[0];
  let clear = true;
  return function draw(
    b: Battle,
    time: number,
    h: number,
    y: number,
    after: number,
    offset = 0,
  ) {
    const active = b.events.filter(
      (e) =>
        e.kind === "player" &&
        time >= e.at - weapons.player[1] &&
        time < e.at + 320,
    );
    const now = time + after;
    const showTags = b.lastStrike.some(
      (at) => at <= time && now - at < tagDuration,
    );
    if (!active.length && !showTags && clear) return;
    const w = parent.clientWidth,
      height = parent.clientHeight;
    const density = Math.max(1, Math.min(devicePixelRatio, 2, 1920 / w));
    const pw = Math.round(w * density),
      ph = Math.round(height * density);
    if (pw !== overlay.width || ph !== overlay.height) {
      overlay.width = pw;
      overlay.height = ph;
    }
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, w, height);
    clear = !active.length && !showTags;
    const scale = height / (2 * h);
    for (const hit of active) {
      const age = time - hit.at;
      // A later cast cannot land once the combat simulation has ended.
      const cancel = b.result && age < 0;
      const fade = cancel ? after : Math.max(0, age) + after;
      if (fade >= 320) continue;
      const p = Math.min(1, 1 + age / weapons.player[1]);
      const color = hit.side ? "#ff1239" : "#00bcff";
      ctx.save();
      ctx.translate(w / 2 + offset, height / 2 - y * scale);
      ctx.scale(hit.side ? scale : -scale, scale);
      ctx.globalAlpha = 1 - fade / 320;
      ctx.lineJoin = "miter";
      ctx.shadowColor = color;
      ctx.shadowBlur = scale * 0.2;
      const line = (shape: Path2D, width: number, ink: string) => {
        ctx.strokeStyle = ink;
        ctx.lineWidth = width;
        ctx.stroke(shape);
      };
      const ring = new Path2D();
      ring.arc(0, 0, 0.84 + fade / 210, -1.51, 1.51);
      line(ring, 0.05, color);
      const timer = new Path2D();
      timer.arc(0, 0, 0.95, -1.51, -1.51 + 3.02 * p);
      line(timer, 0.04, "white");
      const flash = b.lastStrike[hit.side!] === hit.at && age >= 0;
      ctx.globalAlpha *= flash ? 1 : 0.38 + 0.6 * p;
      const intensity = ctx.globalAlpha;
      ctx.globalAlpha *= 0.28;
      line(path, flash ? 0.62 : 0.19 + p * 0.12, color);
      ctx.globalAlpha = intensity;
      line(path, flash ? 0.36 : 0.078 + p * 0.075, color);
      line(forks, flash ? 0.12 : 0.047, color);
      line(path, flash ? 0.155 : 0.037, "#faffff");
      if (flash) {
        const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.75);
        light.addColorStop(0, "white");
        light.addColorStop(0.29, color);
        light.addColorStop(1, color + "00");
        ctx.fillStyle = light;
        ctx.fillRect(-2, -2, 4, 4);
        line(forks, 0.046, "white");
        for (let i = 0; i < 8; i++) {
          ctx.rotate(Math.PI / 4);
          const r = 0.35 + fade / 190;
          ctx.beginPath();
          ctx.moveTo(r, -0.07);
          ctx.lineTo(r + (i % 2 ? 0.56 : 1.1), 0);
          ctx.lineTo(r, 0.07);
          ctx.fillStyle = i % 2 ? color : "#fff";
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Draw over both bolts, using simulation time so the tags rewind with replay.
    if (!showTags) return;
    const reduced = parent.classList.contains("reduced");
    const size = Math.min(w * 0.093, Math.max(26, scale * 0.77));
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.font = "italic 900 " + size + 'px "Barlow Condensed", sans-serif';
    b.lastStrike.forEach((at, side) => {
      const age = now - at;
      if (time < at || age >= tagDuration) return;
      const t = age / tagDuration;
      const pop = reduced
        ? 1
        : 1 + 0.22 * Math.sin(Math.PI * Math.min(1, age / 195));
      const rise = reduced ? 0.6 : 1 - (1 - t) ** 3;
      const dx = Math.max(size * 1.55, scale * 1.35) + rise * size * 0.5;
      ctx.save();
      ctx.translate(
        w / 2 + offset + (side ? dx : -dx),
        height / 2 - y * scale - size * (0.52 + rise * 1.5),
      );
      ctx.scale(pop, pop);
      ctx.globalAlpha = Math.min(1, (1 - t) * 3.5);
      ctx.strokeStyle = side ? "#450316" : "#001435";
      ctx.lineWidth = size * 0.15;
      ctx.strokeText(label, 0, 0);
      ctx.fillStyle = side ? "#ff5367" : "#40d9ff";
      ctx.fillText(label, 0, 0);
      ctx.restore();
    });
    ctx.restore();
  };
}
