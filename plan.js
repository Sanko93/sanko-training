// [exercise, working sets, minimum reps, maximum reps]
export const plan = [
  [
    "Upper A",
    "Chest, back & arms",
    [
      [17, 3, 8, 10],
      [50, 3, 8, 12],
      [103, 2, 10, 12],
      [145, 2, 8, 12],
      [2, 2, 12, 15],
      [3, 2, 10, 15],
      [52, 2, 10, 15],
    ],
  ],
  [
    "Lower A",
    "Quads, hamstrings & core",
    [
      [28, 3, 8, 12],
      [49, 3, 8, 10],
      [24, 2, 8, 10],
      [26, 2, 10, 12],
      [34, 2, 12, 15],
      [1, 2, 10, 12],
    ],
  ],
  [
    "Upper B",
    "Back, chest & shoulders",
    [
      [17, 3, 10, 12],
      [104, 3, 8, 12],
      [11, 2, 10, 14],
      [43, 2, 12, 15],
      [4, 2, 12, 15],
      [51, 2, 10, 12],
      [21, 2, 10, 12],
    ],
  ],
  [
    "Lower B",
    "Glutes, legs & core",
    [
      [29, 3, 8, 10],
      [53, 3, 10, 12],
      [27, 2, 10, 14],
      [0, 2, 12, 15],
      [6, 2, 10, 15],
      [5, 2, 10, 12],
    ],
  ],
];
export const jennyPlan = [
  ["Legs & push", "Quads, glutes, chest & back", [
    [28, 3, 8, 12], [17, 3, 8, 12], [50, 3, 8, 12],
    [0, 2, 12, 15], [38, 2, 8, 10],
  ]],
  ["Glutes & pull", "Glutes, hamstrings, back & shoulders", [
    [49, 3, 8, 10], [7, 3, 8, 12], [19, 2, 8, 12],
    [53, 2, 10, 15], [1, 2, 10, 12],
  ]],
  ["Full body", "Legs, glutes, chest, back & core", [
    [24, 2, 8, 10], [10, 3, 8, 12], [104, 3, 8, 12],
    [26, 2, 10, 15], [5, 2, 10, 12],
  ]],
];
export const planFor = db => db.profile === "jenny" ? jennyPlan : plan;
export function session(index, programme = plan) {
  return {
    index,
    started: Date.now(),
    moves: programme[index][2].map(([id, count, lo, hi]) => ({
      id,
      lo,
      hi,
      sets: Array.from({ length: count }, () => ({
        load: "",
        reps: "",
        done: false,
      })),
    })),
  };
}
export const total = (s) => s.moves.reduce((n, m) => n + m.sets.length, 0);
export const completed = (s) =>
  s.moves.reduce((n, m) => n + m.sets.filter((x) => x.done).length, 0);
export const dateKey = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");

// History is newest first. Keep each equipment variation and unit separate.
export function weightHistory(history, id, unit) {
  const sessions = [], counts = new Map();
  for (const h of history) {
    if (h.runId || h.classId || h.unit !== unit) continue;
    const sets = h.moves.filter(m => m.id === id).flatMap(m => m.sets)
      .filter(x => x.done && x.load !== "" && x.load != null &&
        Number.isFinite(Number(x.load)) && Number(x.load) >= 0);
    if (!sets.length) continue;
    sessions.push({end: h.end, sets});
    // First encountered wins ties, starting with the most recent checked set.
    for (const x of sets.toReversed()) {
      const load = Number(x.load);
      counts.set(load, (counts.get(load) || 0) + 1);
    }
    if (sessions.length === 5) break;
  }
  const usual = [...counts].sort((a,b) => b[1] - a[1])[0]?.[0];
  return {sessions, usual};
}

export const moveDone = m => m.sets.length > 0 && m.sets.every(x => x.done);
export const liftDone = s => !s.runId && !s.classId && s.moves.length > 0 && s.moves.every(moveDone);
export function stampCard(history) {
  const count = history.filter(liftDone).length;
  return { count, round: Math.ceil(count / 7) || 1, stamps: count ? (count - 1) % 7 + 1 : 0 };
}
