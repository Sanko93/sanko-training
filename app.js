import {
  clock,
  lengthOf,
  position,
  scheduledRun,
  runs,
  runsFor,
} from "./running.js";
import {
  names,
  monday,
  weekday,
  plus,
  schedule,
  slots,
  nextLift,
  setDays,
} from "./schedule.js";
import icons from "./icons.js";
import { moveDone, liftDone, stampCard, weightHistory, planFor, session as createSession, total, completed, dateKey } from "./plan.js";
const phoneBuild = document.querySelector('link[rel="manifest"]');
function phoneStatus() {
  if (!phoneBuild) return "";
  if (!isSecureContext) return "Wi-Fi preview only. Keep your Mac awake and connected.";
  return offlineStatus;
}
let offlineStatus = "Preparing offline access…";
function setStatus(message) {
  offlineStatus = message;
  const label = document.querySelector("#phoneStatus");
  if (label) label.textContent = message;
}
if (phoneBuild && isSecureContext) {
  if ("serviceWorker" in navigator) {
    const sw = navigator.serviceWorker;
    // Avoid interrupting a workout, timer or open editor when a release arrives.
    if (sw.controller) sw.addEventListener("controllerchange", () => {
      if (location.hash || document.querySelector("dialog[open]") ||
          document.querySelector(".training, .runScreen")) {
        setStatus("Update ready. Reopen the app after your session.");
      } else location.reload();
    }, {once:true});
    sw.register("./sw.js?profiles=1", {updateViaCache:"none"})
      .then(reg => {
        document.addEventListener("visibilitychange", () => {
          if (!document.hidden && navigator.onLine) reg.update().catch(() => {});
        });
        return sw.ready;
      })
      .then(() => setStatus("Ready offline. Videos need internet."))
      .catch(() => setStatus("Offline setup failed. Reopen while online."));
  } else setStatus("Offline access unavailable in this browser.");
}
document.addEventListener("error", event => {
  if (event.target.matches?.(".poster img")) event.target.hidden = true;
}, true);
const ex = await (await fetch("exercises.json")).json();
const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog");
const icon = (n) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24">${icons[n]}</svg>`;
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (action, label, cls = "", aria = "") =>
  `<button class="${cls}" data-act="${action}" ${aria ? 'aria-label="' + esc(aria) + '"' : ""}>${label}</button>`;
const profileKey = "urban7-profile";
const jenny = localStorage.getItem(profileKey) === "jenny";
const person = jenny ? "Jenny" : "Sanko";
const key = jenny ? "urban7-jenny-v1" : "sanko-log-v1";
let db = JSON.parse(localStorage.getItem(key) || "null") || {
  history: [],
  next: 0,
  unit: "kg",
  active: null,
};
db.profile = person.toLowerCase();
const plan = planFor(db);
const session = index => createSession(index, plan);
const defaultRunDays = runsFor(db);
for (const button of document.querySelectorAll(".people button")) {
  button.setAttribute("aria-pressed", String(button.dataset.act === "profile:" + db.profile));
}
const hashes = {
  cardio: "#treadmill",
  station: "#cables",
  weekly: "#week",
  library: "#exercises",
  history: "#history",
  home: "",
  workout: "#workout",
};
function route() {
  const page =
    Object.keys(hashes).find((k) => hashes[k] === location.hash) || "home";
  return page === "workout" && !db.active ? "home" : page;
}
let view = route(),
  selected = db.active?.index ?? db.next,
  query = "",
  group = "",
  equipment = "",
  messageTimer;
const save = () => {
  try {
    localStorage.setItem(key, JSON.stringify(db));
    return true;
  } catch {
    notify("Storage full. Export your log before closing.", true);
  }
};
function notify(t, persist = false) {
  clearTimeout(messageTimer);
  $("#toast").textContent = t;
  if (!persist)
    messageTimer = setTimeout(() => ($("#toast").textContent = ""), 2900);
}
const cable = (e) => /^(Rope|Handle|Two handles)/.test(e.kit);
const detail = (e) => e.muscles.join(" · ");
const date = (t) =>
  new Date(t).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
const side = (e) => (e.flags.includes("side") ? " per side" : "");
const body = (e) => e.flags.includes("body");
const target = (m) => `${m.sets.length} × ${m.lo}–${m.hi}${side(ex[m.id])}`;
const poster = (id, large = false) =>
  `<span class="poster ${large ? "large" : ""}"><img loading="lazy" referrerpolicy="no-referrer" src="https://i.ytimg.com/vi/${ex[id].video}/mqdefault.jpg" alt=""><i>${icon("play")}</i></span>`;
const panels = [];
function sheet(title, html) {
  if (!dialog.open) panels.length = 0;
  else
    panels.push({
      html: dialog.innerHTML,
      scroll: dialog.scrollTop,
      focus: document.activeElement?.dataset.act,
    });

  dialog.innerHTML = `<div class="sheethead">${panels.length ? btn("backPanel", icon("arrow-left"), "square", "Back") : ""}<h2 id="title">${esc(title)}</h2>${btn("close", icon("x"), "square", "Close")}</div><div class="sheetbody">${html}</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector("button").focus({ preventScroll: true });
}
dialog.onclose = () => {
  if (!dialog.open) {
    panels.length = 0;
    dialog.replaceChildren();
  }
};
const heading = (a, b) => `<div class="section"><h2>${a}</h2>${b || ""}</div>`;
let focused = new Date(),
  weekOffset = 0;
const todayKey = () => dateKey(new Date());
const dayName = (d) => names[weekday(d)];
const shortDate = (d) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const range = (w) => shortDate(w.start) + " – " + shortDate(w.days[6].day);
const progressText = (w) => {
  const hasClass = w.days.some((d) => d.match?.classId);
  return `${w.done} of ${w.count} ${hasClass ? "sessions" : "lifts"} logged`;
};
function week() {
  const w = schedule(db, new Date());
  const classes = w.logs.filter((h) => h.classId);
  return `<div class="week">${heading("This week", btn("weekly", "View plan " + icon("arrow-right"), "text"))}<p>${progressText(w)} · ${w.logs.reduce((n, h) => n + completed(h), 0)} sets</p>${classes.length ? `<p>Gym classes · ${classes.length === 1 ? esc(classes[0].label) : classes.length + " logged"} this week</p>` : ""}${w.logs.some((h) => h.runId) ? `<p>Treadmill · ${clock(w.logs.reduce((n, h) => n + (h.seconds || 0), 0))} this week</p>` : ""}</div>`;
}
function calendar(w) {
  return `<div class="datebar">${w.days
    .map(({ day, key, index, match, logged }, i) => {
      const selectedDay = key === dateKey(focused);
      const ran = logged.some((h) => h.runId);
      const classed = logged.find((h) => h.classId);
      const name = match?.classId
        ? match.label
        : classed && index === null
          ? classed.label
          : scheduledRun(db, day, index)
            ? "Run"
            : index === null
              ? "Rest"
              : plan[index][0];
      return `<button data-act="day:${i}" aria-pressed="${selectedDay}" aria-label="${esc(date(day) + ", " + name + (match || classed ? ", logged" : ""))}" class="${selectedDay ? "chosenDay" : ""} ${key === todayKey() ? "now" : ""}"><span>${dayName(day).slice(0, 3)}</span><b>${day.getDate()}</b><span>${match || ((ran || classed) && index === null) ? icon("check") : esc(name.split(" ")[0])}</span></button>`;
    })
    .join("")}</div>`;
}
function roster(w) {
  return `<div class="roster">${w.days
    .map(({ day, index, match, logged, key }, i) => {
      const today = key === todayKey(),
        rest = index === null;
      const runId = scheduledRun(db, day, index);
      const status = match
        ? dateKey(new Date(match.end)) === key
          ? "Logged"
          : "Logged " + shortDate(new Date(match.end))
        : "";
      const replaced = match?.classId;
      const extraLogged = logged.filter(
        (h) => h !== match && (h.label || h.index !== index),
      );
      return btn(
        "openDay:" + i,
        `<span class="stamp">${dayName(day).slice(0, 3)}<b>${day.getDate()}</b></span><span class="description"><strong>${replaced ? esc(match.label) : runId ? runs[runId].name : rest ? "Rest day" : plan[index][0]}${today ? "<em>Today</em>" : ""}</strong><small>${replaced ? "Gym class · replaced " + plan[index][0] : runId ? "Optional treadmill · " + runDuration(runId) : rest ? "Recovery or an easy walk" : plan[index][1]}</small>${status ? `<small class="logged">${icon("check")} ${status}${replaced ? (match.minutes ? " · " + match.minutes + " min" : "") : " · " + completed(match) + "/" + total(match) + " sets"}</small>` : ""}${extraLogged
          .map((h) => `<small class="${h.classId ? "logged" : ""}">${h.classId ? icon("check") + " " : ""}Logged · ${esc(sessionName(h))}${h.classId && h.minutes ? " · " + h.minutes + " min" : ""}</small>`)
          .join("")}</span>${icon("chevron-right")}`,
        `dayRow ${today ? "present" : ""} ${rest && !runId && !extraLogged.length ? "off" : ""}`,
      );
    })
    .join("")}</div>`;
}
function muscleSummary(w) {
  const groups = new Map();
  function entry(id) {
    const name = ex[id].muscles[0];
    if (!groups.has(name))
      groups.set(name, { planned: 0, logged: 0, days: new Set(), records: [] });
    return groups.get(name);
  }
  for (const { day, index } of w.days) {
    if (index === null) continue;
    for (const [id, n] of plan[index][2]) {
      const v = entry(id);
      v.planned += n;
      v.days.add(dayName(day).slice(0, 3));
    }
  }
  for (const h of w.logs)
    for (const m of h.moves) {
      const n = m.sets.filter((x) => x.done).length;
      if (!n) continue;
      const v = entry(m.id);
      v.logged += n;
      v.records.push({ id: m.id, n, day: date(h.end) });
    }
  return groups;
}
function muscleList(w) {
  const groups = muscleSummary(w);
  return `<section class="targets"><h2>Muscle groups</h2><p>Logged / planned sets by primary muscle. Tap a group for exercises.</p>${[
    ...groups,
  ]
    .sort((a, b) => b[1].planned - a[1].planned)
    .map(([g, v]) =>
      btn(
        "muscle:" + g,
        `<span><strong>${g}</strong><small>${[...v.days].join(" · ") || "Extra"}</small></span><span class="track"><i style="width:${v.planned ? Math.min(100, (100 * v.logged) / v.planned) : 0}%"></i></span><b>${v.logged} / ${v.planned || "–"}</b>${icon("chevron-right")}`,
        "muscleRow",
        g + ", " + v.logged + " logged, " + v.planned + " planned sets",
      ),
    )
    .join("")}</section>`;
}
function muscleDetail(g) {
  const w = schedule(db, plus(new Date(), weekOffset * 7));
  const v = muscleSummary(w).get(g);
  const logged = v.records.length
    ? heading("Logged sets") +
      v.records
        .map((r) =>
          row(
            r.id,
            null,
            null,
            r.day + " · " + r.n + (r.n === 1 ? " set" : " sets"),
          ),
        )
        .join("")
    : "";
  sheet(
    g + " · " + range(w),
    `<p>${v.logged} sets logged · ${v.planned} planned</p>` +
      w.days
        .map(({ day, index }) => {
          if (index === null) return "";
          const moves = session(index).moves.filter(
            (m) => ex[m.id].muscles[0] === g,
          );
          return moves.length
            ? heading(dayName(day) + " · " + plan[index][0]) +
                moves.map((m) => row(m.id, null, null, target(m))).join("")
            : "";
        })
        .join("") +
      logged,
  );
}
let muscleMode = false;
function weekly() {
  const w = schedule(db, plus(new Date(), weekOffset * 7));
  main.innerHTML = `<div class="planner"><div class="planTitle"><h1>Weekly plan</h1>${btn("editDays", icon("settings-2") + " Edit days", "dark")}</div>
 <div class="weekControls">${btn("shift:-1", icon("arrow-left"), "square", "Previous week")}${btn("thisWeek", `<strong>${range(w)}</strong><small>${weekOffset ? "Return to this week" : "This week"}</small>`, "rangeButton")}${btn("shift:1", icon("arrow-right"), "square", "Next week")}</div>
 <div class="weekSwitch"><button data-act="daysMode" aria-pressed="${!muscleMode}">Days</button><button data-act="musclesMode" aria-pressed="${muscleMode}">Muscle groups</button></div>
 <div class="planGrid ${muscleMode ? "showMuscles" : ""}"><section class="weekCard"><div class="planProgress">${progressText(w)}<span>${jenny ? "3-day full body" : w.count === 3 ? "3-day rotation" : "4-day split"}</span></div>${roster(w)}<div class="runLink">${btn("addClass", icon("plus") + " Log gym class", "text")}${btn("cardio", icon("activity") + " Treadmill", "text")}${btn("runDays", "Edit runs", "text")}</div></section>
 <div>${muscleList(w)}${btn("guide", "Training & recovery guide " + icon("chevron-right"), "choice")}</div></div></div>`;
}
function editDays() {
  const current = slots(db, new Date());
  sheet(
    "Training days",
    `<p>Choose ${jenny ? "three days, ideally with a day between lifts" : "three or four days"}. The schedule repeats from this week. Your saved workouts stay in History.</p><div class="dayChoices">${names.map((name, i) => `<label><input type="checkbox" value="${i}" ${current[i] !== null ? "checked" : ""}>${name}<span></span></label>`).join("")}</div><p id="hint" role="status"></p>${btn("saveDays", "Save schedule", "lime")} ${btn("close", "Cancel", "text")}`,
  );
  const updateChoices = () => {
    const days = checkedDays();
    const valid = days.length === 3 || (!jenny && days.length === 4);
    const preview = { profile: db.profile, schedules: db.schedules };
    if (valid) setDays(preview, days, new Date());
    const indices = slots(preview, new Date());
    dialog
      .querySelectorAll(".dayChoices span")
      .forEach(
        (el, i) =>
          (el.textContent = valid
            ? indices[i] === null
              ? "Rest"
              : plan[indices[i]][0]
            : ""),
      );
    $("#hint").textContent = jenny
      ? valid ? "Your three workouts repeat each week." : "Choose three lifting days."
      : valid
      ? days.length === 3
        ? "Three days selected. The fourth workout rolls into next week."
        : "Four days selected. Upper and lower body alternate."
      : "Select three or four training days to save.";
    dialog.querySelector("[data-act=saveDays]").disabled = !valid;
  };
  $(".dayChoices").onchange = updateChoices;
  updateChoices();
}
function checkedDays() {
  return Array.from(
    dialog.querySelectorAll(".dayChoices input:checked"),
    (el) => Number(el.value),
  );
}
function rail(w) {
  return `<aside><section class="weekCard">${heading("Your week", btn("weekly", "Full plan " + icon("arrow-right"), "text"))}${roster(w)}</section>${btn("station", `<img src="img/cable.jpg" alt=""><span><strong>Cable station</strong><small>${cableIds.length} exercises · 4 workouts</small></span>${icon("arrow-right")}`, "station")}</aside>`;
}
function row(id, j, m, caption) {
  const e = ex[id];
  return `<div class="row">${btn("demo:" + id, poster(id) + `<span><strong>${e.name}</strong><small>${m ? target(m) + " · " + e.muscles[0] : caption || detail(e)}</small></span>`, "info", "Watch " + e.name)}${m ? `<span class="kit">${e.kit}</span>${btn("swap:" + j, icon("repeat-2"), "square", "Swap " + e.name)}` : btn("demo:" + id, icon("chevron-right"), "square", "Details for " + e.name)}</div>`;
}
let draft,
  manual = false;
// Rotate by calendar week so revisiting a day keeps its line.
const lines = {
  upper: ["The cables missed you, Sanko.", "Sleeves are getting nervous.", "Urban 7 called. You’re on the ropes."],
  glutes: ["The stairs have been warned.", "Glutes on duty. Lift on standby.", "Your hamstrings have plans tomorrow."],
  lower: ["Leg day. Unfortunately.", "The lift home is looking tempting.", "Tomorrow’s stairs have entered the chat."],
  rest: ["Today’s heavy lift? The duvet.", "Even the cables get a day off.", "The sofa finally made the programme."],
  short: ["Thirty seconds. How long could it be?", "Brief bursts of questionable judgement.", "Fast feet. Very slow clock."],
  long: ["Three minutes is a long song.", "The clock’s taking its time today.", "A fine day to get nowhere fast."],
  easy: ["A little jog. A little stroll. Very civilised.", "Walking breaks are in the contract.", "Sanko, the scenic route is indoors."],
  steady: ["Same view. Different playlist.", "Urban 7’s longest road to nowhere.", "All that running and still in Urban 7."],
  logged: ["Already logged. Admiring your work?", "Look at you, keeping receipts.", "It’s in the books, Sanko."],
  resume: ["Back for the sequel, Sanko?", "Right where you left it.", "And now, back to the main event."],
};
function dayLine(kind, day) {
  if (db.banter === false) return "";
  const week = Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 604800000);
  const choices = lines[kind];
  return `<div class="banter">${choices[week % choices.length].replace("Sanko", person)}</div>`;
}
function home() {
  const w = schedule(db, focused);
  const item = w.days[weekday(focused)];
  const isToday = item.key === todayKey();
  if (!manual) selected = item.index;
  const active = db.active?.index === selected && !db.active?.label;
  const rest = selected === null;
  const match = manual ? null : item.match;
  const next = nextLift(db, focused);
  const title = (isToday ? "Today" : "Preview") + " · " + date(focused);
  if (!rest && (!draft || draft.index !== selected)) draft = session(selected);
  const s = rest ? null : active ? db.active : draft;
  const ran = item.logged.find((h) => h.runId);
  const gymClass = match?.classId
    ? match
    : rest
      ? item.logged.find((h) => h.classId)
      : null;
  const runId = rest && !gymClass ? scheduledRun(db, focused, selected) : null;
  const name = gymClass
    ? esc(gymClass.label)
    : runId
      ? runs[runId].name
      : rest
        ? "Rest day"
        : plan[selected][0];
  const focus = gymClass
    ? gymClass.notes
      ? esc(gymClass.notes)
      : gymClass.index != null && plan[gymClass.index]
        ? "Gym class · instead of " + plan[gymClass.index][0]
        : "Manual gym class"
    : runId
      ? pattern(runId)
      : rest
        ? "Take it easy or go for a walk."
        : plan[selected][1];
  const nextAction = next
    ? btn(
        "nextDay",
        `View ${plan[next.index][0]} · ${dayName(next.day).slice(0, 3)} ` +
          icon("arrow-right"),
        "lime",
      )
    : "";
  const action = db.run
    ? btn("cardio", "Return to run " + icon("arrow-right"), "lime")
    : db.active
      ? btn(
          "resume",
          "Resume " + esc(sessionName(db.active)) + icon("arrow-right"),
          "lime",
        )
      : runId && ran
        ? btn("history", "View run log " + icon("arrow-right"), "lime")
        : runId
          ? btn(
              "previewRun:" + runId,
              "View run " + icon("arrow-right"),
              "lime",
            )
          : rest || match || gymClass
            ? nextAction
            : btn(
                "start",
                (isToday ? "Start workout" : "Train now") + icon("arrow-right"),
                "lime",
              );
  const heroKind = gymClass
    ? "runHero recovery"
    : runId
      ? "runHero recovery"
      : rest
        ? "recovery"
        : (jenny ? selected !== 2 : selected % 2)
          ? "lower"
          : "upper";
  const heroMeta = gymClass
    ? icon("check") +
      " Logged" +
      (gymClass.minutes ? " · " + gymClass.minutes + " min" : "") +
      (gymClass.index != null && plan[gymClass.index]
        ? " · Replaced " + plan[gymClass.index][0]
        : " · Extra session")
    : runId && ran
      ? icon("check") + " Logged · " + clock(ran.seconds)
      : runId
        ? icon("clock-3") + " Optional · " + runDuration(runId)
        : rest
          ? icon("calendar-days") + " Next lift · " + (next ? shortDate(next.day) : "See plan")
          : match
            ? icon("check") + " Logged " + shortDate(new Date(match.end)) + " · " + completed(match) + " of " + total(match) + " sets"
            : icon("clock-3") + (jenny ? " 35–45 min " : " 40–55 min ") + icon("dumbbell") + " " + s.moves.length + " exercises";
  main.innerHTML = `<div class="layout dashboard"><div class="primary">
 <div class="weekTop">${isToday ? '<strong class="rangeLink">This week</strong>' : btn("thisWeek", icon("arrow-left") + " Today", "rangeLink")}${btn("weekly", "Weekly plan " + icon("calendar-days"), "text")}</div>
 ${calendar(w)}
 <section class="hero ${heroKind}"><div class="eyebrow"><i></i>${active ? "In progress" : manual ? "Choose a workout" : title}</div><h1>${name}</h1><p>${focus}</p>
 <div class="meta">${heroMeta}</div>
 ${dayLine(active || (runId && db.run?.id === runId) ? "resume" : match || gymClass || (runId && ran) ? "logged" : runId || (rest ? "rest" : jenny ? ["lower", "glutes", "upper"][selected] : selected % 2 ? "lower" : "upper"), focused)}
 ${action}</section>
 <div class="sessionLinks">${btn("plan", icon("repeat-2") + " Choose workout", "text")}${btn("addClass", icon("plus") + " Log class", "text")}${btn("cardio", icon("activity") + " Treadmill", "text")}</div>
 ${
   gymClass
     ? `<section class="classSummary">${heading("Gym class logged", btn("removeClass:" + gymClass.end, "Remove class", "text"))}<p>${gymClass.index != null && plan[gymClass.index] ? `Counted in place of <strong>${plan[gymClass.index][0]}</strong> in this week’s plan.` : "Logged as an extra gym class on this day."}${gymClass.minutes ? " Duration: " + gymClass.minutes + " min." : ""}</p>${gymClass.notes ? `<p>${esc(gymClass.notes)}</p>` : ""}</section><section class="weekCard mobileRoster">${heading("Your week", btn("editDays", "Edit days", "text"))}${roster(w)}</section>`
     : rest
       ? `<section class="weekCard mobileRoster">${heading("Your week", btn("editDays", "Edit days", "text"))}${roster(w)}</section><section class="restNext">${heading("Next workout")}${next ? btn("nextDay", `<span><strong>${plan[next.index][0]} · ${shortDate(next.day)}</strong><small>${plan[next.index][1]}</small></span>` + icon("arrow-right"), "choice") : ""}</section>`
       : `${heading("Exercises", `<small>${total(s)} working sets</small>`)}
 <div class="rows">${s.moves.map((m, j) => row(m.id, j, m)).join("")}</div>`
 }</div>${rail(w)}</div>`;
}
function focusDay(day) {
  focused = day;
  manual = false;
  weekOffset = 0;
  go("home");
}
function library() {
  main.innerHTML = `<h1>Exercise library</h1>${db.active ? btn("resume", "Resume " + sessionName(db.active) + icon("arrow-right"), "resume") : ""}<div class="filters"><label>${icon("search")}<input id="query" type="search" aria-label="Search exercises" placeholder="Search exercises" value="${esc(query)}"></label><select aria-label="Muscle group" id="group"><option value="">All muscles</option>${options([...new Set(Object.values(ex).flatMap((e) => e.muscles))].sort(), group)}</select><select aria-label="Equipment" id="equipment"><option value="">All equipment</option>${options(["Cable station", "Rope", "Handles", "Dumbbells", "Barbells", "Machines", "Bodyweight"], equipment)}</select></div><div id="results"></div>`;
  $("#query").oninput = (e) => {
    query = e.target.value;
    results();
  };
  $("#group").onchange = (e) => {
    group = e.target.value;
    results();
  };
  $("#equipment").onchange = (e) => {
    equipment = e.target.value;
    results();
  };
  results();
}
function results() {
  const ids = Object.keys(ex)
    .filter((i) => {
      const e = ex[i],
        kit = cable(e)
          ? "Cable station " + (e.kit.startsWith("Rope") ? "Rope" : "Handles")
          : body(e)
            ? "Bodyweight"
            : e.kit.includes("Dumbbell")
              ? "Dumbbells"
              : e.kit === "Fixed barbell" ? "Barbells" : "Machines";
      return (
        (!group || e.muscles.includes(group)) &&
        kit.includes(equipment) &&
        [e.name, detail(e), e.kit, kit]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      );
    })
    .sort((a, b) => ex[a].name.localeCompare(ex[b].name));
  $("#results").innerHTML =
    heading(ids.length + " exercises", btn("clear", "Clear filters", "text")) +
    `<div class="grid">${ids.map((id) => btn("demo:" + id, poster(id, true) + `<strong>${ex[id].name}</strong><small>${ex[id].muscles[0]} · ${ex[id].kit}</small>`, "tile")).join("") || "<p>Try a different muscle or attachment.</p>"}</div>`;
}
function demo(id) {
  const e = ex[id];
  sheet(
    e.name,
    `${navigator.onLine ? `<div class="video"><iframe title="${e.name} video tutorial" src="https://www.youtube-nocookie.com/embed/${e.video}?playsinline=1&rel=0" allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe></div><a class="source" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${e.video}">Watch on YouTube · ${esc(e.author)} ${icon("external-link")}</a>` : "<p>Connect to the internet to watch the tutorial.</p>"}<h3>${e.kit}</h3><p>${e.cue}</p><small>${detail(e)}${side(e) ? " · Repeat on both sides" : ""}</small>${cable(e) ? `<div class="dose"><strong>Try ${prescription(e)}</strong><small>${e.muscles[0]} · Start light and leave two reps in reserve.</small></div>` : ""}${db.active ? btn("add:" + id, db.active.moves.some((m) => m.id === id) ? "View in workout" : "Add to workout " + icon("plus"), "dark") : cable(e) ? btn("single:" + id, "Start with this exercise " + icon("plus"), "dark") : ""}${heading("Alternative")}${row(e.swap)}`,
  );
}
function guide() {
  sheet(
    "Your training week",
    `<p>${jenny ? "Train your whole body three times a week, with extra work for your glutes and legs. Try Run & walk on an easy day. Add short intervals when you feel recovered. Move your sessions in Week." : "Open Week to choose three or four training days. The four sessions alternate upper and lower body. With three days, the remaining session starts the following week."}</p><h3>Missed a day?</h3><p>Choose a workout from Train and log it when you do it. Within the same week, it counts towards the matching session. Take rest days as needed.</p><h3>Before you lift</h3><p>Warm up for 5–8 minutes on a bike or rower. Start your first lift with light practice sets. If you’re new to a machine, ask gym staff to check your setup.</p><h3>Choosing a weight</h3><p>Finish each set with about two good reps left. Rest around two minutes after bigger lifts and a minute after smaller ones. Stop if a movement hurts.</p><h3>When to go heavier</h3><p>Once you reach the top of the range on every set with steady form, try the smallest increase next time. Log one dumbbell or one stack, and reps per side. Use the number printed on the stack.</p>`,
  );
}
const blocks = [
  {
    name: "Rope only",
    note: "Start high for back and triceps. Move low once for legs and curls.",
    ids: [102, 3, 107, 52],
  },
  {
    name: "Single handle",
    note: "Set one pulley at chest height. Alternate sides before logging each set.",
    ids: [113, 50, 1],
  },
  {
    name: "Legs & core",
    note: "Keep one pulley low. Switch from the rope to a handle after the deadlift.",
    ids: [107, 136, 108, 126],
  },
  {
    name: "Two handles",
    note: "Start with the pulleys at chest height, then move them high for pulldowns.",
    ids: [10, 104, 11, 138],
  },
];
const sessionName = (s) => s.label || plan[s.index][0];
const setup = (e) => e.kit.split(" · ")[0];
const level = (e) =>
  ({ High: "High", Low: "Low" })[e.kit.split(" · ")[1]] || "Mid";
const cableIds = Object.keys(ex).filter((i) => cable(ex[i]));
let height = "",
  attachment = "",
  muscle = "",
  term = "";
function options(list, current) {
  return list
    .map((x) => `<option ${current === x ? "selected" : ""}>${x}</option>`)
    .join("");
}
function station() {
  const muscles = [...new Set(cableIds.flatMap((i) => ex[i].muscles))].sort();
  main.innerHTML = `<section class="cableTop"><div><h1>Cable station</h1><p>${cableIds.length} exercises for your dual pulley</p></div>${btn("setup", '<img src="img/cable.jpg" alt="">Setup guide ' + icon("chevron-right"), "setup")}</section>
 ${db.active ? btn("resume", "Resume " + sessionName(db.active) + icon("arrow-right"), "resume") : ""}
 <div class="examples">${blocks.map(({ name, ids }, i) => btn("example:" + i, `<span><strong>${name}</strong><small>${ids.length} moves · ${ids.length * 2} sets</small></span>${icon("chevron-right")}`, "choice")).join("")}</div>
 <div class="filters cableFilters"><label>${icon("search")}<input id="find" type="search" placeholder="Search cable exercises" aria-label="Search cable exercises" value="${esc(term)}"></label>
 <select id="muscle" aria-label="Muscle group"><option value="">All muscles</option>${options(muscles, muscle)}</select>
 <select id="attachment" aria-label="Attachment"><option value="">All attachments</option>${options(["Rope", "One handle", "Two handles"], attachment)}</select>
 <select id="height" aria-label="Pulley height"><option value="">All heights</option>${options(["High", "Mid", "Low"], height)}</select></div>
 <div id="results"></div>`;
  $("#find").oninput = (e) => {
    term = e.target.value;
    filterCables();
  };
  $("#muscle").onchange = (e) => {
    muscle = e.target.value;
    filterCables();
  };
  $("#attachment").onchange = (e) => {
    attachment = e.target.value;
    filterCables();
  };
  $("#height").onchange = (e) => {
    height = e.target.value;
    filterCables();
  };
  filterCables();
}
function filterCables() {
  const ids = cableIds
    .filter((i) => {
      const e = ex[i],
        kit = setup(e) === "Handle" ? "One handle" : setup(e);
      const words = [
        e.name,
        e.kit,
        kit,
        detail(e),
        level(e),
        i === "101" ? "Bayesian" : "",
        "cable",
      ]
        .join(" ")
        .toLowerCase();
      return (
        (!muscle || e.muscles.includes(muscle)) &&
        (!attachment || attachment === kit) &&
        (!height || level(e) === height) &&
        term
          .toLowerCase()
          .trim()
          .split(/\s+/)
          .every((w) => words.includes(w))
      );
    })
    .sort((a, b) => ex[a].name.localeCompare(ex[b].name));
  $("#results").innerHTML =
    heading(
      `<span aria-live="polite">${ids.length} exercise${ids.length === 1 ? "" : "s"}</span>`,
      btn("resetCables", "Clear filters", "text"),
    ) +
    `<div class="grid">${ids.map((i) => btn("demo:" + i, poster(i, true) + `<strong>${ex[i].name}</strong><small>${ex[i].muscles[0]} · ${ex[i].kit}</small>`, "tile")).join("") || "<p>No matches. Try another height or attachment.</p>"}</div>`;
}
function setupGuide() {
  sheet(
    "Set up your pulley",
    `<p>Move the carriage with the stack resting. Lock it at the height shown for the exercise and check the clip is closed. Start light and try one slow rep.</p><h3>Which height?</h3><p>High is overhead. Mid covers elbow to eye level. Low is near the floor. Use the precise cue on each tutorial.</p><h3>Which attachment?</h3><p>Clip the rope or one D-handle to a single stack. For two handles, use one on each side at matching heights. Record the number on one stack.</p>`,
  );
}
function example(i) {
  const b = blocks[i];
  sheet(
    b.name,
    `<p>${b.note} Rest 60–90 seconds between sets, or longer if needed.</p>${b.ids.map((id) => row(id, null, null, prescription(ex[id]))).join("")}
 ${db.active ? btn("resume", "Resume " + sessionName(db.active), "dark") + "<small>Finish your current workout first, or open a move to add it individually.</small>" : btn("runBlock:" + i, "Start this workout " + icon("arrow-right"), "lime") + "<small>This session leaves your regular rotation in place.</small>"}`,
  );
}
function prescription(e) {
  return "2 × " + e.range.join("–") + side(e);
}
function movement(id) {
  const [lo, hi] = ex[id].range || [8, 12];
  return {
    id,
    lo,
    hi,
    sets: Array.from({ length: 2 }, () => ({
      load: "",
      reps: "",
      done: false,
    })),
  };
}
function beginCable(label, ids) {
  if (db.active) return go("workout");
  workoutScroll = 0;
  db.active = {
    label,
    index: db.next,
    unit: db.unit,
    started: Date.now(),
    moves: ids.map(movement),
  };
  save();
  go("workout");
}
const setText = (x, e, u) =>
  `${body(e) ? "" : x.load + " " + u + " × "}${x.reps}`;
function weightHint(m, j, unit) {
  const e = ex[m.id];
  const last = db.history.find(h => !h.runId && h.moves.some(v =>
    v.id === m.id && v.sets.some(x => x.done)));
  if (!last) return "";
  const sets = last.moves.filter(v => v.id === m.id).flatMap(v => v.sets)
    .filter(x => x.done).map(x => setText(x, e, last.unit));
  const previous = `<small>Last time · ${date(last.end)}<br>${sets.join(" / ")}</small>`;
  if (body(e)) return previous;
  const {sessions, usual} = weightHistory(db.history, m.id, unit);
  if (!sessions.length) return previous;
  const label = sessions.length === 1 ? "Last workout" : "Usual weight";
  return `<div class="weightHint"><strong>${label} · ${usual} ${unit}</strong>
    ${btn("fillLoad:" + j, "Fill empty weights", "fillLoad", "Fill empty weights with " + usual + " " + unit + " for " + e.name)}
    ${previous}</div>`;
}
function myWeights() {
  const ids = new Set(db.history.flatMap(h => h.runId ? [] : h.moves.map(m => m.id)));
  const rows = [...ids].filter(id => !body(ex[id]))
    .sort((a,b) => ex[a].name.localeCompare(ex[b].name))
    .flatMap(id => ["kg","lb"].map(unit => {
      const {sessions, usual} = weightHistory(db.history, id, unit);
      if (!sessions.length) return "";
      return `<details class="lift"><summary><span>${ex[id].name}</span><strong>${usual} ${unit}</strong></summary>
        <small>${ex[id].kit} · ${sessions.length === 1 ? "Last workout" : "Usual weight over " + sessions.length + " workouts"}</small>
        ${sessions.map(h => `<p><b>${date(h.end)}</b><br>${h.sets.map(x => setText(x,ex[id],unit)).join(" / ")}${side(ex[id])}</p>`).join("")}</details>`;
    })).join("");
  return `<details class="weights"><summary>My weights</summary>
    <p>${rows ? "Your most frequent weight across the last five workouts for each exercise. Ties use the most recent set. Tap an exercise to see your sets." : "Enter your weight and reps, check the set and save your workout. Your weights will appear here."}</p>${rows}</details>`;
}
function challenge() {
  if (jenny) return "";
  const {count, round, stamps} = stampCard(db.history);
  const win = stamps === 7;
  return `<section class="challenge" aria-label="Seven workout challenge">
    <div><strong>${win ? "Seven in the bag!" : "Urban 7 challenge"}</strong><b>${stamps} / 7</b></div>
    <div class="stamps" aria-hidden="true">${Array.from({length:7}, (_,i) =>
      `<span class="${i < stamps ? "earned" : ""}">${i < stamps ? icon("check") : i+1}</span>`).join("")}</div>
    <small>${win ? `Round ${round} complete. Next lift starts a new card.` :
      "One stamp per saved strength workout with every set checked."}</small>
    ${round > 1 ? `<small>${count} complete workouts · Round ${round}</small>` : ""}
  </section>`;
}
function trackMoves(s) {
  if (jenny) return;
  const n = s.moves.filter(moveDone).length;
  $("#moveCount").textContent = n === s.moves.length ? "All exercises complete" : n + " of " + s.moves.length + " exercises complete";
  const blocks = main.querySelectorAll(".block");
  const next = s.moves.findIndex(m => !moveDone(m));
  s.moves.forEach((m,i) => {
    const done = moveDone(m);
    const jump = main.querySelector('[data-act="jump:' + i + '"]');
    jump.classList.toggle("earned",done);
    jump.innerHTML = done ? icon("check") : i + 1;
    jump.setAttribute("aria-label", ex[m.id].name + (done ? ", complete" : ", unfinished"));
    blocks[i].classList.toggle("cleared",done);
    const status = blocks[i].querySelector(".moveEnd");
    status.hidden = !done;
    status.innerHTML = !done ? "" : `<strong>${icon("check")} Complete</strong>` +
      (next < 0 ? btn("finish","Finish workout","text") : btn("jump:" + next,"Next exercise " + icon("arrow-right"),"text"));
  });
}
function workout() {
  const s = db.active;
  main.innerHTML = `<div class="log training"><div class="section"><h1>${sessionName(s)}</h1>${btn("finish", "Finish workout", "dark")}</div><div class="progress"><span id="count"></span>${btn("timer:90", icon("timer") + " Rest timer", "text")}</div><progress aria-label="Sets checked" max="${total(s)}" value="${completed(s)}"></progress>
 ${jenny ? "" : `<section class="moveTrack"><strong id="moveCount" role="status"></strong><div class="stamps">${s.moves.map((m,i)=>btn("jump:"+i, String(i+1))).join("")}</div></section>`}
 <details><summary>Warm-up & weight guide</summary><p>Start with 5–8 minutes of easy cardio and lighter practice sets. Entering set 1 fills the remaining sets automatically; edit any set to change it. Log the weight per dumbbell or stack. For a fixed bar, log its total weight. For single-sided moves, record one set after both sides.</p>${btn("guide", "Progression guide", "text")}</details>
 ${s.moves
   .map((m, j) => {
     const e = ex[m.id];
     const loadLabel = body(e) ? "Load" : s.unit + (/^Dumbbell/.test(e.kit) ? " each" : cable(e) ? " / stack" : e.kit === "Fixed barbell" ? " total" : "");
     return `<section class="block">${row(m.id, j, m)}<div class="pad"><p>${e.kit} · ${e.cue}</p>${weightHint(m,j,s.unit)}
 <div class="set labels"><span>Set</span><span>${loadLabel}</span><span>Reps${side(e)}</span><span>Done</span></div>
 ${m.sets.map((x, k) => `${k ? btn("copySet:" + j + ":" + k, icon("repeat-2") + " Copy previous set", "copySet") : ""}<div class="set ${x.done ? "done" : ""}" data-pos="${j}:${k}"><b>${k + 1}</b>${body(e) ? "<span>Body</span>" : field("load", j, k, x, e)}${field("reps", j, k, x, e)}${btn("check:" + j + ":" + k, icon("check"), "square", "Toggle set " + (k + 1) + " of " + e.name)}</div>`).join("")}
 ${btn("more:" + j, icon("plus") + " Add set", "text")}${jenny ? "" : '<div class="moveEnd" hidden></div>'}</div></section>`;
   })
   .join("")}
 ${btn("library", "Add exercise " + icon("plus"), "dark")} ${btn("finish", "Finish workout", "dark")} ${btn("discard", "Discard session", "text")}</div>`;
  update();
}
function field(type, j, k, x, e) {
  return `<input aria-label="${e.name} set ${k + 1} ${type}" data-field="${type}" type="number" inputmode="${type === "load" ? "decimal" : "numeric"}" min="${type === "load" ? 0 : 1}" step="${type === "load" ? "any" : 1}" placeholder="–" value="${esc(x[type])}" ${x.done ? "disabled" : ""}>`;
}
function update() {
  const s = db.active;
  document
    .querySelectorAll(".set[data-pos] button")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(b.closest(".set").classList.contains("done")),
      ),
    );
  syncCopyButtons();
  $("#count").textContent = completed(s) + " of " + total(s) + " sets";
  $("progress").value = completed(s);
  trackMoves(s);
}
const runDuration = (id) => lengthOf(id) / 60 + " min";
function pattern(id) {
  const r = runs[id];
  return r.recovery
    ? `${r.rounds} × (${clock(r.work)} run + ${clock(r.recovery)} walk)`
    : "20 min at a conversational pace";
}
function runningSettings() {
  const rule = db.runRules?.[0] || defaultRunDays;
  const days = slots(db, new Date());
  const picker = (key, title) =>
    `<label>${title}<select id="${key}"><option value="-1">Off</option>${names.map((n, i) => `<option value="${i}" ${rule[key] === i ? "selected" : ""} ${days[i] !== null ? "disabled" : ""}>${n}${days[i] !== null ? " · Strength" : ""}</option>`).join("")}</select></label>`;
  sheet(
    "Treadmill days",
    `<div class="runOptions"><p>Choose optional runs on non-lifting days. Leave a day between runs. If a lift moves onto a running day, the lift takes priority.</p>${picker("easy", "Easy run & walk")}${picker("intervals", "Interval day")}<label>Interval session<select id="runMode">${Object.entries(
      {
        alternate: "Alternate short and long",
        short: "Short intervals",
        long: "Long intervals",
      },
    )
      .map(
        ([k, n]) =>
          `<option value="${k}" ${rule.mode === k ? "selected" : ""}>${n}</option>`,
      )
      .join(
        "",
      )}</select></label><p id="runHint" role="status"></p>${btn("saveRuns", "Save running days", "lime")}</div>`,
  );
  for (const id of ["easy", "intervals"])
    if (days[rule[id]] != null) $("#" + id).value = "-1";
  const validate = () => {
    const x = +$("#easy").value,
      y = +$("#intervals").value,
      gap = Math.abs(x - y);
    const bad = x >= 0 && y >= 0 && (gap < 2 || gap === 6);
    $("#runHint").textContent = bad
      ? "Pick days with at least one day between them."
      : "Changes apply from this week.";
    $('[data-act="saveRuns"]').disabled = bad;
  };
  $(".runOptions").onchange = validate;
  validate();
}
function runMenu() {
  const w = schedule(db, new Date());
  const scheduled = w.days.flatMap(({ day, index }) => {
    const id = scheduledRun(db, day, index);
    return id ? [dayName(day).slice(0, 3) + " · " + runs[id].name] : [];
  });
  return `<section class="runMenu"><div class="planTitle"><h1>Treadmill</h1>${btn("runDays", icon("calendar-days") + " Edit days", "dark")}</div>
 <p>${scheduled.join(" &nbsp; / &nbsp; ") || "No runs scheduled this week"}</p>
 <div class="rows">${Object.keys(runs)
   .map((id) =>
     btn(
       "previewRun:" + id,
       `<span><strong>${runs[id].name}</strong><small>${pattern(id)}</small></span><b>${runDuration(id)}</b>${icon("chevron-right")}`,
       "choice",
     ),
   )
   .join("")}</div>
 <p>Each session includes a five-minute walking warm-up and cool-down. Start with Run & walk if you’re getting back into running. Take a rest day if your legs feel tired.</p>${btn("weekly", "View weekly plan " + icon("arrow-right"), "text")}</section>`;
}
function previewRun(id) {
  if (db.run) return go("cardio");
  const r = runs[id];
  sheet(
    r.name,
    `<p>${runDuration(id)} total · ${pattern(id)}</p><div class="runSteps"><p><strong>Warm up · 5 min</strong>Walk and gradually increase your pace.</p><p><strong>${r.rounds > 1 ? r.rounds + " rounds" : "Steady effort"}</strong>${r.pace} ${r.recovery ? "Walk for " + clock(r.recovery) + " after every run." : ""}</p><p><strong>Cool down · 5 min</strong>Walk at an easier pace.</p></div><p>Set the speed yourself. Keep this screen visible for cues. The timer doesn’t control the treadmill.</p>${db.active ? btn("resume", "Resume strength workout", "dark") + "<small>Finish or discard your current workout first.</small>" : btn("beginRun:" + id, icon("play") + " Start timer", "lime")}`,
  );
}
let audioCtx,
  phase = -1;
if (db.run) db.run.sound = false;
function cue() {
  try {
    if (!audioCtx || !db.run?.sound) return;
    const tone = audioCtx.createOscillator(),
      gain = audioCtx.createGain();
    gain.gain.value = 0.09;
    tone.frequency.value = 740;
    tone.connect(gain);
    gain.connect(audioCtx.destination);
    tone.start();
    tone.stop(audioCtx.currentTime + 0.22);
  } catch {}
}
function soundOn() {
  try {
    audioCtx ??= new AudioContext();
    audioCtx.resume().catch(() => {});
  } catch {}
}
function cardio() {
  const r = db.run;
  if (!r) {
    main.innerHTML = runMenu();
    return;
  }
  const state = position(r);
  phase = state.index;
  if (!state.current) return runSummary();
  main.innerHTML = `<section class="runScreen"><div class="section"><h2>${runs[r.id].name}</h2>${btn("sound", r.sound ? "Sound on" : "Sound off", "text")}</div><div class="stopwatch"><div id="phaseLabel" aria-live="polite"></div><div id="remaining" role="timer"></div><p id="pace"></p><progress id="runProgress" max="${state.total}"></progress><div class="progress"><span id="elapsed"></span><span>${clock(state.total)}</span></div></div>
 <div class="upcoming" id="coming"></div>
 <div class="runActions">${btn("pauseRun", r.since == null ? "Resume" : "Pause", "lime")}${btn("endRun", "Finish early", "dark")}</div>
 <p>Change speed on the treadmill. Keep this screen open for sound cues. Pause before leaving the treadmill.</p></section>`;
  runTick();
}
function runTick() {
  const r = db.run;
  if (!r || view !== "cardio" || !$("#remaining")) return;
  const s = position(r);
  if (s.index !== phase) {
    phase = s.index;
    cue();
  }
  if (!s.current) return runSummary();
  const label =
    (r.since === null ? "Paused · " : "") +
    s.current.title +
    (s.current.round
      ? " · " + s.current.round + " of " + runs[r.id].rounds
      : "");
  if ($("#phaseLabel").textContent !== label)
    $("#phaseLabel").textContent = label;
  $("#remaining").textContent = clock(s.remaining);
  $("#elapsed").textContent = clock(s.elapsed);
  $("#pace").textContent = s.current.cue;
  $("#runProgress").value = s.elapsed;
  $("#coming").textContent = s.next
    ? "Next · " + s.next.title + " for " + clock(s.next.seconds)
    : "Last phase · Finish with an easy walk";
}
function pauseRun() {
  const r = db.run;
  if (r.since != null) {
    r.bank = position(r).ms;
    r.since = null;
  }
  save();
}
function runSummary() {
  const r = db.run,
    s = position(r);
  if (r.since != null) {
    r.ended = r.since + (s.total * 1000 - r.bank);
    pauseRun();
  }
  main.innerHTML = `<section class="runMenu"><h1>Run complete</h1><p>${runs[r.id].name} · ${clock(s.elapsed)} including walks</p>${distanceField()}${btn("logRun", "Save run", "lime")} ${btn("removeRun", "Discard", "text")}</section>`;
}
function distanceField() {
  return '<label class="distance">Distance in km (optional)<input id="km" type="number" min="0" step="any" inputmode="decimal" placeholder="Treadmill reading"></label>';
}
function runHistory(h) {
  return `<details class="past"><summary>${date(h.end)} · ${h.label} · ${clock(h.seconds)}${h.km ? " · " + h.km + " km" : ""}</summary><p>${h.seconds === lengthOf(h.runId) ? "Completed" : "Finished early"} · ${clock(h.seconds)} of ${clock(lengthOf(h.runId))} including walks.</p><p>Planned · ${pattern(h.runId)}</p></details>`;
}
const classPresets = [
  "HIIT",
  "Spin",
  "Boxing",
  "Pilates",
  "Yoga",
  "Circuits",
  "Hyrox",
  "CrossFit",
];
function classHistory(h) {
  return `<details class="past"><summary>${date(h.end)} · ${esc(h.label)} · Gym class${h.minutes ? " · " + h.minutes + " min" : ""}</summary><p>${h.index != null && plan[h.index] ? "Logged in place of " + plan[h.index][0] + "." : "Logged as an extra gym class."}${h.minutes ? " Duration: " + h.minutes + " min." : ""}</p>${h.notes ? `<p>${esc(h.notes)}</p>` : ""}${btn("removeClass:" + h.end, "Remove class", "text")}</details>`;
}
function classSheet() {
  const baseDay = view === "weekly" ? plus(new Date(), weekOffset * 7) : focused;
  const w = schedule(db, baseDay);
  const defaultKey = dateKey(baseDay);
  sheet(
    "Log a gym class",
    `<div class="classForm"><p>Track a class in your weekly plan instead of a scheduled workout, or add one on a rest day.</p>
    <div class="classChips" role="group" aria-label="Quick class types">${classPresets.map((c) => btn("presetClass:" + c, c, "chip")).join("")}</div>
    <label>Class name<input id="className" type="text" maxlength="60" placeholder="e.g. Spin, HIIT, Boxing, Pilates" autocomplete="off"></label>
    <label>Day in plan<select id="classDay">${w.days
      .map(({ day, key, index, match }) => {
        const tag =
          index === null
            ? "Rest day"
            : match
              ? plan[index][0] + " (already logged)"
              : "Replaces " + plan[index][0];
        return `<option value="${key}" ${key === defaultKey ? "selected" : ""}>${dayName(day).slice(0, 3)} ${shortDate(day)} · ${tag}</option>`;
      })
      .join("")}</select></label>
    <p id="classHint" role="status"></p>
    <label>Duration in minutes (optional)<input id="classMins" type="number" min="1" max="300" step="1" inputmode="numeric" placeholder="e.g. 45"></label>
    <label>Notes (optional)<input id="classNotes" type="text" maxlength="120" placeholder="Focus, intensity or coach"></label>
    ${btn("saveClass", "Save gym class", "lime")} ${btn("close", "Cancel", "text")}</div>`,
  );
  const updateHint = () => {
    const key = $("#classDay").value;
    const slot = w.days.find((d) => d.key === key);
    $("#classHint").textContent =
      slot.index === null
        ? "Counts as an extra gym class on this rest day."
        : slot.match
          ? `${plan[slot.index][0]} is already logged on this day. This class will appear alongside it.`
          : `Replaces ${plan[slot.index][0]} and counts toward your weekly plan.`;
  };
  $("#classDay").onchange = updateHint;
  $("#className").oninput = () => {
    const val = $("#className").value.trim().toLowerCase();
    $("#className").setCustomValidity("");
    dialog.querySelectorAll(".chip").forEach((el) => {
      el.setAttribute("aria-pressed", String(el.textContent.toLowerCase() === val));
    });
  };
  updateHint();
  $("#className").focus({ preventScroll: true });
}
function runAction(act, a) {
  const r = db.run;
  switch (act) {
    case "cardio":
      go("cardio");
      break;
    case "previewRun":
      previewRun(a);
      break;
    case "runDays":
      runningSettings();
      break;
    case "saveRuns": {
      const first = dateKey(monday(new Date()));
      const rule = {
        first,
        easy: +$("#easy").value,
        intervals: +$("#intervals").value,
        mode: $("#runMode").value,
      };
      if (
        rule.mode === "alternate" &&
        (db.runRules?.[0] || defaultRunDays).mode === "alternate"
      )
        rule.anchor =
          db.runRules?.[0]?.anchor ||
          db.runRules?.[0]?.first ||
          defaultRunDays.first;
      db.runRules = [
        rule,
        ...(db.runRules || []).filter((x) => x.first < first),
      ];
      save();
      dialog.close();
      render();
      break;
    }
    case "beginRun":
      if (db.active || r) break;
      soundOn();
      db.run = { id: a, since: Date.now(), bank: 0, sound: true };
      save();
      go("cardio");
      cue();
      break;
    case "sound":
      r.sound = !r.sound;
      if (r.sound) {
        soundOn();
        cue();
      }
      save();
      cardio();
      break;
    case "pauseRun":
      if (r.since == null) {
        if (r.sound) soundOn();
        r.since = Date.now();
        save();
      } else pauseRun();
      cardio();
      break;
    case "endRun":
      pauseRun();
      cardio();
      sheet(
        "Finish early?",
        `<p>${clock(position(r).elapsed)} recorded. Slow to a walk and cool down before stopping.</p>${distanceField()}${btn("logRun", "Save run", "lime")} ${btn("close", "Stay paused", "text")} ${btn("removeRun", "Discard", "text")}`,
      );
      break;
    case "logRun": {
      const input = $("#km");
      if (!input.reportValidity()) break;
      const seconds = position(r).elapsed;
      if (!seconds) {
        input.setCustomValidity(
          "Resume the timer to record at least one second.",
        );
        input.reportValidity();
        break;
      }
      db.history.unshift({
        label: runs[r.id].name,
        runId: r.id,
        seconds,
        km: input.valueAsNumber || null,
        end: r.ended || Date.now(),
        moves: [],
      });
      db.run = null;
      const saved = save();
      go("history");
      if (saved && db.banter !== false) notify("Run logged. Still in the same postcode.");

      break;
    }
    case "removeRun":
      sheet(
        "Discard this run?",
        `<p>This removes the current timer. Your previous runs will stay in History.</p>${btn("dropRun", "Discard run", "dark")} ${btn("close", "Cancel", "text")}`,
      );
      break;
    case "dropRun":
      db.run = null;
      save();
      go("cardio");
      break;
  }
}

function historyView() {
  main.innerHTML = `<div class="log"><h1>History</h1>${challenge()}${myWeights()}${week()}${breakdown()}${
    db.history
      .map((s) =>
        s.runId
          ? runHistory(s)
          : s.classId
            ? classHistory(s)
            : `<details class="past"><summary>${date(s.end)} · ${esc(sessionName(s))} · ${completed(s)}/${total(s)} sets${!jenny && liftDone(s) ? " · ✓ Complete" : ""}</summary>${s.moves
              .filter((m) => m.sets.some((x) => x.done))
              .map(
                (m) =>
                  `<p><strong>${ex[m.id].name}</strong><br>${m.sets
                    .filter((x) => x.done)
                    .map((x) => setText(x, ex[m.id], s.unit))
                    .join(" / ")}${side(ex[m.id])}</p>`,
              )
              .join("")}</details>`,
      )
      .join("") ||
    "<h2>No workouts saved yet.</h2><p>Save a workout to see the sets, weights and reps you logged.</p>"
  }${btn("home", "Back to training", "dark")}</div>`;
}
function render() {
  $("nav").innerHTML = [
    ["home", "Train", "dumbbell"],
    ["weekly", "Week", "calendar-days"],
    ["library", "Exercises", "book-open"],
    ["station", "Cables", "settings-2"],
    ["history", "History", "history"],
  ]
    .map(([act, label, i]) =>
      btn(
        act,
        icon(i) + label,
        view === act || (["workout", "cardio"].includes(view) && act === "home")
          ? "current"
          : "",
      ),
    )
    .join("");
  $("nav .current").setAttribute("aria-current", "page");
  ({ cardio, home, weekly, library, station, workout, history: historyView })[
    view
  ]();
  tick();
}
history.scrollRestoration = "manual";
let workoutScroll = 0;
function go(page, push = true) {
  if (view === "workout" && db.active) workoutScroll = window.scrollY;
  dialog.close();
  view = page;
  if (push && location.hash !== hashes[page])
    history.pushState(
      null,
      "",
      location.pathname + location.search + hashes[page],
    );
  render();
  window.scrollTo(0, page === "workout" ? workoutScroll : 0);
}
window.addEventListener("popstate", () => go(route(), false));
let lastToday = todayKey();
function refreshDate() {
  if (lastToday === todayKey()) return;
  lastToday = todayKey();
  if (view === "home" || view === "weekly") {
    focused = new Date();
    manual = false;
    weekOffset = 0;
    render();
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshDate();
});
setInterval(refreshDate, 60000);
function swap(j) {
  const list = (view === "workout" ? db.active : draft).moves,
    m = list[j],
    e = ex[m.id];
  if (m.sets.some((x) => x.done || x.reps || x.load))
    return notifySheet(
      "Sets already entered",
      "Add another exercise from the library to keep your recorded sets.",
    );
  const choices = [
    ...new Set([
      e.swap,
      ...Object.keys(ex)
        .map(Number)
        .filter((i) => ex[i].muscles[0] === e.muscles[0]),
    ]),
  ].filter((i) => !list.some((v) => v.id === i));
  sheet(
    "Swap " + e.name,
    `<p>Keep the same set target for this session. Adjust the weight to suit the new exercise.</p>` +
      choices
        .map((i) =>
          btn(
            "use:" + j + ":" + i,
            `<span><strong>${ex[i].name}</strong><small>${ex[i].kit}</small></span>` +
              icon("repeat-2"),
            "choice",
          ),
        )
        .join(""),
  );
}
function notifySheet(t, p) {
  sheet(t, `<p>${p}</p>${btn("close", "Got it", "dark")}`);
}
function tick() {
  runTick();
  const sec = Math.ceil(((db.until || 0) - Date.now()) / 1000),
    r = $("#rest");
  r.hidden = sec <= 0 || !db.active || view !== "workout";
  if (!r.hidden && !r.firstChild)
    r.innerHTML =
      icon("timer") +
      `<b>${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}</b>` +
      btn("extend", "+30s") +
      btn("timer:0", "Skip");
  if (!r.hidden)
    r.querySelector("b").textContent =
      Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
  document.body.classList.toggle("timing", !r.hidden);
}
setInterval(tick, 1000);
function syncCopyButtons() {
  main.querySelectorAll(".fillLoad").forEach(b => {
    const j = b.dataset.act.split(":")[1];
    b.disabled = !db.active.moves[j].sets.some(x => !x.done && x.load === "");
  });
  main.querySelectorAll(".copySet").forEach((b) => {
    const [, j, k] = b.dataset.act.split(":");
    const sets = db.active.moves[j].sets,
      x = sets[k];
    b.classList.toggle("reserved", sets[k - 1].done && !x.done);
    b.hidden = Boolean(!sets[k - 1].done || x.done || x.load || x.reps);
  });
}
main.oninput = ({ target: t }) => {
  if (!t.dataset.field || t.validity.badInput) return;
  const [j, k] = t.closest(".set").dataset.pos.split(":").map(Number);
  const field = t.dataset.field;
  const sets = db.active.moves[j].sets;
  const prev = sets[k][field];
  sets[k][field] = t.value;
  if (k === 0 && (t.value === "" || t.validity.valid)) {
    sets.forEach((x, index) => {
      if (!index || x.done) return;
      if (x[field] !== "" && (prev === "" || x[field] !== prev)) return;
      const input = main.querySelector(`[data-pos="${j}:${index}"] [data-field="${field}"]`);
      if (!input || input.validity.badInput) return;
      input.value = x[field] = t.value;
    });
  }
  syncCopyButtons();
  save();
};
document.addEventListener("click", ({ target: t }) => {
  const b = t.closest("[data-act]");
  if (!b) return;
  const [act, a, c] = b.dataset.act.split(":"),
    j = Number(a),
    k = Number(c),
    s = db.active;
  if (db.run && ["start", "single", "runBlock"].includes(act)) {
    go("cardio");
    return;
  }
  switch (act) {
    case "cardio":
    case "runDays":
    case "saveRuns":
    case "previewRun":
    case "beginRun":
    case "pauseRun":
    case "sound":
    case "endRun":
    case "logRun":
    case "removeRun":
    case "dropRun":
      runAction(act, a);
      break;
    case "profile":
      if (a === db.profile || !["sanko", "jenny"].includes(a)) break;
      // A fresh document isolates drafts, rest timers, dialogs and audio cues.
      if (db.run?.since != null) pauseRun();
      if (!save()) break;
      try {
        localStorage.setItem(profileKey, a);
      } catch {
        notify("Could not switch profiles. Check available storage.", true);
        break;
      }
      history.replaceState(null, "", location.pathname + location.search);
      location.reload();
      break;
    case "home":
      if (db.run) {
        go("cardio");
        break;
      }
      if (s) {
        go("workout");
        break;
      }
      focusDay(new Date());
      break;
    case "backPanel": {
      const prev = panels.pop();
      dialog.innerHTML = prev.html;
      const backTarget =
        Array.from(dialog.querySelectorAll("button")).find(
          (el) => el.dataset.act === prev.focus,
        ) || dialog.querySelector("button");
      backTarget.focus({ preventScroll: true });
      dialog.scrollTop = prev.scroll;
      break;
    }
    case "daysMode":
    case "musclesMode":
      muscleMode = act === "musclesMode";
      weekly();
      break;
    case "weekly":
      muscleMode = false;
      weekOffset =
        view === "home"
          ? Math.round(
              (schedule(db, focused).start - schedule(db, new Date()).start) /
                604800000,
            )
          : 0;
      go("weekly");
      break;
    case "day":
      focusDay(plus(focused, j - weekday(focused)));
      break;
    case "openDay": {
      const base =
        view === "weekly" ? plus(new Date(), weekOffset * 7) : focused;
      focusDay(plus(base, j - weekday(base)));
      break;
    }
    case "nextDay":
      focusDay(nextLift(db, focused).day);
      break;
    case "shift":
      weekOffset += j;
      weekly();
      break;
    case "thisWeek":
      if (view === "weekly") {
        weekOffset = 0;
        weekly();
      } else focusDay(new Date());
      break;
    case "muscle":
      muscleDetail(a);
      break;
    case "editDays":
      editDays();
      break;
    case "saveDays":
      setDays(db, checkedDays(), new Date());
      save();
      manual = false;
      focused = new Date();
      weekOffset = 0;
      dialog.close();
      render();
      notify("Weekly plan saved");
      break;
    case "library":
    case "history":
      go(act);
      break;
    case "clear":
      group = equipment = query = "";
      library();
      break;
    case "pick":
      manual = true;
      focused = new Date();
      selected = j;
      go("home");
      break;
    case "demo":
      demo(j);
      break;
    case "close":
      dialog.close();
      break;
    case "plan":
      pickSession();
      break;
    case "addClass":
      classSheet();
      break;
    case "presetClass": {
      const input = $("#className");
      if (!input) break;
      input.value = a;
      input.setCustomValidity("");
      dialog.querySelectorAll(".chip").forEach((el) => {
        el.setAttribute("aria-pressed", String(el.textContent === a));
      });
      break;
    }
    case "saveClass": {
      const nameInput = $("#className");
      const name = nameInput.value.trim();
      if (!name) {
        nameInput.setCustomValidity("Enter a class name.");
        nameInput.reportValidity();
        break;
      }
      const minsInput = $("#classMins");
      if (minsInput.value && !minsInput.reportValidity()) break;
      const dayKey = $("#classDay").value;
      const targetDay = new Date(dayKey + "T12:00:00");
      const w = schedule(db, targetDay);
      const slot = w.days[weekday(targetDay)];
      const replaces = slot.index !== null && !slot.match;
      let end = dayKey === todayKey() ? Date.now() : +targetDay;
      while (db.history.some((h) => h.end === end)) end++;
      db.history.unshift({
        classId: true,
        label: name,
        minutes: minsInput.value ? Math.round(minsInput.valueAsNumber) : null,
        notes: $("#classNotes").value.trim(),
        replacesDay: replaces ? dayKey : null,
        index: replaces ? slot.index : null,
        end,
        moves: [],
      });
      db.history.sort((x, y) => y.end - x.end);
      if (replaces && slot.index === db.next) {
        db.next = (slot.index + 1) % plan.length;
      }
      const saved = save();
      if (view === "home") {
        focused = targetDay;
        manual = false;
      }
      dialog.close();
      render();
      if (saved) {
        notify(
          replaces
            ? `${name} logged in place of ${plan[slot.index][0]}.`
            : `${name} logged in your plan.`,
        );
      }
      break;
    }
    case "removeClass": {
      const entry = db.history.find((h) => h.classId && String(h.end) === a);
      if (!entry) break;
      sheet(
        "Remove gym class?",
        `<p>Remove <strong>${esc(entry.label)}</strong> from ${date(entry.end)}?${entry.index != null && plan[entry.index] ? " " + plan[entry.index][0] + " will return to your weekly plan." : ""}</p>${btn("dropClass:" + a, "Remove class", "dark")} ${btn("close", "Cancel", "text")}`,
      );
      break;
    }
    case "dropClass": {
      const idx = db.history.findIndex((h) => h.classId && String(h.end) === a);
      if (idx !== -1) {
        db.history.splice(idx, 1);
        save();
      }
      dialog.close();
      render();
      notify("Gym class removed.");
      break;
    }
    case "guide":
      guide();
      break;
    case "setup":
      setupGuide();
      break;
    case "resetCables":
      term = muscle = attachment = height = "";
      station();
      break;
    case "example":
      example(j);
      break;
    case "runBlock":
      beginCable(blocks[j].name, blocks[j].ids);
      break;
    case "single":
      beginCable("Cable session", [j]);
      break;
    case "station":
      go("station");
      break;
    case "start":
      if (db.active || !draft) break;
      workoutScroll = 0;
      db.active = { ...draft, unit: db.unit, started: Date.now() };
      draft = null;
      save();
      go("workout");
      break;
    case "resume":
      selected = s.index;
      go("workout");
      break;
    case "swap":
      if (view === "home" && !s?.label && s?.index === selected) go("workout");
      swap(j);
      break;
    case "use":
      (view === "workout" ? s : draft).moves[j].id = k;
      save();
      dialog.close();
      render();
      break;
    case "jump": {
      const block = main.querySelectorAll(".block")[j];
      block.scrollIntoView({block:"start"});
      block.querySelector(".info").focus({preventScroll:true});
      break;
    }
    case "check": {
      const m = s.moves[j],
        x = m.sets[k],
        r = b.closest(".set");
      if (!x.done) {
        const bad = [...r.querySelectorAll("input")].find(
          (t) => !t.value || !t.validity.valid,
        );
        if (bad) {
          bad.focus();
          notify(
            "Enter a valid load and whole reps. Use 0 for no added weight.",
          );
          return;
        }
        db.until = Date.now() + (m.lo < 10 ? 120 : 60) * 1000;
      } else db.until = 0;
      x.done = !x.done;
      b.setAttribute("aria-pressed", String(x.done));
      r.classList.toggle("done", x.done);
      r.querySelectorAll("input").forEach((i) => (i.disabled = x.done));
      if (!jenny && liftDone(s)) db.until = 0;
      const recorded = save();
      tick();
      update();
      if (!jenny && recorded && moveDone(m)) {
        if (liftDone(s)) {
          notify("All sets checked. Finish to collect your stamp.");
        } else notify(ex[m.id].name + " complete · " + s.moves.filter(moveDone).length + "/" + s.moves.length);
      }
      break;
    }
    case "fillLoad": {
      const m = s.moves[j];
      const {usual} = weightHistory(db.history, m.id, s.unit);
      if (usual == null || body(ex[m.id])) break;
      m.sets.forEach((x, index) => {
        if (x.done || x.load !== "") return;
        const input = main.querySelector(`[data-pos="${j}:${index}"] [data-field="load"]`);
        if (input.validity.badInput) return;
        input.value = x.load = String(usual);
      });
      save();
      syncCopyButtons();
      break;
    }
    case "copySet": {
      const m = s.moves[j],
        previous = m.sets[k - 1],
        current = m.sets[k];
      if (!previous?.done || current.done || current.load || current.reps)
        break;
      current.load = previous.load;
      current.reps = previous.reps;
      save();
      const row = main.querySelector('[data-pos="' + j + ":" + k + '"]');
      row
        .querySelectorAll("input")
        .forEach((input) => (input.value = current[input.dataset.field]));
      row
        .querySelector("button[data-act^=check]")
        .focus({ preventScroll: true });
      syncCopyButtons();
      break;
    }
    case "more":
      s.moves[j].sets.push({ load: "", reps: "", done: false });
      save();
      render();
      break;
    case "add":
      if (s.moves.some((m) => m.id === j)) {
        dialog.close();
        go("workout");
        main
          .querySelectorAll(".block")
          [s.moves.findIndex((m) => m.id === j)].scrollIntoView();
        notify("Already in this workout");
        break;
      }
      s.moves.push(movement(j));
      save();
      go("workout");
      main.querySelector(".block:last-of-type").scrollIntoView();
      break;
    case "extend":
      db.until += 30000;
      save();
      tick();
      break;
    case "timer":
      db.until = Date.now() + j * 1000;
      save();
      tick();
      break;
    case "finish":
      if (!completed(s)) return notify("Check off a set first.");
      sheet(
        !jenny && liftDone(s) ? "Every set done!" : "Save this workout?",
        !jenny && liftDone(s) ? `<p>${sessionName(s)} · ${completed(s)} sets. Save to earn stamp ${stampCard([s,...db.history]).stamps} of 7.</p>${btn("commit","Save workout & collect stamp","lime")} ${btn("close","Keep training","text")}` :
        `<p>${completed(s)} of ${total(s)} sets complete. Only checked sets will count. Your log uses today’s date. Your weekly schedule stays in place.</p>${btn("commit", "Save workout", "lime")} ${btn("close", "Keep training", "text")}`,
      );
      break;
    case "discard":
      sheet(
        "Discard this session?",
        `<p>This removes the current workout and its sets. Saved workouts will stay in History.</p>${btn("drop", "Discard workout", "dark")} ${btn("close", "Cancel", "text")}`,
      );
      break;
    case "commit":
    case "drop":
      if (act === "commit") {
        db.history.unshift({ ...s, end: Date.now() });
        if (!s.label) db.next = (s.index + 1) % plan.length;
      }
      selected = db.next;
      focused = new Date();
      manual = false;
      workoutScroll = 0;
      db.active = null;
      db.until = 0;
      draft = null;
      const stored = save();
      tick();
      go(act === "commit" ? "history" : "home");
      if (stored && act === "commit" && !jenny && liftDone(s)) {
        const {stamps} = stampCard(db.history);
        notify(stamps === 7 ? "Urban 7 challenge complete!" : "Stamp earned · " + stamps + " of 7");
      } else if (stored && act === "commit" && db.banter !== false) {
        const rope = s.moves.some(m => ex[m.id].kit.startsWith("Rope") && m.sets.some(x => x.done));
        notify(rope ? `Logged. You know the ropes, ${person}.` :
          !s.label && (jenny || s.index % 2) ? "Logged. Good luck with the stairs." :
          "Logged. Urban 7 has a witness.");
      }
      break;
    case "settings":
      sheet(
        person + " · Training settings",
        `${phoneBuild ? `<h3>Urban 7 Gains on your phone</h3><p id="phoneStatus" role="status">${phoneStatus()}</p>${isSecureContext && !matchMedia("(display-mode: standalone)").matches && !navigator.standalone ? "<p>On iPhone, open Safari’s Share menu and choose Add to Home Screen. On Android, open Chrome’s menu and choose Add to Home screen.</p>" : ""}` : ""}<label class="banterToggle"><input id="banter" type="checkbox" ${db.banter === false ? "" : "checked"}>Gym banter</label><p>Weights for new workouts</p>${["kg", "lb"].map((u) => btn("unit:" + u, u, u === db.unit ? "dark" : "square")).join(" ")}<p>Each profile has a separate log on this device. Anyone using this browser can switch profiles. Logs do not sync between phones. Clearing site data removes it. Videos and thumbnails need an internet connection.</p>${btn("export", icon("download") + " Export log (JSON)", "dark")}`,
      );
      $("#banter").onchange = (event) => {
        db.banter = event.target.checked;
        save();
        if (view === "home") home();
      };
      break;
    case "unit":
      db.unit = a;
      save();
      dialog.close();
      notify("New workouts will use " + a);
      break;
    case "export": {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(db, null, 2)], { type: "application/json" }),
      );
      link.download = db.profile + "-" + dateKey(new Date()) + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      break;
    }
  }
});
render();
function breakdown() {
  const counts = {};
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - ((since.getDay() + 6) % 7));
  for (const h of db.history.filter((h) => h.end >= +since)) {
    for (const m of h.moves) {
      const count = m.sets.filter((x) => x.done).length;
      if (!count) continue;
      const muscle = ex[m.id].muscles[0];
      counts[muscle] = (counts[muscle] || 0) + count;
    }
  }
  if (!Object.keys(counts).length) return "";
  return `<section class="breakdown"><h2>Muscles this week</h2><p>Each completed set counts towards its main muscle group.</p>${Object.entries(
    counts,
  )
    .sort((a, b) => b[1] - a[1])
    .map(
      ([name, n]) =>
        `<div><strong>${name}</strong><meter min="0" max="${Math.max(...Object.values(counts))}" value="${n}"></meter><b>${n} ${n === 1 ? "set" : "sets"}</b></div>`,
    )
    .join("")}</section>`;
}
function pickSession() {
  sheet(
    "Training plan",
    plan
      .map(([name, focus], i) =>
        btn(
          "pick:" + i,
          `<span><strong>${name}</strong><small>${focus}</small></span>` +
            icon("chevron-right"),
          "choice",
        ),
      )
      .join("") +
      btn(
        "addClass",
        `<span><strong>Log a gym class</strong><small>Count a class instead of a scheduled workout</small></span>` +
          icon("plus"),
        "choice",
      ) +
      btn("guide", "Weekly schedule & recovery", "text"),
  );
}
