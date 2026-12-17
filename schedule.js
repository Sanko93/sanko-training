import { dateKey, planFor } from "./plan.js";
export const names = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const weekday = (d) => (d.getDay() + 6) % 7;
export function plus(d, n) {
  const copy = new Date(d);
  copy.setHours(12, 0, 0, 0);
  copy.setDate(copy.getDate() + n);
  return copy;
}
export const monday = (d) => plus(d, -weekday(d));
// Count calendar days rather than elapsed hours across DST changes.
const ordinal = (d) =>
  Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
export const defaultDays = [0, 1, 3, 4];
export function slots(db, d) {
  const start = monday(d),
    key = dateKey(start);
  const rule = (db.schedules || []).find((r) => r.from <= key);
  const days = rule?.days || (db.profile === "jenny" ? [0, 2, 4] : defaultDays);
  const weeks = rule
    ? (ordinal(start) - ordinal(new Date(rule.from + "T12:00:00"))) / 7
    : 0;
  return names.map((_, i) => {
    const position = days.indexOf(i);
    return position === -1
      ? null
      : (position + weeks * days.length + (rule?.first || 0)) % planFor(db).length;
  });
}
export function schedule(db, d) {
  const start = monday(d),
    end = plus(start, 7);
  const logs = db.history.filter(
    (h) =>
      h.end >=
        +new Date(start.getFullYear(), start.getMonth(), start.getDate()) &&
      h.end < +new Date(end.getFullYear(), end.getMonth(), end.getDate()),
  );
  const days = slots(db, start).map((index, i) => {
    const day = plus(start, i),
      key = dateKey(day);
    const logged = logs.filter((h) => dateKey(new Date(h.end)) === key);
    const match =
      index === null
        ? null
        : logs.find((h) => !h.label && h.index === index) ||
          logged.find((h) => h.classId && h.replacesDay === key) ||
          null;
    return { day, key, index, logged, match };
  });
  return {
    start,
    days,
    logs,
    done: days.filter((x) => x.match).length,
    count: days.filter((x) => x.index !== null).length,
  };
}
export function nextLift(db, after) {
  for (let i = 1; i <= 14; i++) {
    const day = plus(after, i);
    const item = schedule(db, day).days[weekday(day)];
    if (item.index !== null && !item.match) return item;
  }
}
export function setDays(db, days, now) {
  const from = dateKey(monday(now));
  const first =
    days.length < planFor(db).length
      ? (slots(db, now).find((index) => index !== null) ?? 0)
      : 0;
  db.schedules = [
    { from, days, first },
    ...(db.schedules || []).filter((r) => r.from < from),
  ];
}
