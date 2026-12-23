// Anonymous aggregates for this station. A completed match ends at the
// deciding hit, including any time spent between rounds, never the final replay.
export type StationStats = {
  day: string;
  matches: number;
  duration: number;
  streak: number;
  shutdowns: number;
  recent: number[];
};

export function emptyStats(day: string): StationStats {
  return { day, matches: 0, duration: 0, streak: 0, shutdowns: 0, recent: [] };
}

export function currentStats(stats: StationStats, day: string, at: number) {
  const recent = stats.recent.filter((t) => t > at - 3600000 && t <= at);
  return { ...(stats.day === day ? stats : emptyStats(day)), recent };
}

export function completeMatch(
  stats: StationStats,
  day: string,
  at: number,
  elapsed: number,
  streak: number,
  shutdown: boolean,
) {
  const next = currentStats(stats, day, at);
  next.recent.push(at);
  next.matches++;
  next.duration += Math.max(0, elapsed);
  next.streak = Math.max(next.streak, streak);
  if (shutdown) next.shutdowns++;
  return next;
}

const key = "ps-station";
export function loadStats(day: string) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "null");
    if (
      data &&
      Array.isArray(data.recent) &&
      data.recent.every(Number.isFinite) &&
      [data.matches, data.duration, data.streak, data.shutdowns].every(
        Number.isFinite,
      )
    )
      return currentStats(data, day, Date.now());
  } catch {}
  return emptyStats(day);
}
export function saveStats(stats: StationStats) {
  try {
    localStorage.setItem(key, JSON.stringify(stats));
  } catch {}
}
