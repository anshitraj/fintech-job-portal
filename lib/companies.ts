import startups from "./startups.json" with { type: "json" };
import { sources } from "./sources.mjs";
import { hiringStats, type HiringStats } from "./catalog.ts";

export const monitored = new Set(sources.map((s) => s.company));
export const profiles = new Map(startups.map((s) => [s.name, s]));

// No hidden signals, paid boosts or investor prestige. All inputs use the
// same currently visible rows as the job board, including its expiry window.
export function hiringScore(stats?: HiringStats) {
  if (!stats?.total) return null;
  const inputs: [string, number, number][] = [
    ["Posted in the past 30 days", stats.recent, 3],
    ["Annual pay disclosed", stats.paid, 3],
    ["Work arrangement stated", stats.mode, 2],
    ["Location stated", stats.place, 1],
    ["Employment type stated", stats.contract, 1],
  ];
  const factors = inputs.map(([label, count, weight]) => ({
    label,
    count,
    weight,
    points: (count / stats.total) * weight,
  }));
  const value = Math.round(factors.reduce((sum, f) => sum + f.points, 0) * 10) / 10;
  return { value, factors };
}

export function directory() {
  const current = new Map(hiringStats().map((r) => [r.company, r]));
  return [...new Set([...profiles.keys(), ...current.keys()])].map((name) => {
    const company = profiles.get(name);
    const active = current.get(name);
    return {
      name,
      domain: company?.domain ?? active!.domain,
      sector: company?.sector ?? active!.sector,
      country: company?.country ?? "",
      stage: company?.stage ?? "",
      batch: company?.batch ?? "",
      round: company?.round ?? "",
      total: active?.total ?? 0,
      score: hiringScore(active)?.value ?? null,
    };
  });
}
