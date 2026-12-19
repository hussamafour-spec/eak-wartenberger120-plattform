import { firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, onSnapshot, addDoc, updateDoc,
  deleteDoc, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Für einmalige Seed-/Migrations-Skripte (in die Konsole einfügen, während man eingeloggt ist).
window.__iak = { db, collection, doc, getDocs, addDoc, updateDoc, deleteDoc, serverTimestamp };

const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const TODAY_LABEL = WEEKDAYS[(new Date().getDay() + 6) % 7];
const MONTH_NAMES = ["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"];

// Wochenkalender im Google-Calendar-Stil: Zeitraster
const GCAL_START_HOUR = 7;   // 07:00
const GCAL_END_HOUR = 20;    // 20:00
const GCAL_ROW_H = 52;       // px pro Stunde

const TAB_DEFS = [
  { id: "calendar", label: "Wochenkalender", col: "weekEvents" },
  { id: "aufgaben", label: "Aufgaben", col: "tasks" },
  { id: "termine", label: "Termine", col: "appointments" },
  { id: "berichte", label: "Berichte", col: "reports" },
  { id: "angebote", label: "Angebote in Planung", col: "pipeline" },
  { id: "kontakte", label: "Kontakte", col: "contacts" },
  { id: "raeume", label: "Raumverteilung", col: "rooms" },
];
const COL_TO_TAB = Object.fromEntries(TAB_DEFS.map((t) => [t.col, t.id]));

const ICONS = {
  calendar: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  aufgaben: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>',
  termine: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>',
  berichte: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>',
  angebote: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 7L12 3 3 7l9 4 9-4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/></svg>',
  kontakte: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="4"/><path d="M2 21v-1a7 7 0 017-7h0a7 7 0 017 7v1M16 11a4 4 0 100-8M23 21v-1a7 7 0 00-5-6.7"/></svg>',
  raeume: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21V8l9-5 9 5v13"/><path d="M9 21v-7h6v7"/></svg>',
};

const PILL_OPTIONS = [
  { v: "ok", l: "erledigt / bestätigt" },
  { v: "info", l: "in Planung / Info" },
  { v: "warn", l: "Achtung / zu tun" },
  { v: "bad", l: "offen / dringend" },
];
const CATEGORY_OPTIONS = [
  { v: "kinder", l: "Kinder" },
  { v: "jugend", l: "Jugendliche" },
  { v: "erwachsene", l: "Erwachsene" },
  { v: "allgemein", l: "Allgemein" },
];
const TEAM_OPTIONS = [
  { v: "", l: "— wählen —" },
  { v: "Hussam", l: "Hussam" },
  { v: "Firuz", l: "Firuz" },
  { v: "Nina", l: "Nina" },
  { v: "Jana", l: "Jana" },
  { v: "Alle", l: "Alle drei (Hussam/Firuz/Nina)" },
];
const BUILDING_OPTIONS = ["A", "B", "C", "D", "E", "F"].map((b) => ({ v: b, l: `Aufgang ${b}` }));

let state = {
  tab: "calendar",
  user: null,       // { uid, email }
  profile: null,    // { name, role } from /users/{uid}
  data: {},         // collection -> array of {id, ...fields}
  formOpen: {},     // tab id -> bool (add/edit-form visible)
  editing: {},      // tab id -> doc id currently being edited, or null
  calMonth: (() => { const n = new Date(); return { y: n.getFullYear(), m: n.getMonth() }; })(),
  kontakteQuery: "",
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function initials(name) {
  return String(name || "?").trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

// Zerlegt "Firuz & Nina" / "Firuz, Nina" / "Firuz und Nina" in einzelne Namen,
// damit pro Person ein eigener kleiner Avatar gezeigt wird statt eines unleserlichen
// Kürzels aus dem Trennzeichen (z. B. "F&").
function splitNames(who) {
  return String(who || "").split(/\s*(?:&|\/|,|\bund\b)\s*/i).map((s) => s.trim()).filter(Boolean);
}

function avatarGroup(who) {
  const names = splitNames(who);
  if (!names.length) return "—";
  return names.map((n) => `<span class="avatar" style="width:18px;height:18px;font-size:9px" title="${esc(n)}">${esc(initials(n))}</span>`).join(" ") +
    ` <span>${esc(names.join(" · "))}</span>`;
}

// ---------- Bestätigungsdialog (für Löschen) ----------

function confirmDialog(message) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML = `
      <div class="modal-box">
        <p>${esc(message)}</p>
        <div class="modal-actions">
          <button class="btn sm" data-act="cancel">Abbrechen</button>
          <button class="btn sm danger" data-act="ok">Löschen</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    function close(result) { overlay.remove(); resolve(result); }
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target.dataset.act === "cancel") close(false);
      if (e.target.dataset.act === "ok") close(true);
    });
  });
}

// ---------- Auth ----------

$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("#login-email").value.trim();
  const pass = $("#login-pass").value;
  const errBox = $("#login-error");
  errBox.textContent = "";
  try {
    await signInWithEmailAndPassword(auth, email, pass);
  } catch (err) {
    errBox.textContent = "Anmeldung fehlgeschlagen. Bitte E-Mail und Passwort prüfen.";
  }
});

$("#logout-btn").addEventListener("click", () => signOut(auth));

let unsubscribers = [];
function clearSubscriptions() {
  unsubscribers.forEach((u) => u());
  unsubscribers = [];
}

onAuthStateChanged(auth, async (user) => {
  clearSubscriptions();
  if (!user) {
    state.user = null;
    state.profile = null;
    $("#login-screen").classList.remove("hidden");
    $("#app-screen").classList.add("hidden");
    return;
  }
  state.user = user;
  try {
    const profileSnap = await getDoc(doc(db, "users", user.uid));
    if (!profileSnap.exists()) {
      $("#login-error").textContent = "Konto ist noch nicht freigeschaltet. Bitte Hussam kontaktieren.";
      await signOut(auth);
      return;
    }
    state.profile = profileSnap.data(); // { name, role }
  } catch (e) {
    $("#login-error").textContent = "Fehler beim Laden des Profils.";
    await signOut(auth);
    return;
  }
  $("#login-screen").classList.add("hidden");
  $("#app-screen").classList.remove("hidden");
  $("#who-am-i").textContent = `${state.profile.name} · ${state.profile.role === "editor" ? "Bearbeiten" : "Nur lesen"}`;
  subscribeAll();
  renderTabs();
  render();
});

function subscribeAll() {
  TAB_DEFS.forEach((t) => {
    const unsub = onSnapshot(collection(db, t.col), (snap) => {
      state.data[t.col] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      render();
    });
    unsubscribers.push(unsub);
  });
}

// ---------- Tabs ----------

function renderTabs() {
  const bar = $("#tabbar");
  bar.innerHTML = "";
  TAB_DEFS.forEach((t) => {
    const btn = document.createElement("button");
    btn.className = "btn sm" + (state.tab === t.id ? " amber" : "");
    btn.innerHTML = `${ICONS[t.id]}<span>${t.label}</span>`;
    btn.addEventListener("click", () => {
      state.tab = t.id;
      renderTabs();
      render();
    });
    bar.appendChild(btn);
  });
}

function isEditor() {
  return state.profile && state.profile.role === "editor";
}

// ---------- Render dispatch ----------

function render() {
  const root = $("#tab-content");
  if (!state.data.weekEvents) { root.innerHTML = '<p class="small muted">Lade Daten…</p>'; return; }
  const renderers = {
    calendar: renderCalendar, aufgaben: renderTasks, termine: renderTermine,
    berichte: renderBerichte, angebote: renderAngebote, kontakte: renderKontakte, raeume: renderRaeume,
  };
  root.innerHTML = "";
  renderers[state.tab](root);
}

function pill(pillClass, pillLabel) {
  return `<span class="pill ${esc(pillClass)}">${esc(pillLabel)}</span>`;
}

function addToggleButton(container, tabId, labelWhenClosed) {
  if (!isEditor()) return;
  const btn = document.createElement("button");
  btn.className = "btn sm amber";
  btn.style.marginBottom = "10px";
  btn.textContent = state.formOpen[tabId] ? "Abbrechen" : labelWhenClosed;
  btn.addEventListener("click", () => {
    state.formOpen[tabId] = !state.formOpen[tabId];
    state.editing[tabId] = null;
    render();
  });
  container.appendChild(btn);
}

async function removeDoc(col, id) {
  if (!isEditor()) return;
  const ok = await confirmDialog("Diesen Eintrag wirklich löschen? Das kann nicht rückgängig gemacht werden.");
  if (!ok) return;
  await deleteDoc(doc(db, col, id));
}

function startEdit(col, id) {
  const tabId = COL_TO_TAB[col];
  state.editing[tabId] = id;
  state.formOpen[tabId] = true;
  render();
}

// Verdrahtet sowohl Löschen- als auch Bearbeiten-Icons innerhalb eines Containers.
function wireRowActions(root) {
  $$("[data-del]", root).forEach((btn) => {
    btn.addEventListener("click", () => {
      const [col, id] = btn.dataset.del.split(":");
      removeDoc(col, id);
    });
  });
  $$("[data-edit]", root).forEach((btn) => {
    btn.addEventListener("click", () => {
      const [col, id] = btn.dataset.edit.split(":");
      startEdit(col, id);
    });
  });
}
function wireDeletes(root) { wireRowActions(root); }

function rowActionButtons(col, id) {
  if (!isEditor()) return "";
  return `<button class="btn icon sm" data-edit="${col}:${id}" title="Bearbeiten">✎</button>
          <button class="btn icon sm" data-del="${col}:${id}" title="Löschen">✕</button>`;
}

// ---------- Wochenkalender ----------

// Parst "08:30-13:30", "08:30–13:30", "9-12" usw. in Minuten seit Mitternacht.
function parseTimeRange(str) {
  if (!str) return null;
  const m = String(str).match(/(\d{1,2})[:.]?(\d{2})?\s*[-–—]\s*(\d{1,2})[:.]?(\d{2})?/);
  if (!m) return null;
  const sh = +m[1], sm = +(m[2] || 0), eh = +m[3], em = +(m[4] || 0);
  let start = sh * 60 + sm, end = eh * 60 + em;
  if (end <= start) end += 24 * 60;
  return { start, end };
}

// Ordnet überlappende Termine eines Tages nebeneinander an (wie Google Calendar).
function layoutDayEvents(events) {
  const timed = [];
  const allday = [];
  events.forEach((e) => {
    const range = parseTimeRange(e.time);
    if (range) timed.push({ ...e, range }); else allday.push(e);
  });
  timed.sort((a, b) => a.range.start - b.range.start);
  const colEnds = [];
  timed.forEach((e) => {
    let placed = false;
    for (let i = 0; i < colEnds.length; i++) {
      if (colEnds[i] <= e.range.start) { e.col = i; colEnds[i] = e.range.end; placed = true; break; }
    }
    if (!placed) { e.col = colEnds.length; colEnds.push(e.range.end); }
  });
  const colCount = Math.max(1, colEnds.length);
  timed.forEach((e) => (e.colCount = colCount));
  return { timed, allday };
}

function renderCalendar(root) {
  const card = document.createElement("div");
  card.className = "card";
  const openTasks = (state.data.tasks || []).filter((t) => t.pillClass !== "ok").length;
  card.innerHTML = `
    <div class="statbar" style="margin-bottom:14px">
      <div class="stat c-blue"><span class="small">Feste Angebote</span><b class="num">${(state.data.weekEvents || []).length}</b></div>
      <div class="stat c-orange"><span class="small">Offene Aufgaben</span><b class="num">${openTasks}</b></div>
      <div class="stat c-purple"><span class="small">Angebote in Planung</span><b class="num">${(state.data.pipeline || []).length}</b></div>
    </div>
    <h2 class="section-title">${ICONS.calendar} Wochenkalender</h2>
    <div class="legend">
      <span class="tag kinder">Kinder</span><span class="tag jugend">Jugendliche</span>
      <span class="tag erwachsene">Erwachsene</span><span class="tag allgemein">Allgemein</span>
    </div>
    <div id="cal-form-slot"></div>
    <div id="gcal-wrap"></div>
  `;
  root.appendChild(card);
  addToggleButton($("#cal-form-slot", card), "calendar", "+ Termin zum Wochenkalender hinzufügen");
  const editId = state.editing.calendar;
  const existing = editId ? (state.data.weekEvents || []).find((e) => e.id === editId) : null;
  if (state.formOpen.calendar) card.querySelector("#cal-form-slot").appendChild(calendarForm(existing));

  const byDay = {};
  WEEKDAYS.forEach((d) => (byDay[d] = []));
  (state.data.weekEvents || []).forEach((e) => { if (byDay[e.weekday]) byDay[e.weekday].push(e); });

  const hours = [];
  for (let h = GCAL_START_HOUR; h < GCAL_END_HOUR; h++) hours.push(h);
  const gridHeight = hours.length * GCAL_ROW_H;

  // Ganztägige / nicht lesbare Zeiten oben als Chips sammeln
  const alldayByDay = {};
  WEEKDAYS.forEach((d) => (alldayByDay[d] = layoutDayEvents(byDay[d]).allday));
  const hasAllday = Object.values(alldayByDay).some((a) => a.length);

  const wrap = $("#gcal-wrap", card);
  wrap.innerHTML = `
    <div class="gcal">
      <div class="gcal-corner"></div>
      ${WEEKDAYS.map((d) => `<div class="gcal-daylabel${d === TODAY_LABEL ? " today" : ""}">${d}</div>`).join("")}
      ${hasAllday ? `<div class="gcal-corner-small"></div>` + WEEKDAYS.map((d) =>
        `<div class="gcal-allday">${alldayByDay[d].map((e) => `
          <div class="gcal-chip ${esc(e.category)}" data-edit-chip="${e.id}">${esc(e.title)}</div>`).join("")}</div>`).join("") : ""}
      <div class="gcal-timecol" style="height:${gridHeight}px">
        ${hours.map((h) => `<div class="gcal-hour">${String(h).padStart(2, "0")}:00</div>`).join("")}
      </div>
      ${WEEKDAYS.map((d) => {
        const { timed } = layoutDayEvents(byDay[d]);
        const dayStartMin = GCAL_START_HOUR * 60, dayEndMin = GCAL_END_HOUR * 60;
        const eventsHtml = timed.map((e) => {
          const top = ((Math.max(e.range.start, dayStartMin) - dayStartMin) / 60) * GCAL_ROW_H;
          const height = Math.max(((Math.min(e.range.end, dayEndMin) - Math.max(e.range.start, dayStartMin)) / 60) * GCAL_ROW_H, 22);
          const widthPct = 100 / e.colCount;
          const leftPct = e.col * widthPct;
          const fullText = [e.time, e.title, e.meta].filter(Boolean).join(" · ");
          return `<div class="gcal-event ${esc(e.category)}${e.colCount >= 2 ? " narrow" : ""}" data-cal-edit="${e.id}" title="${esc(fullText)}"
              style="top:${top}px;height:${height}px;left:calc(${leftPct}% + 2px);width:calc(${widthPct}% - 4px)">
              <span class="t">${esc(e.time)}</span><span class="ti">${esc(e.title)}</span>
              ${e.meta ? `<span class="me">${esc(e.meta)}</span>` : ""}
              ${isEditor() ? `<button class="gcal-del" data-del="weekEvents:${e.id}" title="Löschen">✕</button>` : ""}
            </div>`;
        }).join("");
        const hourSlots = hours.map((h, i) => `<div class="gcal-slot" style="top:${i * GCAL_ROW_H}px" data-add-day="${d}" data-add-hour="${h}"></div>`).join("");
        return `<div class="gcal-daycol${d === TODAY_LABEL ? " today" : ""}" style="height:${gridHeight}px">${hourSlots}${eventsHtml}</div>`;
      }).join("")}
    </div>
  `;

  // Klick auf Termin-Block oder Chip → bearbeiten
  $$("[data-cal-edit]", wrap).forEach((el) => {
    el.addEventListener("click", (ev) => {
      if (ev.target.closest(".gcal-del")) return;
      startEdit("weekEvents", el.dataset.calEdit);
    });
  });
  $$("[data-edit-chip]", wrap).forEach((el) => {
    el.addEventListener("click", () => startEdit("weekEvents", el.dataset.editChip));
  });
  $$("[data-del]", wrap).forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const [col, id] = btn.dataset.del.split(":");
      removeDoc(col, id);
    });
  });
  // Klick auf leeres Zeitfeld → neuer Termin, vorausgefüllt
  if (isEditor()) {
    $$("[data-add-day]", wrap).forEach((el) => {
      el.addEventListener("click", () => {
        const h = +el.dataset.addHour;
        state.editing.calendar = null;
        state.formOpen.calendar = true;
        state._prefillWeekday = el.dataset.addDay;
        state._prefillTime = `${String(h).padStart(2, "0")}:00-${String(h + 1).padStart(2, "0")}:00`;
        render();
      });
    });
  }
  wireRowActions(card);
}

function calendarForm(existing) {
  const f = document.createElement("form");
  f.className = "form-grid";
  const v = existing || {};
  const prefillWeekday = v.weekday || state._prefillWeekday || WEEKDAYS[0];
  const prefillTime = v.time || state._prefillTime || "";
  state._prefillWeekday = null; state._prefillTime = null;
  f.innerHTML = `
    <select name="weekday">${WEEKDAYS.map((d) => `<option value="${d}" ${prefillWeekday === d ? "selected" : ""}>${d}</option>`).join("")}</select>
    <input name="time" placeholder="Zeit, z. B. 15:00–16:00" required value="${esc(prefillTime)}">
    <input name="title" placeholder="Titel" required style="grid-column:1/-1" value="${esc(v.title || "")}">
    <input name="meta" placeholder="Person / Raum (optional)" style="grid-column:1/-1" value="${esc(v.meta || "")}">
    <select name="category">${CATEGORY_OPTIONS.map((c) => `<option value="${c.v}" ${v.category === c.v ? "selected" : ""}>${c.l}</option>`).join("")}</select>
    <button class="btn sm amber" type="submit" style="align-self:end">${existing ? "Änderungen speichern" : "Speichern"}</button>
  `;
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const payload = {
      weekday: fd.get("weekday"), time: fd.get("time"), title: fd.get("title"),
      meta: fd.get("meta") || "", category: fd.get("category"),
    };
    if (existing) {
      await updateDoc(doc(db, "weekEvents", existing.id), payload);
    } else {
      payload.createdAt = serverTimestamp();
      await addDoc(collection(db, "weekEvents"), payload);
    }
    state.formOpen.calendar = false;
    state.editing.calendar = null;
    render();
  });
  return f;
}

// ---------- Aufgaben ----------

function renderTasks(root) {
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `<h2 class="section-title">${ICONS.aufgaben} Aufgaben</h2><div id="form-slot"></div><div class="list" style="display:flex;flex-direction:column;gap:8px"></div>`;
  root.appendChild(card);
  addToggleButton($("#form-slot", card), "aufgaben", "+ Aufgabe hinzufügen");
  const editId = state.editing.aufgaben;
  const existing = editId ? (state.data.tasks || []).find((a) => a.id === editId) : null;
  if (state.formOpen.aufgaben) card.querySelector("#form-slot").appendChild(simpleForm("tasks", [
    { name: "title", placeholder: "Aufgabe", required: true, full: true },
    { name: "who", select: TEAM_OPTIONS },
    { name: "due", placeholder: "Frist (optional)" },
    { name: "pillLabel", placeholder: "Status-Text, z. B. offen" },
    { name: "pillClass", select: PILL_OPTIONS },
  ], "aufgaben", existing));
  const list = card.querySelector(".list");
  (state.data.tasks || []).forEach((a) => {
    list.innerHTML += `
      <div class="row">
        <div style="display:flex;flex-direction:column;gap:2px">
          <span class="row-title">${esc(a.title)}</span>
          <span class="small">${avatarGroup(a.who)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <span class="num muted">${esc(a.due || "")}</span>
          ${pill(a.pillClass, a.pillLabel)}
          <div class="item-actions">${rowActionButtons("tasks", a.id)}</div>
        </div>
      </div>`;
  });
  wireRowActions(card);
}

// ---------- Termine (Monatskalender) ----------

function fmtDate(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function renderTermine(root) {
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `<h2 class="section-title">${ICONS.termine} Termine</h2><div id="form-slot"></div>
    <div class="cal-head">
      <button class="btn icon sm" id="cal-prev" title="Vorheriger Monat">‹</button>
      <span class="cal-title" id="cal-title"></span>
      <button class="btn icon sm" id="cal-next" title="Nächster Monat">›</button>
    </div>
    <div class="cal-grid" id="cal-dows"></div>
    <div class="cal-grid" id="cal-days" style="margin-bottom:16px"></div>
    <h3 class="section-title" style="font-size:13px">Nächste Termine</h3>
    <div class="list" id="termine-list" style="display:flex;flex-direction:column;gap:8px"></div>`;
  root.appendChild(card);
  addToggleButton($("#form-slot", card), "termine", "+ Termin hinzufügen");
  const editId = state.editing.termine;
  const existing = editId ? (state.data.appointments || []).find((s) => s.id === editId) : null;
  if (state.formOpen.termine) card.querySelector("#form-slot").appendChild(terminForm(existing));

  const { y, m } = state.calMonth;
  $("#cal-title", card).textContent = `${MONTH_NAMES[m]} ${y}`;
  $("#cal-prev", card).addEventListener("click", () => {
    state.calMonth.m -= 1;
    if (state.calMonth.m < 0) { state.calMonth.m = 11; state.calMonth.y -= 1; }
    render();
  });
  $("#cal-next", card).addEventListener("click", () => {
    state.calMonth.m += 1;
    if (state.calMonth.m > 11) { state.calMonth.m = 0; state.calMonth.y += 1; }
    render();
  });

  const dowRow = $("#cal-dows", card);
  WEEKDAYS.forEach((d) => { dowRow.innerHTML += `<div class="cal-dow">${d}</div>`; });

  const byDate = {};
  (state.data.appointments || []).forEach((a) => { if (a.date) { (byDate[a.date] ||= []).push(a); } });

  const first = new Date(y, m, 1);
  const startOffset = (first.getDay() + 6) % 7; // Montag = 0
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const todayStr = fmtDate(new Date());
  const daysGrid = $("#cal-days", card);
  for (let i = 0; i < startOffset; i++) {
    const d = new Date(y, m, 1 - (startOffset - i));
    daysGrid.appendChild(buildDayCell(d, byDate[fmtDate(d)] || [], true, todayStr));
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(y, m, day);
    daysGrid.appendChild(buildDayCell(d, byDate[fmtDate(d)] || [], false, todayStr));
  }
  const totalCells = startOffset + daysInMonth;
  const trailing = (7 - (totalCells % 7)) % 7;
  for (let i = 1; i <= trailing; i++) {
    const d = new Date(y, m + 1, i);
    daysGrid.appendChild(buildDayCell(d, byDate[fmtDate(d)] || [], true, todayStr));
  }

  const list = $("#termine-list", card);
  (state.data.appointments || []).slice().sort((a, b) => (a.date || "").localeCompare(b.date || "")).forEach((s) => {
    list.innerHTML += `
      <div class="row">
        <div style="display:flex;flex-direction:column;gap:2px">
          <span class="row-title">${esc(s.title)}</span>
          <span class="small">${esc(s.place || "")}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <span class="num muted">${s.date ? new Date(s.date + "T00:00").toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }) : ""}${s.time ? " · " + esc(s.time) : ""}</span>
          ${pill(s.pillClass, s.pillLabel)}
          <div class="item-actions">${rowActionButtons("appointments", s.id)}</div>
        </div>
      </div>`;
  });
  wireRowActions(card);
}

function buildDayCell(d, items, otherMonth, todayStr) {
  const cell = document.createElement("div");
  const dStr = fmtDate(d);
  cell.className = "cal-day" + (otherMonth ? " other-month" : "") + (dStr === todayStr ? " today" : "");
  cell.innerHTML = `<span class="dn">${d.getDate()}</span>` +
    items.slice(0, 3).map((a) => `<span class="cal-chip ${esc(a.pillClass || "")}">${esc(a.title)}</span>`).join("") +
    (items.length > 3 ? `<span class="small muted">+${items.length - 3} weitere</span>` : "");
  if (isEditor()) {
    cell.addEventListener("click", () => {
      state.editing.termine = null;
      state.formOpen.termine = true;
      state._prefillDate = dStr;
      render();
    });
  }
  return cell;
}

function terminForm(existing) {
  const f = document.createElement("form");
  f.className = "form-grid";
  const v = existing || {};
  const prefillDate = v.date || state._prefillDate || fmtDate(new Date());
  state._prefillDate = null;
  f.innerHTML = `
    <input name="date" type="date" required value="${esc(prefillDate)}">
    <input name="time" placeholder="Uhrzeit, z. B. 10:30 oder 10–15 Uhr" value="${esc(v.time || "")}">
    <input name="title" placeholder="Titel" required style="grid-column:1/-1" value="${esc(v.title || "")}">
    <input name="place" placeholder="Ort" value="${esc(v.place || "")}">
    <input name="pillLabel" placeholder="Status-Text" value="${esc(v.pillLabel || "")}">
    <select name="pillClass">${PILL_OPTIONS.map((o) => `<option value="${o.v}" ${v.pillClass === o.v ? "selected" : ""}>${o.l}</option>`).join("")}</select>
    <button class="btn sm amber" type="submit" style="align-self:end">${existing ? "Änderungen speichern" : "Speichern"}</button>
  `;
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const payload = {
      date: fd.get("date"), time: fd.get("time") || "", title: fd.get("title"),
      place: fd.get("place") || "", pillLabel: fd.get("pillLabel") || "", pillClass: fd.get("pillClass"),
    };
    if (existing) {
      await updateDoc(doc(db, "appointments", existing.id), payload);
    } else {
      payload.createdAt = serverTimestamp();
      await addDoc(collection(db, "appointments"), payload);
    }
    state.formOpen.termine = false;
    state.editing.termine = null;
    render();
  });
  return f;
}

// ---------- Berichte ----------

function renderBerichte(root) {
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between">
      <h2 class="section-title">${ICONS.berichte} Berichte</h2>
      <button class="btn sm" id="export-pdf">📄 Als PDF exportieren</button>
    </div>
    <div id="form-slot"></div><div class="list" style="display:flex;flex-direction:column;gap:8px"></div>`;
  root.appendChild(card);
  $("#export-pdf", card).addEventListener("click", exportReportsPDF);
  addToggleButton($("#form-slot", card), "berichte", "+ Bericht schreiben");
  const editId = state.editing.berichte;
  const existing = editId ? (state.data.reports || []).find((b) => b.id === editId) : null;
  if (state.formOpen.berichte) card.querySelector("#form-slot").appendChild(simpleForm("reports", [
    { name: "author", placeholder: "Dein Name", required: true },
    { name: "date", placeholder: "Datum, z. B. 7.12." },
    { name: "pillLabel", placeholder: "Bericht / Vorschlag" },
    { name: "pillClass", select: PILL_OPTIONS },
    { name: "text", placeholder: "Was ist passiert? Freitext …", full: true, textarea: true, required: true },
  ], "berichte", existing));
  const list = card.querySelector(".list");
  (state.data.reports || []).slice().sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)).forEach((b) => {
    list.innerHTML += `
      <div class="row" style="align-items:flex-start;flex-direction:column;gap:4px">
        <div style="display:flex;justify-content:space-between;width:100%">
          <span class="row-title"><span class="avatar">${esc(initials(b.author))}</span> ${esc(b.author)} — ${esc(b.date || "")}</span>
          <div style="display:flex;gap:8px;align-items:center">
            ${pill(b.pillClass, b.pillLabel)}
            <div class="item-actions">${rowActionButtons("reports", b.id)}</div>
          </div>
        </div>
        <span class="small" style="white-space:pre-line">${esc(b.text)}</span>
      </div>`;
  });
  wireRowActions(card);
}

function exportReportsPDF() {
  const reports = (state.data.reports || []).slice()
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const win = window.open("", "_blank");
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Berichte — Koordinationsplattform Ehrenamt</title>
    <style>
      body{font-family:Arial,sans-serif;padding:24px;color:#1E2A3A}
      h1{font-size:18px;margin-bottom:4px}
      .sub{color:#64748B;font-size:12px;margin-bottom:20px}
      .r{border-bottom:1px solid #E2E8F0;padding:10px 0}
      .r b{font-size:13px}
      .r .meta{color:#64748B;font-size:11px;margin-bottom:4px}
      .r p{margin:4px 0 0;font-size:12.5px;white-space:pre-wrap}
    </style></head><body>
    <h1>Berichte — Koordinationsplattform Ehrenamt</h1>
    <div class="sub">GU Wartenberger Str. 120 · exportiert am ${new Date().toLocaleDateString("de-DE")}</div>
    ${reports.map((r) => `<div class="r"><b>${esc(r.author)}</b> — <span class="meta">${esc(r.date || "")} · ${esc(r.pillLabel || "")}</span><p>${esc(r.text)}</p></div>`).join("")}
    </body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}

// ---------- Angebote in Planung ----------

function renderAngebote(root) {
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `<h2 class="section-title">${ICONS.angebote} Angebote in Planung</h2><div id="form-slot"></div><div class="list" style="display:flex;flex-direction:column;gap:8px"></div>`;
  root.appendChild(card);
  addToggleButton($("#form-slot", card), "angebote", "+ Angebot hinzufügen");
  const editId = state.editing.angebote;
  const existing = editId ? (state.data.pipeline || []).find((o) => o.id === editId) : null;
  if (state.formOpen.angebote) card.querySelector("#form-slot").appendChild(simpleForm("pipeline", [
    { name: "name", placeholder: "Name des Angebots", required: true, full: true },
    { name: "partner", placeholder: "Partner / Verantwortliche" },
    { name: "pillLabel", placeholder: "Status-Text, z. B. In Planung" },
    { name: "pillClass", select: PILL_OPTIONS },
  ], "angebote", existing));
  const list = card.querySelector(".list");
  (state.data.pipeline || []).forEach((o) => {
    list.innerHTML += `
      <div class="row">
        <div style="display:flex;flex-direction:column;gap:2px">
          <span class="row-title">${esc(o.name)}</span>
          <span class="small">${esc(o.partner || "")}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          ${pill(o.pillClass, o.pillLabel)}
          <div class="item-actions">${rowActionButtons("pipeline", o.id)}</div>
        </div>
      </div>`;
  });
  wireRowActions(card);
}

// ---------- Kontakte ----------

function renderKontakte(root) {
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `<h2 class="section-title">${ICONS.kontakte} Kontakte</h2>
    <div class="search-box"><input type="search" id="kontakte-search" placeholder="Suche nach Name, Organisation …"></div>
    <div id="form-slot"></div><div class="list" style="display:flex;flex-direction:column;gap:8px"></div>`;
  root.appendChild(card);
  $("#kontakte-search", card).value = state.kontakteQuery;
  $("#kontakte-search", card).addEventListener("input", (e) => {
    state.kontakteQuery = e.target.value;
    render();
  });
  addToggleButton($("#form-slot", card), "kontakte", "+ Kontakt hinzufügen");
  const editId = state.editing.kontakte;
  const existing = editId ? (state.data.contacts || []).find((c) => c.id === editId) : null;
  if (state.formOpen.kontakte) card.querySelector("#form-slot").appendChild(simpleForm("contacts", [
    { name: "org", placeholder: "Organisation", required: true, full: true },
    { name: "person", placeholder: "Ansprechperson" },
    { name: "topic", placeholder: "Thema" },
    { name: "email", placeholder: "E-Mail" },
    { name: "phone", placeholder: "Telefon" },
  ], "kontakte", existing));
  const q = state.kontakteQuery.trim().toLowerCase();
  const list = card.querySelector(".list");
  (state.data.contacts || [])
    .filter((c) => !q || [c.org, c.person, c.topic].some((v) => (v || "").toLowerCase().includes(q)))
    .forEach((c) => {
      list.innerHTML += `
        <div class="row">
          <div style="display:flex;flex-direction:column;gap:2px">
            <span class="row-title">${esc(c.org)}</span>
            <span class="small">${esc(c.topic || "")}${c.person ? " · " + esc(c.person) : ""}</span>
            <span class="small muted">${c.email ? `✉ ${esc(c.email)}` : ""}${c.email && c.phone ? "  ·  " : ""}${c.phone ? `☎ ${esc(c.phone)}` : ""}</span>
          </div>
          <div class="item-actions">${rowActionButtons("contacts", c.id)}</div>
        </div>`;
    });
  if (!list.innerHTML) list.innerHTML = '<p class="small muted">Keine Treffer.</p>';
  wireRowActions(card);
}

// ---------- Raumverteilung ----------

const BUILDING_GROUPS = [
  { title: "Haus 3", buildings: ["A", "B", "C"], color: "c-blue" },
  { title: "Haus 2", buildings: ["D", "E", "F"], color: "c-purple" },
];

// Fällt auf eine Gebäude-Zuordnung zurück, wenn das Feld "building" (noch) leer ist,
// aber Code oder Name eindeutig mit einem Haus-Buchstaben beginnt (z. B. "F.00.03").
function inferBuilding(r) {
  if (r.building) return r.building;
  const src = String(r.code || r.room || "");
  const m1 = src.match(/\b([A-F])[.\s]/); // z. B. "F.00.03", "B 02.21"
  if (m1) return m1[1];
  const m2 = src.match(/\b([A-F])\b/); // z. B. "Haus D" (alleinstehender Buchstabe)
  return m2 ? m2[1] : "";
}

function roomCard(r) {
  return `
    <div class="room-card">
      <div class="room-card-head">
        ${r.code ? `<span class="room-code">${esc(r.code)}</span>` : ""}
        <span class="room-name">${esc(r.room)}</span>
      </div>
      <div class="room-usedfor">${esc(r.usedFor || "Keine Nutzung hinterlegt")}</div>
      <div class="item-actions" style="margin-top:6px">${rowActionButtons("rooms", r.id)}</div>
    </div>`;
}

function renderRaeume(root) {
  const card = document.createElement("div");
  card.className = "card";
  const rooms = (state.data.rooms || []).map((r) => ({ ...r, _building: inferBuilding(r) }));
  const assignedLetters = BUILDING_GROUPS.flatMap((g) => g.buildings);
  const central = rooms.filter((r) => !assignedLetters.includes(r._building));
  card.innerHTML = `
    <div class="statbar" style="margin-bottom:14px">
      <div class="stat c-green"><span class="small">Räume gesamt</span><b class="num">${rooms.length}</b></div>
      <div class="stat c-blue"><span class="small">Haus 3 (A·B·C)</span><b class="num">${rooms.filter((r) => BUILDING_GROUPS[0].buildings.includes(r._building)).length}</b></div>
      <div class="stat c-purple"><span class="small">Haus 2 (D·E·F)</span><b class="num">${rooms.filter((r) => BUILDING_GROUPS[1].buildings.includes(r._building)).length}</b></div>
      <div class="stat c-orange"><span class="small">Zentrale Räume</span><b class="num">${central.length}</b></div>
    </div>
    <h2 class="section-title">${ICONS.raeume} Raumverteilung</h2>
    <div id="form-slot"></div>
    <div id="raeume-groups"></div>
  `;
  root.appendChild(card);
  addToggleButton($("#form-slot", card), "raeume", "+ Raum hinzufügen");
  const editId = state.editing.raeume;
  const existing = editId ? (state.data.rooms || []).find((r) => r.id === editId) : null;
  if (state.formOpen.raeume) card.querySelector("#form-slot").appendChild(simpleForm("rooms", [
    { name: "building", select: BUILDING_OPTIONS },
    { name: "code", placeholder: "Raum-Code, z. B. A.00.03" },
    { name: "room", placeholder: "Bezeichnung, z. B. Männercafé", required: true, full: true },
    { name: "usedFor", placeholder: "Nutzung / wer hat Zugang / Zeiten", full: true },
  ], "raeume", existing));

  const groupsEl = $("#raeume-groups", card);
  BUILDING_GROUPS.forEach((g) => {
    const items = rooms.filter((r) => g.buildings.includes(r._building))
      .sort((a, b) => (a._building + (a.code || "")).localeCompare(b._building + (b.code || "")));
    const wrap = document.createElement("div");
    wrap.className = `room-section ${g.color}`;
    wrap.innerHTML = `
      <div class="room-section-head">
        <span>${esc(g.title)} <span class="muted small">(Aufgänge ${g.buildings.join(", ")})</span></span>
        <span class="room-count">${items.length}</span>
      </div>
      <div class="room-grid">${items.length ? items.map(roomCard).join("") : '<p class="small muted">Keine Räume eingetragen.</p>'}</div>`;
    groupsEl.appendChild(wrap);
  });
  if (central.length) {
    const wrap = document.createElement("div");
    wrap.className = "room-section c-orange";
    wrap.innerHTML = `
      <div class="room-section-head">
        <span>Zentrale Räume <span class="muted small">(Verwaltung / gemeinsam genutzt, kein festes Haus)</span></span>
        <span class="room-count">${central.length}</span>
      </div>
      <div class="room-grid">${central.map(roomCard).join("")}</div>`;
    groupsEl.appendChild(wrap);
  }
  wireRowActions(card);
}

// ---------- shared helpers ----------

function simpleForm(col, fields, tabId, existing) {
  const f = document.createElement("form");
  f.className = "form-grid";
  const v = existing || {};
  fields.forEach((fl) => {
    let el;
    if (fl.select) {
      el = `<select name="${fl.name}">${fl.select.map((o) => `<option value="${o.v}" ${v[fl.name] === o.v ? "selected" : ""}>${o.l}</option>`).join("")}</select>`;
    } else if (fl.textarea) {
      el = `<textarea name="${fl.name}" placeholder="${fl.placeholder || ""}" ${fl.required ? "required" : ""}>${esc(v[fl.name] || "")}</textarea>`;
    } else {
      el = `<input name="${fl.name}" placeholder="${fl.placeholder || ""}" ${fl.required ? "required" : ""} value="${esc(v[fl.name] || "")}">`;
    }
    f.insertAdjacentHTML("beforeend", fl.full ? `<div style="grid-column:1/-1">${el}</div>` : el);
  });
  f.insertAdjacentHTML("beforeend", `<button class="btn sm amber" type="submit" style="align-self:end">${existing ? "Änderungen speichern" : "Speichern"}</button>`);
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const payload = {};
    fields.forEach((fl) => (payload[fl.name] = fd.get(fl.name) || ""));
    if (existing) {
      await updateDoc(doc(db, col, existing.id), payload);
    } else {
      payload.createdAt = serverTimestamp();
      await addDoc(collection(db, col), payload);
    }
    state.formOpen[tabId] = false;
    state.editing[tabId] = null;
    render();
  });
  return f;
}
