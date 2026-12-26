// Behaviour of the page types: recipe page, home, shopping list, cooking several dishes.
import { qtyText, nameText, portionsText, bounds, formatBounds } from "./quantites.js";
import { plan, clock, duration } from "./planning.js";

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

// --- Recipe page ----------------------------------------------------------------
function fiche() {
  const base = data.portions.nombre;
  const step = stepOf(base);
  let n = base;

  const renderPortions = () => {
    const factor = n / base;
    $("#portions").textContent = portionsText(data.portions, n);
    for (const li of $$("[data-ing]")) {
      const [g, i] = li.dataset.ing.split(".").map(Number);
      const ing = data.groupes[g].liste[i];
      $(".q", li).textContent = qtyText(ing, factor) || "—";
      $(".n", li).textContent = nameText(ing, factor);
    }
    $("#scale-note").hidden = n === base;
  };
  $("#moins").addEventListener("click", () => { n = Math.max(step, n - step); renderPortions(); });
  $("#plus").addEventListener("click", () => { n += step; renderPortions(); });

  // The browser's print dialog saves the page as an A4 PDF
  $("#pdf").addEventListener("click", () => window.print());

  $("#courses-add").addEventListener("click", () => {
    const plats = store.get("courses.plats", {});
    plats[data.slug] = n;
    store.set("courses.plats", plats);
    location.href = "/courses";
  });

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
    if (state.tab === "ing")
      return ings
        .map(
          (ing, i) =>
            `<label class="line"><input type="checkbox" data-set="ing" data-i="${i}"${state.ing.has(i) ? " checked" : ""}><b>${esc(qtyText(ing, factor) || "—")}</b><span>${esc(nameText(ing, factor))}</span></label>`
        )
        .join("");
    if (state.tab === "prep")
      return (
        `<p class="deck">À sortir, peser et couper avant d’allumer le feu.</p>` +
        data.mise_en_place
          .map((t, i) => `<label class="check"><input type="checkbox" data-set="prep" data-i="${i}"${state.prep.has(i) ? " checked" : ""}><span>${esc(t)}</span></label>`)
          .join("")
      );
    const e = data.etapes[state.idx];
    return `
      <div class="progress-head"><b>Étape ${state.idx + 1} sur ${data.etapes.length}</b><span>${state.awake ? "Écran allumé" : ""}</span></div>
      <div class="bars" aria-hidden="true">${data.etapes.map((_, i) => `<i class="${i <= state.idx ? "on" : ""}"></i>`).join("")}</div>
      ${e.section ? `<h3 class="group">${esc(e.section)}</h3>` : ""}
      <div class="big-num">${state.idx + 1}</div>
      <p class="big-text">${esc(e.texte)}</p>`;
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
            <div><p class="kicker">Mode cuisine · ${esc(portionsText(data.portions, n))}</p><h2>${esc(data.titre)}</h2></div>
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
  };

  const go = (delta) => {
    const next = state.idx + delta;
    if (next >= data.etapes.length) return el.close();
    state.idx = Math.max(0, next);
    renderCuisine();
    $(".pane", el).scrollTop = 0;
  };

  // "Avant de commencer" on the page and in the cooking mode are the same checklist
  const syncPage = () => $$("[data-prep]").forEach((box) => (box.checked = state.prep.has(Number(box.dataset.prep))));
  // Ticked boxes survive a reload (phone waking up) and are forgotten when the tab is closed
  const KEY = "coches:" + location.pathname;
  const save = () => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ ing: [...state.ing], prep: [...state.prep] }));
    } catch {}
  };
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    state.ing = new Set(saved.ing);
    state.prep = new Set(saved.prep);
    syncPage();
  } catch {}
  for (const box of $$("[data-prep]"))
    box.addEventListener("change", () => {
      box.checked ? state.prep.add(Number(box.dataset.prep)) : state.prep.delete(Number(box.dataset.prep));
      save();
    });

  $("#cuisine-open").addEventListener("click", () => {
    state.tab = hasPrep && state.prep.size < data.mise_en_place.length ? "prep" : "steps";
    document.body.style.overflow = "hidden";
    el.showModal();
    renderCuisine();
    keepAwake();
  });
  el.addEventListener("close", () => {
    document.body.style.overflow = "";
    lock?.release?.().catch(() => {});
    lock = null;
    state.awake = false;
  });
  el.addEventListener("click", (ev) => {
    const t = ev.target.closest("button");
    if (!t) return;
    if (t.dataset.close != null) el.close();
    else if (t.dataset.tab) { state.tab = t.dataset.tab; renderCuisine(); }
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
    if (state.tab !== "steps") return;
    if (ev.key === "ArrowRight") go(1);
    else if (ev.key === "ArrowLeft") go(-1);
  });
  // The wake lock is dropped when the tab is hidden: take it again on return
  document.addEventListener("visibilitychange", () => {
    if (el.open && document.visibilityState === "visible") keepAwake();
  });
}

// --- Home -----------------------------------------------------------------------
function accueil() {
  const rows = $$(".row").map((el) => ({ el, cat: el.dataset.cat, search: norm(el.dataset.search), facets: JSON.parse(el.dataset.facets) }));
  const active = {}; // group label -> Set of picked values
  let cat = "";

  const apply = () => {
    const q = norm($("#q").value);
    const groups = Object.entries(active).filter(([, set]) => set.size);
    let shown = 0;
    for (const r of rows) {
      // Inside a group any value fits; across groups all must fit
      const ok = (!cat || r.cat === cat) && (!q || r.search.includes(q)) && groups.every(([g, set]) => r.facets[g].some((v) => set.has(v)));
      r.el.hidden = !ok;
      if (ok) shown++;
    }
    for (const s of $$("section[data-section]")) {
      const n = $$(".row:not([hidden])", s).length;
      s.hidden = n === 0;
      $("[data-count]", s).textContent = `${n} ${n > 1 ? "recettes" : "recette"}`;
    }
    const picked = groups.reduce((sum, [, set]) => sum + set.size, 0);
    $("#count").textContent = `${shown} ${shown > 1 ? "recettes" : "recette"}`;
    $("#empty").hidden = shown > 0;
    $("#more-label").textContent = picked ? `Plus de filtres (${picked})` : "Plus de filtres";
    $("#clear").hidden = picked === 0;
  };

  $("#q").addEventListener("input", apply);
  for (const b of $$(".chips .chip"))
    b.addEventListener("click", () => {
      cat = b.dataset.cat;
      for (const x of $$(".chips .chip")) x.setAttribute("aria-pressed", String(x === b));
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
  $("#more").addEventListener("click", () => {
    const panel = $("#panel");
    panel.hidden = !panel.hidden;
    $("#more").setAttribute("aria-expanded", String(!panel.hidden));
  });
  $("#clear").addEventListener("click", () => {
    for (const set of Object.values(active)) set.clear();
    for (const b of $$("#panel .chip")) b.setAttribute("aria-pressed", "false");
    apply();
  });
}

// --- Shared by the shopping list and the "cook together" page ---------------------
// Both use the same selection of dishes (slug -> portions), kept on the device.
const loadDishes = (bySlug) => Object.fromEntries(Object.entries(store.get("courses.plats", {})).filter(([slug]) => bySlug[slug]));

const dishesHtml = (recettes, plats) =>
  recettes
    .map((r) => {
      const on = plats[r.slug] != null;
      const label = portionsText(r.portions, on ? plats[r.slug] : r.portions.nombre);
      return on
        ? `<div class="dish on"><button type="button" class="pick" data-pick="${r.slug}" aria-pressed="true"><span>${esc(r.titre)}</span><small>Retirer</small></button>
             <span class="por"><button type="button" data-por="${r.slug}" data-d="-1" aria-label="Moins de portions">−</button>${esc(label)}<button type="button" data-por="${r.slug}" data-d="1" aria-label="Plus de portions">+</button></span></div>`
        : `<div class="dish"><button type="button" class="pick" data-pick="${r.slug}" aria-pressed="false"><span>${esc(r.titre)} <small>· ${esc(label)}</small></span><small>+ Ajouter</small></button></div>`;
    })
    .join("");

// A click in the picker: add, remove, or change the portions. True when something changed.
const pickDish = (ev, plats, bySlug) => {
  const t = ev.target.closest("button");
  if (t?.dataset.pick) {
    const slug = t.dataset.pick;
    if (plats[slug] != null) delete plats[slug];
    else plats[slug] = bySlug[slug].portions.nombre;
  } else if (t?.dataset.por) {
    const slug = t.dataset.por;
    const step = stepOf(bySlug[slug].portions.nombre);
    plats[slug] = Math.max(step, plats[slug] + Number(t.dataset.d) * step);
  } else return false;
  store.set("courses.plats", plats);
  return true;
};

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

  const render = () => {
    $("#dishes").innerHTML = dishesHtml(data.recettes, plats);

    const all = merged();
    $("#aisles").innerHTML = Object.entries(data.rayons)
      .map(([id, label]) => {
        const items = all.filter((m) => m.rayon === id);
        if (!items.length) return "";
        return `<section class="aisle"><div class="aisle-head"><h2>${esc(label)}</h2><span>${items.length}</span></div>${items
          .map(
            (m) => `<label class="item${faits[m.key] ? " done" : ""}"><input type="checkbox" data-key="${esc(m.key)}"${faits[m.key] ? " checked" : ""}>
              <span class="what"><b>${esc(m.nom)}</b><small>${esc([...m.from].join(" · "))}</small></span><span class="qty">${esc(m.qty)}</span></label>`
          )
          .join("")}</section>`;
      })
      .join("");

    const inBasket = all.filter((m) => faits[m.key]).length;
    $("#summary").textContent = all.length ? `${all.length - inBasket} à prendre · ${inBasket} dans le panier` : "";
    $("#empty").hidden = all.length > 0;
    $("#for").textContent = "Pour : " + Object.entries(plats).map(([slug, n]) => `${bySlug[slug].titre} (${portionsText(bySlug[slug].portions, n)})`).join(", ");
  };

  $("#dishes").addEventListener("click", (ev) => pickDish(ev, plats, bySlug) && render());
  $("#aisles").addEventListener("change", (ev) => {
    const key = ev.target.dataset.key;
    if (!key) return;
    faits = { ...faits, [key]: ev.target.checked };
    save();
    render();
  });
  $("#uncheck").addEventListener("click", () => { faits = {}; save(); render(); });
  $("#pdf").addEventListener("click", () => window.print());
  render();
}

// --- Cooking several dishes at once ---------------------------------------------------
function ensemble() {
  const bySlug = Object.fromEntries(data.recettes.map((r) => [r.slug, r]));
  const plats = loadDishes(bySlug);
  const singular = (key) => key.replace(/[sx]$/, "");
  // Ticked lines survive a reload and are forgotten when the tab is closed
  let faits = new Set();
  try {
    faits = new Set(JSON.parse(sessionStorage.getItem("ensemble.faits")) || []);
  } catch {}
  const saveFaits = () => {
    try {
      sessionStorage.setItem("ensemble.faits", JSON.stringify([...faits]));
    } catch {}
  };
  const tick = (id, label, cls = "check") =>
    `<label class="${cls}${faits.has(id) ? " done" : ""}"><input type="checkbox" data-id="${esc(id)}"${faits.has(id) ? " checked" : ""}>${label}</label>`;

  // "Ail : éplucher 9 gousses" from every dish, grouped under "Ail" with the total to take out
  const prepHtml = (dishes) => {
    const totals = new Map(mergeIngredients(dishes.map((r) => [r, plats[r.slug]])).map((m) => [singular(m.key), m]));
    const groups = new Map();
    for (const r of dishes)
      r.mise_en_place.forEach((line, i) => {
        const cut = line.indexOf(" : ");
        const label = cut > 0 ? line.slice(0, cut) : "Autres";
        const key = singular(norm(label));
        const g = groups.get(key) ?? { key, label, lines: [], dishes: new Set() };
        g.lines.push({ id: `prep.${r.slug}.${i}`, dish: r, text: cut > 0 ? capital(line.slice(cut + 3)) : line });
        g.dishes.add(r.slug);
        groups.set(key, g);
      });
    if (!groups.size) return "";
    // What several dishes share comes first: that is where doing it all at once saves time
    const sorted = [...groups.values()].sort((a, b) => b.dishes.size - a.dishes.size);
    const scaled = dishes.some((r) => plats[r.slug] !== r.portions.nombre);
    return `<h2 class="small">Avant de commencer</h2>
      <p class="hint">À sortir, peser et couper avant d’allumer le feu, ingrédient par ingrédient.</p>
      ${sorted
        .map((g) => {
          const total = totals.get(g.key);
          const all = total && total.from.size > 1 && total.qty ? `<span class="all">${esc(total.qty)} en tout</span>` : "";
          return `<div class="prep-group"><h3 class="group">${esc(g.label)}${all}</h3>${g.lines
            .map((l) => tick(l.id, `<span>${dishes.length > 1 ? `<b style="color:${l.dish.couleur}">${esc(l.dish.titre)}</b> — ` : ""}${esc(l.text)}</span>`))
            .join("")}</div>`;
        })
        .join("")}
      ${scaled ? `<p class="scale-note">Les quantités écrites dans ces lignes et dans les étapes restent celles des fiches de base.</p>` : ""}`;
  };

  const timelineHtml = (dishes, p, at) => {
    const rows = p.tasks.map((t) => {
      const r = bySlug[t.dish];
      const e = r.etapes[t.index];
      const busy = t.end - t.start;
      const wait = t.waitEnd - t.end;
      const meta = [];
      if (busy) meta.push(duration(busy));
      if (e.attente && wait) meta.push(`puis ${duration(wait)} sans toi, jusqu’à ${clock(at + t.waitEnd)}${t.extra >= 5 ? ` (${duration(e.attente)} dans la fiche)` : ""}`);
      else if (wait && !e.pendant) meta.push(`la suite à ${clock(at + t.waitEnd)}`);
      if (e.estime) meta.push("durée estimée");
      const during = t.during.map((slug) => `« ${bySlug[slug].titre} »`).join(" et ");
      return tick(
        `step.${t.dish}.${t.index}`,
        `<span class="tl-time">${clock(at + t.start)}</span>
         <span class="tl-body" style="--cat:${r.couleur}">
           <span class="tl-dish">${esc(r.titre)} · étape ${t.index + 1}</span>
           <span class="tl-text">${esc(e.texte)}</span>
           <small>${esc(meta.join(" · "))}</small>
           ${during ? `<small class="tl-during">Pendant que ${esc(during)} ${t.during.length > 1 ? "cuisent ou reposent" : "cuit ou repose"}</small>` : ""}
         </span>`,
        "tl-row"
      );
    });
    return `<h2>Déroulé</h2>
      <p class="hint">Tout ce qui est dans « Avant de commencer » est prêt à ${clock(at + p.start)}.</p>
      <div class="tl">${rows.join("")}
        <div class="tl-row end"><span></span><span class="tl-time">${clock(at)}</span><span class="tl-body"><span class="tl-text">À table.</span></span></div>
      </div>
      ${dishes.some((r) => r.etapes.some((e) => e.estime)) ? `<p class="scale-note">« Durée estimée » : la recette ne donne pas ce temps, c’est une estimation à corriger après avoir cuisiné.</p>` : ""}`;
  };

  const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
  const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const heure = $("#heure");
  heure.value = /^\d\d:\d\d$/.test(store.get("ensemble.heure", "")) ? store.get("ensemble.heure") : "20:00";
  let current = { start: 0 };

  const render = () => {
    const later = data.recettes.filter((r) => !r.minutee).map((r) => r.titre);
    $("#dishes").innerHTML = dishesHtml(data.recettes.filter((r) => r.minutee), plats) + (later.length ? `<p class="later">Pas encore minutées : ${esc(later.join(", "))}.</p>` : "");
    const dishes = data.recettes.filter((r) => r.minutee && plats[r.slug] != null);
    const at = minutes(heure.value || "20:00");
    current = plan(dishes.map((r) => ({ id: r.slug, steps: r.etapes })));
    const any = dishes.length > 0;
    $("#summary").textContent = any ? `Début à ${clock(at + current.start)}, à table à ${clock(at)} : ${duration(-current.start)} du premier geste au service.` : "";
    $("#prep").innerHTML = any ? prepHtml(dishes) : "";
    $("#timeline").innerHTML = any ? timelineHtml(dishes, current, at) : "";
    $("#prep").hidden = !$("#prep").innerHTML;
    for (const id of ["serve", "timeline", "tools"]) $("#" + id).hidden = !any;
    $("#empty").hidden = any;
  };

  $("#dishes").addEventListener("click", (ev) => pickDish(ev, plats, bySlug) && render());
  heure.addEventListener("change", () => {
    if (heure.value) store.set("ensemble.heure", heure.value);
    render();
  });
  // Serving time = now + the length of the plan, rounded up to five minutes
  $("#now").addEventListener("click", () => {
    const now = new Date();
    heure.value = hhmm(Math.ceil((now.getHours() * 60 + now.getMinutes() - current.start) / 5) * 5);
    heure.dispatchEvent(new Event("change"));
  });
  document.addEventListener("change", (ev) => {
    const id = ev.target.dataset?.id;
    if (!id) return;
    ev.target.checked ? faits.add(id) : faits.delete(id);
    ev.target.closest("label").classList.toggle("done", ev.target.checked);
    saveFaits();
  });
  $("#uncheck").addEventListener("click", () => { faits = new Set(); saveFaits(); render(); });
  $("#pdf").addEventListener("click", () => window.print());
  render();
}

({ fiche, accueil, courses, ensemble })[document.body.dataset.page]?.();
