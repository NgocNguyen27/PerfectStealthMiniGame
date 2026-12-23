export const cycle = 5800;
export const impact = 3360;
export function replayFrame(ms: number) {
  const lap = Math.floor(ms / cycle);
  const t = ms % cycle;
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const ease = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
  const reverse = t >= 160 && t < 680;
  // The final 120 ms of flight and first 80 ms of the impact run at 0.1x.
  const start = lap === 0 ? 0 : 1450;
  const offset =
    t < 160
      ? start
      : t < 680
        ? start - (1000 + start) * ease((t - 160) / 520)
        : t < 1280
          ? t - 1680
          : t < 2160
            ? -400 + ((t - 1280) * 280) / 880
            : t < 4160
              ? (t - impact) * 0.1
              : 80 + ((t - 4160) * 1370) / 1640;
  // Use one optical zoom for both the 3D view and the painted background.
  const push = ease((t - 680) / (impact - 680));
  const pull = ease((t - 4160) / (cycle - 4160));
  const zoom = 1 + 0.3 * push * (1 - pull);
  return { lap, t, reverse, offset, zoom };
}
export type ReplayFrame = ReturnType<typeof replayFrame>;
