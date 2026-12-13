/** Local play totals. A future host endpoint can replace saveStats(); this never throws. */

const KEY = "perpboy_v5_stats";

export interface PlayStats {
  plays: number;
  clears: number;
  lastScore: number;
  lastLevel: number;
  clearedAll: boolean;
}

const EMPTY: PlayStats = { plays: 0, clears: 0, lastScore: 0, lastLevel: 1, clearedAll: false };

function num(v: unknown): number {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function loadStats(): PlayStats {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY };
    const o = JSON.parse(raw) as Partial<PlayStats>;
    const level = num(o.lastLevel);
    return {
      plays: num(o.plays),
      clears: num(o.clears),
      lastScore: num(o.lastScore),
      lastLevel: level >= 1 && level <= 5 ? level : 1,
      clearedAll: o.clearedAll === true,
    };
  } catch {
    return { ...EMPTY };
  }
}

function saveStats(stats: PlayStats): PlayStats {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(stats));
  } catch {
    /* storage unavailable */
  }
  return stats;
}

export function recordPlay(): PlayStats {
  const stats = loadStats();
  stats.plays += 1;
  return saveStats(stats);
}

export function recordFinish(score: number, level: number, clearedAll: boolean): PlayStats {
  const stats = loadStats();
  stats.lastScore = Math.max(0, Math.floor(score));
  stats.lastLevel = level >= 1 && level <= 5 ? level : 1;
  stats.clearedAll = clearedAll;
  if (clearedAll) stats.clears += 1;
  return saveStats(stats);
}
