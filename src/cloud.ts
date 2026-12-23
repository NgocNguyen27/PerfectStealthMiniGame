import { powers, type Battle } from "./battle";

function smooth(t: number) {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
}

// The warning starts 850 ms before the dodge. Keep the whole transition
// on battle time, including when a replay seeks backwards.
export function cloudPhase(b: Battle, t: number) {
  const duration = powers.cloud.duration;
  for (const p of b.skills) {
    if (p.skill !== "cloud" || (b.result && p.at > b.result.at)) continue;
    const age = t - p.at;
    if (age < -600 || age > duration + 430) continue;
    const depth = smooth(Math.min(1 + age / 600, 1 + (duration - age) / 430));
    return { depth, age };
  }
}

// Bake soft, sunlit vapor once. Local noise keeps the match RNG untouched.
function makePuff() {
  const canvas = document.createElement("canvas");
  const n = 224;
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d")!;
  const pixels = ctx.createImageData(n, n);
  const density = new Float32Array(n * n);
  let seed = 93;
  for (let cells = 4; cells <= 64; cells *= 2) {
    const stride = cells + 1;
    const grid = Float32Array.from({ length: stride * stride }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296 - 0.5;
    });
    for (let y = 0; y < n; y++) {
      const v = (y * cells) / n,
        row = Math.floor(v) * stride,
        fy = smooth(v % 1);
      for (let x = 0; x < n; x++) {
        const u = (x * cells) / n,
          i = row + Math.floor(u),
          fx = smooth(u % 1);
        const top = grid[i] * (1 - fx) + grid[i + 1] * fx;
        const bottom = grid[i + stride] * (1 - fx) + grid[i + stride + 1] * fx;
        density[y * n + x] += (((1 - fy) * top + fy * bottom) * 2.6) / cells;
      }
    }
  }
  for (let i = 0; i < n * n; i++) {
    const x = (2 * (i % n)) / n - 1,
      y = (2 * Math.floor(i / n)) / n - 1;
    const r = Math.hypot(x, y);
    const vapor = 1 - r + density[i] * smooth((1 - r) * 3);
    const light = smooth(0.62 - y * 0.72 - x * 0.2 + density[i] * 1.2);
    pixels.data.set(
      [
        115 + 140 * light,
        174 + 80 * light,
        233 + 22 * light,
        247 * smooth(vapor * 1.85),
      ],
      i * 4,
    );
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

const puff = makePuff();
const banks = [
  // x, height, width, thickness, drift
  [-2.3, 0.3, 6.4, 3.1, 0.37],
  [2.25, 0.15, 6.3, 3.6, -0.47],
  [0.45, -0.47, 5.6, 4.35, 0.26],
  [-0.7, -0.79, 5.2, 3.3, -0.22],
  [-0.9, -0.1, 5.1, 3.8, -0.28],
  [0.4, 0.55, 6.5, 2.9, 0.52],
  [-2, 1, 5.4, 1.25, -0.58],
  [2, 0.84, 5.7, 1.4, 0.64],
];

export function drawCloud(
  ctx: CanvasRenderingContext2D,
  b: Battle,
  t: number,
  y: number,
) {
  const phase = cloudPhase(b, t);
  if (!phase) return;
  const { age, depth } = phase;
  const reduced = ctx.canvas.closest(".reduced");
  const time = reduced ? 0 : age / 1000;
  ctx.save();
  ctx.translate(0, y - 0.54);
  for (const [x, h, w, size, speed] of banks) {
    const spread = reduced ? 0 : (1 - depth) * 1.45;
    const dx = x + Math.sign(x) * spread + speed * Math.sin(time * 1.85 + x);
    const dy = h + 0.13 * Math.sin(time * 2 + speed * 6);
    ctx.globalAlpha = depth * (size < 2 ? 0.52 : 0.91);
    ctx.drawImage(puff, dx - w / 2, dy - size / 2, w, size);
  }
  ctx.restore();
}
