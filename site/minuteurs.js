// Kitchen timers, each with its name. They live in the page (a website cannot create a
// timer in the phone's Clock app): a bar at the bottom of the screen, on every page of the
// notebook, kept across pages and reloads. They ring while the notebook is on screen.
import { ring, pop } from "./animations.js";

const KEY = "minuteurs";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// [{ id, nom, fin (ms since 1970), duree (ms, for the ring) }]
let timers = [];
try {
  timers = (JSON.parse(localStorage.getItem(KEY)) || []).filter((t) => t && t.nom && t.fin);
} catch {}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(timers));
  } catch {}
};

const bar = document.createElement("div");
bar.className = "minuteurs no-print";
bar.setAttribute("role", "region");
bar.setAttribute("aria-label", "Minuteurs");

// "24:10", "1:05:00", and "0:00" once over
const left = (t) => {
  const s = Math.max(0, Math.ceil((t.fin - Date.now()) / 1000));
  const mm = String(Math.floor((s % 3600) / 60)).padStart(s >= 3600 ? 2 : 1, "0");
  return `${s >= 3600 ? Math.floor(s / 3600) + ":" : ""}${mm}:${String(s % 60).padStart(2, "0")}`;
};
const over = (t) => t.fin <= Date.now();
const clockOf = (ms) => new Date(ms).toLocaleTimeString("fr-FR", { hour: "numeric", minute: "2-digit" }).replace(":", " h ");

// --- Sound: three short beeps, repeated for a minute or until the timer is closed ---------
let audio = null;
const unlockSound = () => {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume?.();
  } catch {}
};
const beep = () => {
  if (!audio) return;
  try {
    audio.resume?.();
    for (let i = 0; i < 3; i++) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const at = audio.currentTime + i * 0.3;
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + 0.25);
    }
  } catch {}
  navigator.vibrate?.([300, 150, 300, 150, 300]);
};

// --- Screen stays on while a timer runs, so that it can ring --------------------------------
let lock = null;
const keepAwake = async () => {
  const running = timers.some((t) => !over(t));
  try {
    if (running && !lock && document.visibilityState === "visible") {
      lock = await navigator.wakeLock?.request("screen");
      lock?.addEventListener("release", () => (lock = null));
    } else if (!running && lock) {
      await lock.release();
      lock = null;
    }
  } catch {}
};

const title = document.title;
let ticking = null;
let lastBeep = 0;

// One row per timer: the ring of the brand around the fork and the spoon ("Le tour de
// cuisine"), emptying as the time runs, then the name, the time left and the button.
// Rows are rebuilt only when a timer starts, ends or leaves: redrawing them every second
// would restart their animation every second.
let drawn = null;
function render() {
  const now = timers.map((t) => t.id + (over(t) ? "!" : "")).join("|");
  if (now !== drawn) {
    drawn = now;
    bar.innerHTML = timers
      .map(
        (t) => `<div class="minuteur${over(t) ? " fini" : ""}${t.duree ? "" : " sans-duree"}" data-id="${esc(t.id)}">
        ${ring}
        <span class="nom">${esc(t.nom)}</span>
        <span class="reste" aria-live="${over(t) ? "assertive" : "off"}"></span>
        <button type="button" data-stop="${esc(t.id)}" aria-label="${over(t) ? "OK, fermer" : "Arrêter"} le minuteur ${esc(t.nom)}">${over(t) ? "OK" : "Arrêter"}</button>
      </div>`
      )
      .join("");
  }
  for (const t of timers) {
    const row = bar.querySelector(`[data-id="${CSS.escape(t.id)}"]`);
    if (!row) continue;
    const text = over(t) ? `Terminé à ${clockOf(t.fin)}` : left(t);
    const reste = row.querySelector(".reste");
    if (reste.textContent !== text) reste.textContent = text;
    // The arc is what is left: full at the start, gone at the end (path length 100)
    const part = over(t) ? 100 : t.duree ? Math.max(0, Math.min(100, ((t.fin - Date.now()) / t.duree) * 100)) : null;
    if (part != null) row.querySelector(".lk-ring-active").style.strokeDasharray = `${part.toFixed(2)} 100`;
  }
  bar.hidden = !timers.length;
  // Leave room for the bar at the bottom of the page
  if (bar.parentElement === document.body) document.body.style.paddingBottom = timers.length ? `${bar.offsetHeight}px` : "";
}

function tick() {
  const done = timers.filter(over);
  // Ring when a timer ends, then every five seconds for a minute, until it is closed
  const ringing = done.filter((t) => Date.now() - t.fin < 60_000);
  if (ringing.length && Date.now() - lastBeep > 5000) {
    lastBeep = Date.now();
    beep();
  }
  document.title = done.length ? `⏰ ${done[0].nom}` : title;
  render();
  keepAwake();
  if (!timers.length && ticking) {
    clearInterval(ticking);
    ticking = null;
  }
}
const run = () => {
  ticking ??= setInterval(tick, 1000);
  tick();
};

export function startTimer(nom, minutes) {
  unlockSound();
  timers.push({ id: `${Date.now()}-${Math.round(Math.random() * 1e6)}`, nom, fin: Date.now() + minutes * 60_000, duree: minutes * 60_000 });
  save();
  run();
}

// The bar sits in the page, or inside the cooking mode while it is open (a modal dialog
// hides everything else)
export function mountTimers(parent = document.body) {
  if (bar.parentElement !== parent) {
    document.body.style.paddingBottom = "";
    const nav = parent === document.body ? null : parent.querySelector(".cuisine-nav");
    nav ? nav.before(bar) : ((parent !== document.body && parent.querySelector(".cuisine-in")) || parent).append(bar);
  }
  render();
}

export function initTimers() {
  mountTimers();
  // Any "Minuteur 30 min" button on the page starts a named timer
  document.addEventListener("click", (ev) => {
    const start = ev.target.closest?.("[data-timer]");
    if (start) {
      pop(start);
      return startTimer(start.dataset.name, Number(start.dataset.timer));
    }
    const stop = ev.target.closest?.("[data-stop]");
    if (!stop) return;
    timers = timers.filter((t) => t.id !== stop.dataset.stop);
    save();
    tick();
  });
  // Another tab or page of the notebook changed the timers
  window.addEventListener("storage", (ev) => {
    if (ev.key !== KEY) return;
    try {
      timers = JSON.parse(ev.newValue) || [];
    } catch {}
    run();
  });
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && timers.length && tick());
  if (timers.length) run();
}
