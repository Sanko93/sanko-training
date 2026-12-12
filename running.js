import { dateKey } from "./plan.js";
import { monday, weekday } from "./schedule.js";

export const runs = {
  easy: {
    name: "Run & walk",
    work: 60,
    recovery: 90,
    rounds: 6,
    pace: "Jog lightly. You should be able to speak in sentences.",
  },
  short: {
    name: "Short intervals",
    work: 30,
    recovery: 90,
    rounds: 8,
    pace: "Run briskly with control. Leave enough in reserve for the next round.",
  },
  long: {
    name: "Long intervals",
    work: 180,
    recovery: 120,
    rounds: 4,
    pace: "Run at a steady effort you can repeat. Ease off if you can’t speak a short phrase.",
  },
  steady: {
    name: "Steady run",
    work: 1200,
    recovery: 0,
    rounds: 1,
    pace: "Settle into a comfortable pace. Walk whenever you need to.",
  },
};
export const clock = (s) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
export function stages(id) {
  const { work, recovery, rounds, pace } = runs[id];
  const list = [
    {
      title: "Warm up",
      seconds: 300,
      cue: "Walk easily, then build to a brisk walk.",
    },
  ];
  for (let n = 1; n <= rounds; n++) {
    list.push({ title: "Run", seconds: work, cue: pace, round: n });
    if (recovery)
      list.push({
        title: "Walk",
        seconds: recovery,
        cue: "Slow to a comfortable walk and catch your breath.",
        round: n,
      });
  }
  list.push({
    title: "Cool down",
    seconds: 300,
    cue: "Walk and gradually ease the pace down.",
  });
  return list;
}
export const lengthOf = (id) => stages(id).reduce((n, s) => n + s.seconds, 0);
export function position(run, now = Date.now()) {
  const list = stages(run.id),
    total = lengthOf(run.id);
  const ms = Math.min(
    total * 1000,
    run.bank + (run.since == null ? 0 : Math.max(0, now - run.since)),
  );
  const elapsed = Math.floor(ms / 1000);
  let left = elapsed;
  const index = list.findIndex((s) => {
    if (left < s.seconds) return true;
    left -= s.seconds;
    return false;
  });
  return {
    elapsed,
    total,
    ms,
    index,
    current: list[index],
    next: list[index + 1],
    remaining: index < 0 ? 0 : list[index].seconds - left,
  };
}
export const defaultRunDays = {
  easy: 2,
  intervals: 5,
  mode: "alternate",
  first: "2026-12-07",
};
const jennyRuns = { ...defaultRunDays, easy: 1, intervals: 5, mode: "short" };
export const runsFor = db => db.profile === "jenny" ? jennyRuns : defaultRunDays;
export function scheduledRun(db, day, index) {
  const start = dateKey(monday(day));
  const rule = db.runRules?.find((r) => r.first <= start) || runsFor(db);
  if (start < rule.first || index !== null) return null;
  if (weekday(day) === rule.easy) return "easy";
  if (weekday(day) !== rule.intervals) return null;
  if (rule.mode !== "alternate") return rule.mode;
  return Math.round(
    (Date.parse(start) - Date.parse(rule.anchor || rule.first)) / 604800000,
  ) % 2
    ? "long"
    : "short";
}
