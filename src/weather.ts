import { weapons, type Battle } from "./battle";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";

const tau = Math.PI * 2;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const fract = (n: number) => n - Math.floor(n);
const colors = [
  "#69ccff",
  "#ff651d",
  "#7cfff4",
  "#c26bff",
  "#ffcc5c",
  "#7ceaff",
];
const highlights = [
  "#efffff",
  "#ffda60",
  "#deffff",
  "#fabaff",
  "#fff7bd",
  "#ffffff",
];

// Countdown only. A separate parent leaves the animated joints and fracture poses intact.
export function arrival(rig: TransformNode, id: number, ms: number) {
  rig.position.set(0, 0, 0);
  rig.rotation.setAll(0);
  rig.scaling.setAll(1);
  if (ms >= 1700) return;
  const u = clamp(ms / 920);
  const travel = (1 - u) ** 2;
  const land = Math.max(0, ms - 920) / 1000;
  const bounce =
    Math.sin(land * 16) * Math.exp(-land * 6) * clamp((1700 - ms) / 250);
  if (id === 0 || id === 1) {
    const weight = id === 1 ? 1.35 : 1;
    rig.position.y = (5.6 * (1 - u * u) - 0.45 * bounce) * weight;
    rig.rotation.x = -0.33 * travel + 0.13 * bounce;
  } else if (id === 2 || id === 3) {
    rig.position.y = -3.2 * travel + 0.21 * bounce;
    rig.rotation.y = (id === 3 ? 3.3 : -0.7) * travel;
    rig.scaling.setAll(1 - (id === 3 ? 0.84 : 0.34) * travel);
  } else {
    rig.position.set(
      (id === 4 ? -6 : 4) * travel,
      3.4 * travel - 0.32 * bounce,
      7 * travel,
    );
    rig.rotation.z = (id === 4 ? -0.54 : 0.52) * travel;
    rig.rotation.y = (id === 4 ? 1 : -0.65) * travel;
  }
}

// Use a separate transparent plane behind every projectile and the 3D actors.
// All paths are functions of battle time so a seek never leaves stale trails.
export function weather(canvas: HTMLCanvasElement) {
  const sky = document.createElement("canvas");
  sky.id = "weather";
  sky.setAttribute("aria-hidden", "true");
  sky.style.pointerEvents = "none";
  canvas.before(sky);
  const c = sky.getContext("2d")!;
  let seed = 812;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dots = Array.from({ length: 120 }, () => ({
    x: rand(),
    y: rand(),
    s: rand(),
    a: rand() * tau,
  }));
  const cracks = Array.from({ length: 8 }, (_, i) => {
    const path = new Path2D();
    let x = 0,
      y = 0;
    path.moveTo(0, 0);
    for (let j = 0; j < 24; j++) {
      x += 6 + rand() * 22;
      y += (rand() - 0.5) * 43;
      path.lineTo(x, y);
      if ((i + j) % 6 === 0) {
        const bend = rand() < 0.5 ? -1 : 1;
        path.lineTo(x + 13, y + bend * 23);
        path.lineTo(x + 35, y + bend * 28);
        path.lineTo(x + 40, y + bend * 42);
        path.moveTo(x, y);
      }
    }
    return path;
  });
  function glow(x: number, y: number, r: number, color: string, alpha: number) {
    const light = c.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, color);
    light.addColorStop(1, color + "00");
    c.fillStyle = light;
    c.globalAlpha = alpha;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function stroke(
    p: Path2D,
    color: string | CanvasGradient,
    width: number,
    alpha: number,
  ) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.globalAlpha = alpha;
    c.stroke(p);
  }
  function star(x: number, y: number, r: number) {
    c.beginPath();
    c.moveTo(x, y - r);
    for (let i = 1; i < 8; i++) {
      const a = (i * tau) / 8;
      const d = i % 2 ? r * 0.21 : r;
      c.lineTo(x + Math.sin(a) * d, y - Math.cos(a) * d);
    }
    c.fill();
  }
  let last = -1,
    boss = -1,
    lastHp = -1,
    lastStill = false,
    lastIntro = false,
    lastQuality = 0;
  return (
    b: Battle,
    seconds: number,
    after: number,
    intro: number,
    quality: number,
    still: boolean,
  ) => {
    const id = b.boss;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(
      1,
      (quality === 100 ? 864 : quality === 85 ? 720 : 540) / Math.max(w, h),
    );
    const width = Math.round(w * scale),
      height = Math.round(h * scale);
    const fps = quality === 70 ? 15 : quality === 85 ? 20 : 24;
    const frame = still ? 0 : Math.floor(seconds * fps);
    const hp = b.effective;
    if (width !== sky.width || height !== sky.height) {
      sky.width = width;
      sky.height = height;
    } else if (
      last === frame &&
      id === boss &&
      lastHp === hp &&
      lastQuality === quality &&
      lastStill === still &&
      lastIntro === intro < 1700
    )
      return;
    lastQuality = quality;
    lastStill = still;
    lastIntro = intro < 1700;
    last = frame;
    boss = id;
    lastHp = hp;
    const t = still ? 0 : frame / fps;
    const color = colors[id],
      bright = highlights[id];
    // Ease heavy hits over a quarter second without keeping state across seeks.
    let displayed = hp;
    if (!still && hp > 0)
      for (let i = b.damage.length - 1; i >= 0; i--) {
        const hit = b.damage[i],
          age = t * 1000 - hit.at;
        if (age > 250) break;
        displayed += hit.loss * clamp(1 - age / 250) ** 2;
      }
    const danger = clamp(
      (b.max * 0.35 - displayed) /
        Math.max(1, b.max * 0.35 - weapons.player[0]),
    );
    const fall = hp === 0 ? clamp(after / 1350) : 0;
    const power = (0.36 + 0.64 * danger) * (1 - 0.76 * fall);
    const count = quality === 100 ? 120 : quality === 85 ? 78 : 46;
    const unit = Math.min(width / 1600, height / 900);
    const half = width / (2 * unit),
      high = height / (2 * unit);
    c.setTransform(unit, 0, 0, unit, width / 2, height / 2);
    c.clearRect(-half, -high, 2 * half, 2 * high);
    // The center is reserved for combat. Stage lighting rises near the edges.
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      glow(half, 75, 590, color, 0.2 + 0.31 * power);
      if (id === 0 || id === 1) {
        const storm = id === 0;
        const cycle = t / 4.7 + (side > 0 ? 0.5 : 0);
        const bolt = still ? 0 : Math.max(0, 1 - fract(cycle) * 5) ** 2;
        const n = storm ? 1 : 4;
        for (let i = 0; i < n; i++) {
          c.save();
          c.translate(
            storm ? half * 0.62 : half + 20,
            storm ? -Math.min(high, 470) : 112 + i * 87,
          );
          c.rotate(storm ? 1.34 : Math.PI + 0.14 + 0.07 * i);
          if (!storm) c.scale(0.69 + i * 0.075, 0.52);
          c.lineJoin = "round";
          const path =
            cracks[(side > 0 ? 4 : 0) + (storm ? Math.floor(cycle) & 3 : i)];
          const strength = storm
            ? bolt * (0.45 + 0.55 * power)
            : 0.5 + 0.4 * power + 0.08 * Math.sin(t * 3 + i);
          if (storm) {
            stroke(path, color, 28, 0.13 * strength);
            stroke(path, color, 8, 0.48 * strength);
            stroke(path, bright, 2, strength);
          } else {
            const seam = c.createLinearGradient(0, 0, 370, 0);
            seam.addColorStop(0, "#ff5525");
            seam.addColorStop(0.42, "#ffcc68");
            seam.addColorStop(1, "#ff451500");
            stroke(path, "#ff3600", 32, 0.15 * strength);
            stroke(path, seam, 11, 0.37 * strength);
            stroke(path, seam, 4, strength);
          }
          c.restore();
        }
      } else if (id === 2) {
        // Faceted ice spires grow from the edges as the guardian weakens.
        for (let j = 0; j < 6; j++) {
          const d = dots[j + (side > 0 ? 6 : 0)];
          const size = (80 + 185 * d.s) * (1.06 + 0.6 * power);
          c.save();
          c.translate(half + 18 - j * 32, 245 + j * 28);
          c.rotate(-0.1 - d.x * 0.55);
          const shard = new Path2D();
          shard.moveTo(-24, 0);
          shard.lineTo(-31, -size * 0.72);
          shard.lineTo(0, -size);
          shard.lineTo(26, -size * 0.74);
          shard.lineTo(20, 0);
          shard.closePath();
          const ice = c.createLinearGradient(0, -size, 0, 0);
          ice.addColorStop(0, "#f0ffff");
          ice.addColorStop(0.28, "#58e2ff");
          ice.addColorStop(1, "#134eaa00");
          c.globalAlpha = 0.7;
          c.fillStyle = ice;
          c.fill(shard);
          stroke(shard, bright, 2, 0.3);
          c.beginPath();
          c.moveTo(0, -size);
          c.lineTo(26, -size * 0.74);
          c.lineTo(20, 0);
          c.fillStyle = "#1451a3";
          c.fill();
          c.restore();
        }
      } else if (id === 3) {
        // Twisted accretion streams around a single distant rift.
        if (side === 1) {
          c.save();
          c.translate(half * 0.65, -207);
          c.rotate(-0.48);
          c.scale(1, 0.54);
          glow(0, 0, 250, color, 0.6);
          c.rotate(t * 0.45);
          for (let j = 0; j < 9; j++) {
            c.rotate(tau / 9);
            const p = new Path2D();
            p.moveTo(40, 0);
            p.bezierCurveTo(68, -95, 193, 14, 120, 135);
            stroke(p, color, 13, 0.22 * power);
            stroke(p, bright, 2, 0.26 + 0.35 * power);
          }
          const vortex = c.createRadialGradient(0, 0, 20, 0, 0, 108);
          vortex.addColorStop(0, "#12062d");
          vortex.addColorStop(0.28, "#470f73");
          vortex.addColorStop(0.33, "#ffdfff");
          vortex.addColorStop(0.4, "#e577ff");
          vortex.addColorStop(0.67, "#bf3cff77");
          vortex.addColorStop(1, "#571dd400");
          c.globalAlpha = 0.96;
          c.fillStyle = vortex;
          c.fillRect(-110, -110, 220, 220);
          c.restore();
        }
      } else if (id === 4) {
        // Gold constellations drifting above the temple.
        const p = new Path2D();
        for (let j = 0; j < 8; j++) {
          const d = dots[j + (side > 0 ? 10 : 0)];
          const x = half - 45 - j * 48,
            y = -122 - d.y * 140 + 12 * Math.sin(t * 0.54 + j);
          p.lineTo(x, y);
          c.fillStyle = bright;
          c.globalAlpha = 0.8;
          star(x, y, 5 + d.s * 10);
        }
        stroke(p, bright, 1.6, 0.4 + 0.4 * power);
      } else {
        // Long tapered slipstreams, kept clear of the Cloud Shield silhouette.
        for (let j = 0; j < 4; j++) {
          const f = fract(t * 0.23 + j * 0.25 + (side < 0 ? 0.1 : 0));
          const y = 108 - j * 81 + f * 58;
          const x = half + 140 - f * 370;
          const wind = new Path2D();
          wind.moveTo(x + 220, y - 110);
          wind.bezierCurveTo(x + 35, y + 20, x - 185, y + 42, x - 323, y - 36);
          wind.bezierCurveTo(x - 185, y + 31, x + 35, y + 10, x + 220, y - 110);
          c.globalAlpha = (0.32 + 0.46 * power) * Math.sin(Math.PI * f);
          c.fillStyle = bright;
          c.fill(wind);
          stroke(wind, color, 2, c.globalAlpha * 0.55);
        }
      }
      c.restore();
    }

    // Rain, cinders, snow, void dust, starlight and cloud wisps.
    c.fillStyle = bright;
    c.strokeStyle = bright;
    for (let i = 0; i < count; i++) {
      const d = dots[i];
      const phase = fract(d.y + t * (0.08 + d.s * 0.1) * (id === 0 ? 3 : 1));
      const x = (d.x * 2 - 1) * half;
      const y = (phase - 0.5) * high * 2;
      const r = 1 + 3 * d.s;
      c.globalAlpha =
        Math.sin(phase * Math.PI) *
        (0.24 + 0.62 * power) *
        (Math.abs(x) < 220 ? 0.27 : 1);
      if (id === 0) {
        c.beginPath();
        c.moveTo(x - y * 0.19, y);
        c.lineTo(x - y * 0.19 - 5, y + 26);
        c.lineWidth = 1.4;
        c.stroke();
      } else if (id === 1) {
        const px = x + Math.sin(t * 3 + d.a) * 13;
        c.fillStyle = i % 2 ? bright : color;
        c.fillRect(px, -y, r, r * 1.6);
      } else if (id === 2) {
        c.beginPath();
        c.arc(x + Math.sin(phase * 5 + d.a) * 54, y, r * 0.87, 0, tau);
        c.fill();
      } else if (id === 3 || id === 4) {
        const a = t * 0.53 + d.a;
        if (id === 3) {
          const dist = 70 + 325 * (1 - phase);
          c.fillRect(
            half * 0.65 + dist * Math.cos(a),
            -207 + dist * Math.sin(a) * 0.7,
            r,
            r,
          );
        } else star(x, -y, r * (1.45 + Math.cos(a * 4)));
      } else {
        c.fillRect(
          (phase - 0.5) * 2 * half,
          (d.x - 0.5) * high * 2 + 18 * Math.sin(t + d.a),
          r * 6,
          1.8,
        );
      }
    }
    const landed = intro >= 920 && intro < 1700;
    if (!still && (landed || (hp === 0 && after < 1350))) {
      const f = landed ? (intro - 920) / 780 : fall;
      const fade = (1 - f) ** 2;
      const radius = 140 + 440 * (1 - fade);
      c.save();
      c.translate(0, landed ? 143 : 0);
      if (landed) c.scale(1, 0.35);
      glow(0, 0, radius, color, fade * 0.55);
      const ring = new Path2D();
      ring.arc(0, 0, radius, 0, tau);
      stroke(ring, color, 16, fade * 0.42);
      stroke(ring, bright, 3, fade * 0.91);
      for (let i = 0; i < count / 2; i++) {
        const d = dots[i],
          dist = radius * (0.5 + d.s * 0.8);
        const angle = d.a + (id === 3 ? 2 * f : 0);
        c.save();
        c.translate(
          dist * Math.cos(angle),
          dist * Math.sin(angle) + (id === 1 ? 480 * f * f : 0),
        );
        c.rotate(angle);
        c.fillStyle = i % 2 ? bright : color;
        c.globalAlpha = fade;
        if (id === 4) star(0, 0, 9 + d.x * 14);
        else {
          const long = id === 5 || id === 0;
          const len = (long ? 98 : 38) * d.x;
          c.beginPath();
          c.moveTo(len, 0);
          c.lineTo(0, long ? 2 : 7);
          c.lineTo(-len * 0.5, 0);
          c.lineTo(0, long ? -2 : -7);
          c.fill();
        }
        c.restore();
      }
      c.restore();
    }
    c.globalAlpha = 1;
  };
}
