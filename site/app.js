// Behaviour of the page types: recipe page, home, shopping list, cooking several dishes.
import { qtyText, nameText, portionsText, bounds, formatBounds } from "./quantites.js";
import { plan, clock, duration } from "./planning.js";
import { ficheHtml, stepExtras, stepHead, prepRow, dishLegend, ICON } from "./fiche.js";
import { initTimers, mountTimers } from "./minuteurs.js";
import { duo, duoSeul, reveal, celebrate, pop } from "./animations.js";

const data = JSON.parse(document.getElementById("data").textContent);
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const norm = (s) => s.toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// localStorage can be unavailable (private mode): fall back to memory
const memory = {};
const store = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return memory[key] ?? fallback;
    }
  },
  set(key, value) {
    memory[key] = value;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  },
};

// Portions move by 1, by 5 for big batches, by ½ for "1 saladier"
const stepOf = (base) => (base <= 2 ? 0.5 : base >= 20 && base % 5 === 0 ? 5 : 1);

// --- My list --------------------------------------------------------------------
// The dishes picked for the shopping list and for cooking: slug -> portions, kept on the device.
// Every + of the notebook (a card, a recipe) does the same thing: it adds the dish, or takes
// it away, and stays where it is. portionsOf says for how many, when the page knows.
const showAdds = () => {
  const plats = store.get("courses.plats", {});
  showCount();
  for (const b of $$(".row-add[data-add]")) {
    const on = plats[b.dataset.add] != null;
    b.setAttribute("aria-pressed", on);
    b.title = on ? "Retirer de ma liste" : "Ajouter à ma liste";
  }
};
const wireAdds = (portionsOf = (b) => Number(b.dataset.n)) => {
  for (const b of $$(".row-add[data-add]"))
    b.addEventListener("click", (ev) => {
      ev.preventDefault();
      const plats = store.get("courses.plats", {});
      const adding = plats[b.dataset.add] == null;
      if (adding) plats[b.dataset.add] = portionsOf(b);
      else delete plats[b.dataset.add];
      store.set("courses.plats", plats);
      showAdds();
      if (adding) celebrate(b);
    });
  showAdds();
};

// The PDF of the page (a recipe at the portions shown, a menu, the shopping list), made here,
// in the browser, when it is asked for (site/pdf.js, loaded on demand). Two buttons use it: the
// share button sends it through the share sheet of the phone (WhatsApp, Messages, mail…),
// "Télécharger le PDF" saves it. On a computer, where files cannot be shared, the share button
// saves it too. `state()` names what the file shows (it is made once per state), `make(pdf)`
// makes it with site/pdf.js.
const wirePdf = (titre, state, make) => {
  let made = null; // { key, file }
  const file = async () => {
    const key = String(state());
    if (made?.key !== key) made = { key, file: await make(await import("./pdf.js")) };
    return made.file;
  };
  const download = (f) => {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(f), download: f.name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  };
  const busy = (b, on) => (on ? b.setAttribute("aria-busy", "true") : b.removeAttribute("aria-busy"));

  const save = $("#pdf");
  save?.addEventListener("click", async () => {
    if (save.getAttribute("aria-busy") === "true") return;
    busy(save, true);
    try {
      download(await file());
    } catch {
      window.print(); // the file could not be made: the browser's own "save as PDF"
    } finally {
      busy(save, false);
    }
  });

  const b = $("#share");
  if (!b) return;
  b.hidden = false;
  const ready = (on) => {
    b.classList.toggle("ready", on);
    $(".share-label", b).textContent = on ? "Envoyer le PDF" : "";
  };
  b.addEventListener("click", async () => {
    if (b.getAttribute("aria-busy") === "true") return;
    const key = String(state());
    try {
      if (made?.key !== key) busy(b, true);
      const f = await file();
      busy(b, false);
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: titre });
      else download(f);
      ready(false);
    } catch (err) {
      busy(b, false);
      if (err?.name === "AbortError") return ready(false); // the share sheet was closed
      // A browser only opens the share sheet right after a tap. The first time, fetching the
      // library can take longer than that: the file is ready, a second tap sends it at once.
      if (err?.name === "NotAllowedError" && made?.key === key) return ready(true);
      // The PDF could not be made: the address of the page goes instead
      try {
        if (navigator.share) await navigator.share({ title: titre, url: location.href });
        else await navigator.clipboard.writeText(location.href);
      } catch {}
    }
  });
};

// A question before a gesture that cannot be taken back: a small sheet, two buttons.
// Resolves to true when the answer is yes.
const ask = (question, detail, yes) =>
  new Promise((done) => {
    const d = document.createElement("dialog");
    d.className = "sheet ask";
    d.setAttribute("aria-labelledby", "ask-q");
    d.innerHTML = `<div class="sheet-in"><span class="sheet-handle" aria-hidden="true"></span>
      <h2 id="ask-q">${esc(question)}</h2>${detail ? `<p class="plain">${esc(detail)}</p>` : ""}
      <div class="actions wide"><button type="button" class="btn" value="non">Annuler</button><button type="button" class="btn primary" value="oui">${esc(yes)}</button></div></div>`;
    document.body.append(d);
    d.addEventListener("click", (ev) => {
      if (ev.target === d) d.close("non"); // a tap on the veil
      else if (ev.target.closest("button")) d.close(ev.target.closest("button").value);
    });
    d.addEventListener("close", () => {
      d.remove();
      done(d.returnValue === "oui");
    });
    d.showModal();
  });

// Three seconds of "cooking" before a menu appears: the fork and the spoon of the logo lean
// towards each other ("Les amoureux", from the brand's animation kit)
const mixing = (then) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lines = ["Je sors les ingrédients…", "Je range les étapes…", "Je règle les minuteurs…"];
  const veil = document.createElement("div");
  veil.className = "mix";
  veil.setAttribute("role", "status");
  veil.innerHTML = `
      ${duo}
      <p class="mix-text">${lines[0]}</p>
      <div class="mix-bar"><i></i></div>`;
  document.body.append(veil);
  const total = calm ? 1200 : 3000;
  // The next line takes the place of the last one, in a box that keeps its size
  const say = (line) => {
    const text = $(".mix-text", veil);
    text.textContent = line;
    text.classList.remove("swap");
    void text.offsetWidth;
    text.classList.add("swap");
  };
  lines.slice(1).forEach((line, i) => setTimeout(() => say(line), ((i + 1) * total) / lines.length));
  setTimeout(() => {
    then();
    veil.remove();
  }, total);
};

// --- Recipe page ----------------------------------------------------------------
// The cooking mode that is on screen, for the one listener that outlives a page redraw
let cooking = null;
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && cooking?.());

// Behaviour of a recipe page that is in the document: a recipe written by the build, or
// a menu drawn by ensemble(). data: { slug, titre, portions, groupes, mise_en_place, etapes }
function initFiche(data) {
  const base = data.portions.nombre;
  const step = stepOf(base);
  // Coming from my list, the address says for how many: /pkaila#p=12
  const wanted = Number((location.hash.match(/^#p=([\d.]+)$/) || [])[1]);
  let n = !data.menu && wanted > 0 ? wanted : base;

  const renderPortions = () => {
    const factor = n / base;
    if (!$("#portions")) return; // a menu: portions are set per dish, before the mix
    $("#portions").textContent = portionsText(data.portions, n);
    for (const li of $$("[data-ing]")) {
      const [g, i] = li.dataset.ing.split(".").map(Number);
      const ing = data.groupes[g].liste[i];
      $(".q", li).textContent = qtyText(ing, factor) || "—";
      $(".n", li).textContent = nameText(ing, factor);
    }
    $("#scale-note").hidden = n === base;
  };
  $("#moins")?.addEventListener("click", () => { n = Math.max(step, n - step); renderPortions(); pop($("#portions")); });
  $("#plus")?.addEventListener("click", () => { n += step; renderPortions(); pop($("#portions")); });

  // The browser's print dialog saves the page as an A4 PDF

  renderPortions();
  wireAdds(() => n); // a recipe joins my list at the portions shown here
  wirePdf(data.titre, () => n, (pdf) => pdf.recipeFile(data, n));

  // Cooking mode: a native <dialog>, so focus stays inside and Escape closes it
  const el = $("#cuisine");
  const hasPrep = data.mise_en_place.length > 0;
  const ings = data.groupes.flatMap((g) => g.liste);
  const state = { tab: "steps", idx: 0, ing: new Set(), prep: new Set(), awake: false };
  let lock = null;

  const keepAwake = async () => {
    try {
      lock = await navigator.wakeLock?.request("screen");
      state.awake = !!lock;
    } catch {
      state.awake = false;
    }
    if (el.open) renderCuisine();
  };

  const pane = () => {
    const factor = n / base;
    const tint = (e) => (data.plats?.[e.plat] ? ` style="--cat:${data.plats[e.plat].couleur}"` : "");
    if (state.tab === "ing")
      return ings
        .map(
          (ing, i) =>
            `<label class="line"><input type="checkbox" data-set="ing" data-i="${i}"${state.ing.has(i) ? " checked" : ""}><b>${esc(qtyText(ing, factor) || "—")}</b><span>${esc(nameText(ing, factor))}</span></label>`
        )
        .join("");
    if (state.tab === "prep")
      return (
        (data.menu ? dishLegend(data.plats) : `<p class="deck">À sortir, peser et couper avant d’allumer le feu.</p>`) +
        data.mise_en_place.map((t, i) => prepRow(t, ` data-set="prep" data-i="${i}"${state.prep.has(i) ? " checked" : ""}`, data.plats)).join("")
      );
    const e = data.etapes[state.idx];
    return `
      <div class="progress-head"><b>Étape ${state.idx + 1} sur ${data.etapes.length}</b><span>${state.awake ? "Écran allumé" : ""}</span></div>
      <div class="bars" aria-hidden="true">${data.etapes.map((_, i) => `<i class="${i <= state.idx ? "on" : ""}"></i>`).join("")}</div>
      ${e.section ? `<h3 class="group"${tint(e)}>${stepHead(e, data.plats, true)}</h3>` : ""}
      <div class="big-num"${tint(e)}>${state.idx + 1}</div>
      <p class="big-text">${esc(e.texte)}</p>
      <div class="big-extras">${stepExtras(e, state.idx, data.titre, data.plats)}</div>`;
  };

  // The dialog is redrawn on every change: put the focus back on the same control
  const focusKey = (node) => node?.dataset && ["tab", "go", "i"].map((k) => (node.dataset[k] != null ? `[data-${k}="${node.dataset[k]}"]` : "")).join("") + (node.dataset.close != null ? "[data-close]" : "");
  const renderCuisine = () => {
    const key = el.contains(document.activeElement) ? focusKey(document.activeElement) : "";
    const tab = (id, label) => `<button type="button" data-tab="${id}" aria-pressed="${state.tab === id}">${label}</button>`;
    const last = state.idx === data.etapes.length - 1;
    el.innerHTML = `
      <div class="cuisine-in">
        <div class="cuisine-top">
          <div class="cuisine-title">
            <div><p class="kicker">Mode cuisine · ${esc(data.menu ? data.cuisine.sous : portionsText(data.portions, n))}</p><h2>${esc(data.menu ? data.cuisine.titre : data.titre)}</h2></div>
            <button type="button" class="close" data-close aria-label="Quitter le mode cuisine"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 2l12 12M14 2L2 14"/></svg></button>
          </div>
          <div class="rule"></div>
          <div class="tabs${hasPrep ? "" : " two"}">${tab("ing", "Ingrédients")}${hasPrep ? tab("prep", "Mise en place") : ""}${tab("steps", "Étapes")}</div>
        </div>
        <div class="pane">${pane()}</div>
        ${
          state.tab === "steps"
            ? `<div class="cuisine-nav"><button type="button" class="btn" data-go="-1"${state.idx === 0 ? " disabled" : ""}>Précédent</button><button type="button" class="btn primary" data-go="1">${last ? "Terminer" : "Suivant"}</button></div>`
            : ""
        }
      </div>`;
    ((key && $(key + ":not([disabled])", el)) || $(`[data-tab="${state.tab}"]`, el)).focus();
    mountTimers(el); // a modal hides the rest of the page: the running timers come along
  };

  // After the last step: the fork and the spoon appear, then the name ("Bon appétit !",
  // from the brand's animation kit). It closes by itself; nothing to wait for.
  const bravo = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return el.close();
    el.innerHTML = `<div class="cuisine-in bravo"><div class="bravo-in" role="status">${reveal}<p class="bravo-text">Bon appétit !</p></div>
      <div class="cuisine-nav one"><button type="button" class="btn" data-close>Fermer</button></div></div>`;
    $("[data-close]", el).focus();
    mountTimers(el);
    const shown = el.firstElementChild;
    setTimeout(() => el.open && el.firstElementChild === shown && el.close(), 3200);
  };

  const go = (delta) => {
    const next = state.idx + delta;
    if (next >= data.etapes.length) {
      state.idx = 0; // done: next time starts at the beginning
      return bravo();
    }
    state.idx = Math.max(0, next);
    save();
    renderCuisine();
    $(".pane", el).scrollTop = 0;
    $(".pane", el).classList.add(delta < 0 ? "step-back" : "step-next");
  };

  // "Avant de commencer" on the page and in the cooking mode are the same checklist
  const syncPage = () => $$("[data-prep]").forEach((box) => (box.checked = state.prep.has(Number(box.dataset.prep))));
  // Ticked boxes, the step and the cooking mode itself survive a reload (the phone wakes up,
  // comes back from another app) and are forgotten when the tab is closed
  const KEY = "coches:" + data.slug;
  const save = () => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ ing: [...state.ing], prep: [...state.prep], idx: state.idx, tab: state.tab, open: el.open }));
    } catch {}
  };
  let resume = false;
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    state.ing = new Set(saved.ing);
    state.prep = new Set(saved.prep);
    if (saved.idx < data.etapes.length) state.idx = saved.idx || 0;
    if (["ing", "prep", "steps"].includes(saved.tab)) state.tab = saved.tab;
    resume = !!saved.open;
    syncPage();
  } catch {}
  for (const box of $$("[data-prep]"))
    box.addEventListener("change", () => {
      box.checked ? state.prep.add(Number(box.dataset.prep)) : state.prep.delete(Number(box.dataset.prep));
      save();
    });

  const openCuisine = () => {
    document.body.style.overflow = "hidden";
    el.showModal();
    renderCuisine();
    keepAwake();
    save();
  };
  $("#cuisine-open").addEventListener("click", () => {
    // Back at step 1 with things still to get out: start with them. Further on: carry on.
    if (state.idx === 0) state.tab = hasPrep && state.prep.size < data.mise_en_place.length ? "prep" : "steps";
    openCuisine();
  });
  el.addEventListener("close", () => {
    document.body.style.overflow = "";
    lock?.release?.().catch(() => {});
    lock = null;
    state.awake = false;
    mountTimers();
    save();
  });
  el.addEventListener("click", (ev) => {
    const t = ev.target.closest("button");
    if (!t) return;
    if (t.dataset.close != null) el.close();
    else if (t.dataset.tab) { state.tab = t.dataset.tab; save(); renderCuisine(); }
    else if (t.dataset.go) go(Number(t.dataset.go));
  });
  el.addEventListener("change", (ev) => {
    const { set, i } = ev.target.dataset;
    if (!set) return;
    ev.target.checked ? state[set].add(Number(i)) : state[set].delete(Number(i));
    if (set === "prep") syncPage();
    save();
  });
  el.addEventListener("keydown", (ev) => {
    if (state.tab !== "steps" || $(".bravo", el)) return;
    if (ev.key === "ArrowRight") go(1);
    else if (ev.key === "ArrowLeft") go(-1);
  });
  // The wake lock is dropped when the tab is hidden: take it again on return
  cooking = () => el.open && keepAwake();
  if (resume && state.tab) openCuisine(); // the page was reloaded in the middle of cooking
}

const fiche = () => initFiche(data);

// The number on "Ma liste", on every page: how many dishes are in my list
let counted = null;
const showCount = () => {
  const n = Object.keys(store.get("courses.plats", {})).length;
  // twice on a page: in the top band (computer) and on the tab bar (phone)
  for (const badge of $$(".menu-count")) {
    badge.textContent = n;
    badge.hidden = !n;
    if (counted != null && n > counted) pop(badge); // a dish has just joined the list
  }
  counted = n;
};

// --- Home -----------------------------------------------------------------------
// The idea of the day, in large: the same recipe all day long, another one tomorrow.
function accueil() {
  const all = data.recettes;
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);
  const r = all[day % all.length];
  $("#idea").innerHTML = `
    <a class="hero-card" href="/${r.slug}" style="--cat:${r.couleur}">
      <span class="hero-pic${r.photo ? "" : ` plain${r.alt ? " alt" : ""}`}">${r.photo ? `<img src="/photos/${esc(r.photo)}" alt="">` : duoSeul}<span class="tag">L’idée du jour</span></span>
      <span class="hero-text">
        <b class="hero-title">${esc(r.titre)}</b>
        ${r.accroche ? `<span class="hero-deck">${esc(r.accroche)}</span>` : ""}
        <span class="hero-foot"><span class="card-meta">${esc(r.meta)}</span><span class="btn primary">Voir la recette</span></span>
      </span>
    </a>`;
  wireAdds();
}

// --- All the recipes --------------------------------------------------------------
function recettes() {
  wireAdds();

  const cards = $$("#grid .card").map((el) => ({ el, cat: el.dataset.cat, search: norm(el.dataset.search), facets: JSON.parse(el.dataset.facets) }));
  const active = {}; // group label -> Set of picked values
  let cat = "";

  const apply = () => {
    const q = norm($("#q").value);
    const groups = Object.entries(active).filter(([, set]) => set.size);
    let shown = 0;
    for (const c of cards) {
      // Inside a group any value fits; across groups all must fit
      const ok = (!cat || c.cat === cat) && (!q || c.search.includes(q)) && groups.every(([g, set]) => c.facets[g].some((v) => set.has(v)));
      c.el.hidden = !ok;
      if (ok) shown++;
    }
    // On "Filtrer": how many filters of the sheet are on, since the sheet is closed most of the time
    const picked = groups.reduce((sum, [, set]) => sum + set.size, 0);
    $("#count").textContent = `${shown} ${shown > 1 ? "recettes" : "recette"}`;
    $("#empty").hidden = shown > 0;
    $("#filtres-n").textContent = picked;
    $("#filtres-n").hidden = picked === 0;
    $("#filtrer").classList.toggle("on", picked > 0);
    $("#clear").hidden = picked === 0;
    $("#voir").textContent = shown ? `Voir ${shown > 1 ? `les ${shown} recettes` : "la recette"}` : "Aucune recette";
  };
  const pickCat = (value) => {
    cat = value;
    for (const x of $$(".chips.line .chip")) x.setAttribute("aria-pressed", String(x.dataset.cat === value));
  };
  const clearSheet = () => {
    for (const set of Object.values(active)) set.clear();
    for (const b of $$("#panel .chip")) b.setAttribute("aria-pressed", "false");
  };

  $("#q").addEventListener("input", apply);
  for (const b of $$(".chips.line .chip"))
    b.addEventListener("click", () => {
      pickCat(b.dataset.cat);
      b.scrollIntoView({ block: "nearest", inline: "center" });
      apply();
    });
  for (const b of $$("#panel .chip"))
    b.addEventListener("click", () => {
      const set = (active[b.dataset.group] ??= new Set());
      const on = !set.has(b.dataset.value);
      on ? set.add(b.dataset.value) : set.delete(b.dataset.value);
      b.setAttribute("aria-pressed", String(on));
      apply();
    });

  // The sheet of filters: a native dialog, so focus and Escape are handled by the browser
  const sheet = $("#filtres");
  $("#filtrer").addEventListener("click", () => sheet.showModal());
  $("#voir").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", (ev) => ev.target === sheet && sheet.close()); // a tap on the veil
  $("#clear").addEventListener("click", () => {
    clearSheet();
    apply();
  });
  $("#reset").addEventListener("click", () => {
    clearSheet();
    pickCat("");
    $("#q").value = "";
    apply();
  });

  // Coming from the home page: /recettes#cat=dessert, /recettes#Étiquettes=Grande%20tablée,
  // /recettes#chercher (the magnifying glass)
  const fromAddress = () => {
    const [key, value] = location.hash.slice(1).split("=").map((s) => decodeURIComponent(s || ""));
    const chip = key === "cat" ? $$(".chips.line .chip").find((b) => b.dataset.cat === value && value) : $$("#panel .chip").find((b) => b.dataset.group === key && b.dataset.value === value);
    if (key === "chercher") $("#q").focus();
    else if (chip) {
      $("#reset").click();
      chip.click();
    } else return;
    history.replaceState(null, "", location.pathname); // a reload or a tap on "Recettes" shows them all again
  };
  addEventListener("hashchange", fromAddress);
  apply();
  fromAddress();
}

// --- My list: the page -----------------------------------------------------------------
const loadDishes = (bySlug) => Object.fromEntries(Object.entries(store.get("courses.plats", {})).filter(([slug]) => bySlug[slug]));
const several = (n, one, many) => (n > 1 ? many : one);

function liste() {
  const bySlug = Object.fromEntries(data.recettes.map((r) => [r.slug, r]));
  const plats = loadDishes(bySlug);

  const render = () => {
    const chosen = data.recettes.filter((r) => plats[r.slug] != null);
    const timed = chosen.filter((r) => r.minutee);
    const waiting = chosen.filter((r) => !r.minutee).map((r) => r.titre);
    $("#summary").textContent = chosen.length ? `${chosen.length} ${several(chosen.length, "plat", "plats")}. Règle les portions, puis fais les courses ou cuisine.` : "";
    $("#dishes").innerHTML = chosen
      .map(
        (r) => `<div class="dish" style="--cat:${r.couleur}">
          <a class="dish-pic${r.photo ? "" : " plain"}" href="/${r.slug}" tabindex="-1" aria-hidden="true"><img src="${r.photo ? "/photos/" + esc(r.photo) : "/assets/branding/symbole-creme.svg"}" alt=""></a>
          <a class="dish-name" href="/${r.slug}">${esc(r.titre)}</a>
          <span class="por"><button type="button" data-por="${r.slug}" data-d="-1" aria-label="Moins de portions pour ${esc(r.titre)}">−</button><span>${esc(portionsText(r.portions, plats[r.slug]))}</span><button type="button" data-por="${r.slug}" data-d="1" aria-label="Plus de portions pour ${esc(r.titre)}">+</button></span>
          <button type="button" class="dish-out" data-out="${r.slug}" aria-label="Retirer ${esc(r.titre)} de ma liste" title="Retirer de ma liste"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l10 10M13 3 3 13"/></svg></button>
        </div>`
      )
      .join("");
    // One dish: its own recipe. Several: one recipe made of them, in the right order.
    $("#cook").textContent = timed.length > 1 ? `Cuisiner les ${timed.length} plats ensemble` : "Cuisiner";
    $("#cook").disabled = !timed.length && chosen.length !== 1;
    $("#later").hidden = !(waiting.length && chosen.length > 1);
    $("#later").textContent = `Pas encore minuté, donc cuisiné à part : ${waiting.join(", ")}.`;
    $("#empty").hidden = chosen.length > 0;
    for (const id of ["#tools", "#clear-line", "#dishes"]) $(id).hidden = !chosen.length;
    showCount();
  };

  $("#dishes").addEventListener("click", (ev) => {
    const t = ev.target.closest("button");
    if (t?.dataset.out) delete plats[t.dataset.out];
    else if (t?.dataset.por) {
      const slug = t.dataset.por;
      const step = stepOf(bySlug[slug].portions.nombre);
      plats[slug] = Math.max(step, plats[slug] + Number(t.dataset.d) * step);
    } else return;
    store.set("courses.plats", plats);
    render();
  });
  $("#clear").addEventListener("click", async () => {
    const n = Object.keys(plats).length;
    if (!(await ask("Vider ma liste ?", `${several(n, "Le plat sera retiré", `Les ${n} plats seront retirés`)} de ta liste.`, "Vider"))) return;
    for (const slug of Object.keys(plats)) delete plats[slug];
    store.set("courses.plats", plats);
    render();
  });
  $("#cook").addEventListener("click", () => {
    const chosen = data.recettes.filter((r) => plats[r.slug] != null);
    const timed = chosen.filter((r) => r.minutee);
    if (timed.length > 1) return mixing(() => (location.href = "/ensemble#" + timed.map((r) => r.slug).join("+")));
    const r = timed[0] || chosen[0];
    location.href = `/${r.slug}` + (plats[r.slug] !== r.portions.nombre ? `#p=${plats[r.slug]}` : "");
  });
  render();
}

// The same ingredient across dishes ([recipe, portions] pairs), added up when the unit is shared
const mergeIngredients = (dishes) => {
  const map = new Map();
  for (const [r, n] of dishes) {
    const factor = n / r.portions.nombre;
    for (const ing of r.ingredients) {
      const key = norm(ing.cle || ing.nom);
      const m = map.get(key) ?? { key, nom: capital(ing.cle || ing.nom), rayon: ing.rayon || "autre", sums: new Map(), texts: new Set(), from: new Set() };
      const b = bounds(ing, factor);
      if (b) {
        const u = ing.u || "";
        const sum = m.sums.get(u) ?? { min: 0, max: 0, environ: false };
        m.sums.set(u, { min: sum.min + b.min, max: sum.max + b.max, environ: sum.environ || !!ing.environ });
      } else if (ing.texte) m.texts.add(ing.texte);
      m.from.add(r.titre);
      map.set(key, m);
    }
  }
  return [...map.values()].map((m) => ({
    ...m,
    qty: [...[...m.sums].map(([u, sum]) => formatBounds(sum, u, sum.environ)), ...m.texts].join(" + "),
  }));
};

// --- Shopping list ----------------------------------------------------------------
function courses() {
  const bySlug = Object.fromEntries(data.recettes.map((r) => [r.slug, r]));
  // plats: slug -> portions ; faits: ingredient key -> true
  const plats = loadDishes(bySlug);
  let faits = store.get("courses.faits", {});
  const save = () => store.set("courses.faits", faits);
  const merged = () => mergeIngredients(Object.entries(plats).map(([slug, n]) => [bySlug[slug], n]));

  const row = (m) => `<label class="item${faits[m.key] ? " done" : ""}"><input type="checkbox" data-key="${esc(m.key)}"${faits[m.key] ? " checked" : ""}>
              <span class="what"><b>${esc(m.nom)}</b><small>${esc([...m.from].join(" · "))}</small></span><span class="qty">${esc(m.qty)}</span></label>`;
  const render = () => {
    const chosen = data.recettes.filter((r) => plats[r.slug] != null);
    const all = merged();
    const todo = all.filter((m) => !faits[m.key]);
    const got = all.filter((m) => faits[m.key]);
    // What is left to take, aisle by aisle; what is in the basket goes to the bottom
    $("#aisles").innerHTML =
      Object.entries(data.rayons)
        .map(([id, label]) => {
          const items = todo.filter((m) => m.rayon === id);
          return items.length ? `<section class="aisle"><div class="aisle-head"><h2>${esc(label)}</h2><span>${items.length}</span></div>${items.map(row).join("")}</section>` : "";
        })
        .join("") +
      (todo.length || !got.length ? "" : `<p class="all-got">Tout est dans le panier.</p>`) +
      (got.length ? `<section class="aisle got"><div class="aisle-head"><h2>Dans le panier</h2><span>${got.length}</span></div>${got.map(row).join("")}</section>` : "");

    $("#summary").textContent = all.length ? `${todo.length} à prendre · ${got.length} dans le panier` : "";
    $("#uncheck").hidden = !got.length;
    $("#for").textContent = chosen.length ? "Pour : " + chosen.map((r) => `${r.titre} (${portionsText(r.portions, plats[r.slug])})`).join(", ") + "." : "";
    $("#empty").hidden = chosen.length > 0;
    $("#tools").hidden = !chosen.length;
  };

  $("#aisles").addEventListener("change", (ev) => {
    const key = ev.target.dataset.key;
    if (!key) return;
    faits = { ...faits, [key]: ev.target.checked };
    save();
    render();
  });
  $("#uncheck").addEventListener("click", async () => {
    const n = Object.values(faits).filter(Boolean).length;
    if (!(await ask("Tout décocher ?", `${several(n, "L’article coché revient", `Les ${n} articles cochés reviennent`)} dans la liste à prendre.`, "Tout décocher"))) return;
    faits = {};
    save();
    render();
  });

  // What is left to take, aisle by aisle: the PDF and the text both say that
  const left = () => {
    const todo = merged().filter((m) => !faits[m.key]);
    return Object.entries(data.rayons)
      .map(([id, titre]) => ({ titre, items: todo.filter((m) => m.rayon === id) }))
      .filter((r) => r.items.length);
  };
  const chosen = () => data.recettes.filter((r) => plats[r.slug] != null);
  // The same PDF as a recipe: sent by the share button, saved by "Télécharger le PDF"
  wirePdf(
    "Liste de courses",
    () => JSON.stringify([plats, faits]),
    (pdf) =>
      pdf.listFile({
        site: data.site,
        titre: "Liste de courses",
        pour: "Pour : " + chosen().map((r) => `${r.titre} (${portionsText(r.portions, plats[r.slug])})`).join(", ") + ".",
        rayons: left().map((r) => ({ titre: r.titre, items: r.items.map((m) => ({ nom: m.nom, qty: m.qty, de: chosen().length > 1 ? [...m.from].join(" · ") : "" })) })),
        panier: merged().filter((m) => faits[m.key]).length,
      })
  );
  // As plain text, one article per line: for a notes app (Google Keep turns the lines into
  // boxes to tick). The share sheet of the phone on a phone, the clipboard on a computer.
  const text = $("#texte");
  text.addEventListener("click", async () => {
    const lines = left().flatMap((r) => r.items.map((m) => (m.qty ? `${m.nom} — ${m.qty}` : m.nom))).join("\n");
    const label = $("span", text);
    const say = (t) => {
      label.textContent = t;
      setTimeout(() => (label.textContent = "Envoyer en texte"), 2500);
    };
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: "Liste de courses", text: lines });
      else {
        await navigator.clipboard.writeText(lines);
        say("Liste copiée");
      }
    } catch (err) {
      if (err?.name !== "AbortError") say("Envoi impossible");
    }
  });
  render();
}

// --- Cooking several dishes at once ---------------------------------------------------
// /ensemble is "my list": the dishes, the portions of each, a button. The button turns
// them into one recipe page (ficheHtml() draws it, initFiche() runs it) at its own
// address, /ensemble#pkaila+salade-de-poivrons, which opens that menu directly.
function ensemble() {
  const root = $("#fiche");
  const bySlug = Object.fromEntries(data.recettes.map((r) => [r.slug, r]));
  const timed = data.recettes.filter((r) => r.minutee);
  let plats = loadDishes(bySlug);
  const asked = () => decodeURIComponent(location.hash.slice(1)).split("+").filter((slug) => bySlug[slug]?.minutee);
  // An address that names dishes sets the list to those dishes
  if (asked().length) {
    plats = Object.fromEntries(asked().map((slug) => [slug, plats[slug] ?? bySlug[slug].portions.nombre]));
    store.set("courses.plats", plats);
  }
  const saved = store.get("ensemble.heure", "");
  let heure = /^\d\d:\d\d$/.test(saved) ? saved : "20:00";

  const singular = (key) => key.replace(/[sx]$/, "");
  const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);
  const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
  const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

  // Minutes before the meal -> "19 h 08", or "la veille, 7 h 10" for a long marinade
  const when = (at, t) => {
    const day = Math.floor((at + t) / 1440);
    return `${day === -1 ? "la veille, " : day < -1 ? `${-day} jours avant, ` : ""}${clock(at + t)}`;
  };

  // The mark of each dish of a menu: a colour (white letters stay readable on all of them) and
  // the first letter of its name, two when two dishes start alike ("Sa", "Se")
  const COLOURS = ["#B73508", "#5B6B1F", "#8E2C5A", "#2F6F7A", "#8A5A00", "#4A4A8A"];
  const marksOf = (dishes) => {
    const words = dishes.map((r) => norm(r.titre).replace(/^(la|le|les|l'|l’|un|une|des|du|de)\s*/, "").replace(/[^a-z0-9]/g, "") || "x");
    return dishes.map((r, i) => {
      const alone = words.filter((w) => w[0] === words[i][0]).length === 1;
      const code = alone ? words[i][0] : words[i].slice(0, 2);
      return { code: code.charAt(0).toUpperCase() + code.slice(1), couleur: COLOURS[i % COLOURS.length], titre: r.titre };
    });
  };

  // "Ail : éplucher 9 gousses" from every dish, sorted by ingredient: what several dishes
  // share comes first, with the total to take out
  const prepLines = (dishes) => {
    const totals = new Map(mergeIngredients(dishes.map((r) => [r, plats[r.slug]])).map((m) => [singular(m.key), m]));
    const groups = new Map();
    for (const r of dishes)
      for (const line of r.mise_en_place) {
        const cut = line.indexOf(" : ");
        const label = cut > 0 ? line.slice(0, cut) : "";
        const key = singular(norm(label)) || "~";
        const g = groups.get(key) ?? { key, label, lines: [], dishes: new Set() };
        g.lines.push({ dish: r, text: cut > 0 ? line.slice(cut + 3) : line, whole: line });
        g.dishes.add(r.slug);
        groups.set(key, g);
      }
    // One line per gesture: the ingredient, what to do, the mark of the dish it is for. An
    // ingredient that several dishes use opens with the total to take out.
    const idx = (r) => dishes.indexOf(r);
    return [...groups.values()]
      .sort((a, b) => b.dishes.size - a.dishes.size)
      .flatMap((g) => {
        const total = totals.get(g.key);
        const all = total && total.from.size > 1 && total.qty ? [{ label: g.label, texte: `${total.qty} en tout`, picto: "sortir", plats: dishes.filter((r) => total.from.has(r.titre)).map(idx) }] : [];
        return [...all, ...g.lines.map((l) => (dishes.length < 2 ? l.whole : { label: g.label, texte: lower(l.text).replace(/\.$/, ""), plats: [idx(l.dish)] }))];
      });
  };

  // The menu as a recipe: same fields as a recipe file, filled from the dishes
  const menu = (dishes) => {
    const at = minutes(heure);
    const p = plan(dishes.map((r) => ({ id: r.slug, steps: r.etapes })));
    const many = dishes.length > 1;
    const first = dishes[0];
    const origines = [...new Set(dishes.map((r) => r.origine))];
    const marks = marksOf(dishes);
    const at_ = (slug) => dishes.findIndex((r) => r.slug === slug);
    // Under a step, a few marks instead of a sentence: how long you are busy, how long it then
    // cooks or rests alone and until when, which dishes are waiting meanwhile
    const etapes = p.tasks.map((t) => {
      const r = bySlug[t.dish];
      const e = r.etapes[t.index];
      const busy = t.end - t.start;
      const wait = t.waitEnd - t.end;
      const about = e.estime ? "≈\u00a0" : "";
      const chips = [];
      if (busy) chips.push({ picto: "toi", texte: about + duration(busy), dit: "À faire :" });
      if (e.attente && wait)
        chips.push({ picto: "attente", texte: `${busy ? "" : about}${duration(wait)}${t.extra >= 5 ? ` (+${t.extra})` : ""} → ${when(at, t.waitEnd)}`, dit: "Puis sans toi :" });
      if (many && t.during.length)
        chips.push({ texte: "pendant", plats: t.during.map(at_), dit: `Pendant que ${t.during.map((slug) => bySlug[slug].titre).join(" et ")} ${several(t.during.length, "cuit ou repose", "cuisent ou reposent")} :` });
      const nom = many ? `${r.titre}${e.section ? " · " + e.section : ""}` : e.section || r.titre;
      const heure = capital(when(at, t.start));
      return { section: `${heure} · ${nom}`, heure, nom, sous: many ? e.section || "" : nom, plat: many ? at_(t.dish) : undefined, texte: e.texte, chips, attente: e.attente, minuteur: e.minuteur || `${r.titre} · étape ${t.index + 1}` };
    });
    etapes.push({ section: clock(at), texte: "À table." });
    const notes = dishes.flatMap((r) => r.notes.map((n) => (many ? `${r.titre} — ${n}` : n)));
    if (dishes.some((r) => r.etapes.some((e) => e.estime))) notes.push("« ≈ » devant une durée : la recette ne donne pas ce temps, c’est une estimation à corriger après avoir cuisiné.");
    if (dishes.some((r) => plats[r.slug] !== r.portions.nombre)) notes.push("Les ingrédients suivent les portions choisies pour chaque plat ; les quantités citées dans les étapes et dans « Avant de commencer » restent celles des fiches de base.");
    if (p.tasks.some((t) => t.extra >= 5)) notes.push("« (+5) » après une attente : deux plats demandaient un geste au même moment, l’attente est allongée d’autant de minutes.");
    return {
      slug: "menu:" + dishes.map((r) => r.slug).join("+"),
      site: data.site,
      menu: true,
      kicker: many ? `Menu · ${dishes.length} plats` : "Déroulé minuté",
      titre: dishes.map((r) => r.titre).join(" + "),
      origine: origines.length === 1 && origines[0] ? origines[0] : "Cuisiner ensemble",
      signature: several(dishes.length, "1 recette du carnet", `${dishes.length} recettes du carnet`),
      portions: { nombre: 1, unite: "menu" }, // not scaled here: each dish is already at its portions
      titres: dishes.map((r) => r.titre),
      page: "liste",
      cuisine: { titre: many ? `Menu de ${dishes.length} plats` : first.titre, sous: `à table à ${clock(at)}` },
      heure,
      meta: [["Je commence", capital(when(at, p.start))], ["Durée", duration(-p.start)]],
      plats: many ? marks : undefined,
      legende: [{ picto: "toi", texte: "à faire" }, { picto: "attente", texte: "ça cuit ou repose tout seul" }],
      tags: dishes.map((r, i) => ({ texte: r.titre, detail: portionsText(r.portions, plats[r.slug]), href: "/" + r.slug, plat: i })),
      avant: `<p class="back no-print"><a href="/liste">${ICON.back}<span>Ma liste</span></a></p>`,
      // every dish keeps its own ingredient list, at the portions chosen for it
      groupes: dishes.flatMap((r) => {
        const f = plats[r.slug] / r.portions.nombre;
        return r.groupes.map((g) => ({
          plat: at_(r.slug),
          titre: !many ? g.titre : g.titre && norm(g.titre) !== norm(r.titre) ? `${r.titre} · ${g.titre}` : r.titre,
          liste: g.liste.map((i) => ({ ...i, q: i.q != null ? i.q * f : i.q, q2: i.q2 != null ? i.q2 * f : i.q2 })),
        }));
      }),
      materiel: [...new Set(dishes.flatMap((r) => r.materiel))],
      mise_en_place: prepLines(dishes),
      etapes,
      notes,
      variantes: dishes.flatMap((r) => r.variantes.map((n) => (many ? `${r.titre} — ${n}` : n))),
      pied: `Menu calculé à partir ${several(dishes.length, "de la fiche", "des fiches")} ${dishes.map((r) => r.titre).join(", ")}. Les textes sont ceux des fiches.`,
      plan: p,
    };
  };

  const menuPage = () => {
    const dishes = timed.filter((r) => plats[r.slug] != null);
    if (!dishes.length) return location.replace("/liste");
    const v = menu(dishes);
    document.body.style.setProperty("--cat", "var(--ink)");
    root.innerHTML = ficheHtml(v);
    document.title = `${v.titre} — ${data.site[0]}`;
    initFiche(v);
    mountTimers();
    showCount();
    scrollTo(0, 0);
    $("#heure").addEventListener("change", (ev) => {
      if (!ev.target.value) return;
      heure = ev.target.value;
      store.set("ensemble.heure", heure);
      menuPage();
    });
    // Serving time = now + the length of the plan, rounded up to five minutes
    $("#now").addEventListener("click", () => {
      const now = new Date();
      heure = hhmm(Math.ceil((now.getHours() * 60 + now.getMinutes() - v.plan.start) / 5) * 5);
      store.set("ensemble.heure", heure);
      menuPage();
    });
  };

  // The address names the dishes of the menu. Without any, this page has nothing to show: my list
  const show = () => {
    const slugs = asked();
    if (!slugs.length) return location.replace("/liste");
    plats = Object.fromEntries(slugs.map((slug) => [slug, plats[slug] ?? bySlug[slug].portions.nombre]));
    store.set("courses.plats", plats);
    menuPage();
  };
  addEventListener("hashchange", show);
  show();
}

// The page stays invisible until it is built (see FIRST_PAINT in the build): show it now,
// even if something above failed
try {
  ({ fiche, accueil, recettes, liste, courses, ensemble })[document.body.dataset.page]?.();
  showCount();
  initTimers();
} finally {
  document.documentElement.classList.add("ready");
}
