// The recipe page as one function. The build calls it for every recipe; the browser calls
// it for a menu made of several recipes. One template, so both look exactly the same.
import { qtyText, nameText, portionsText } from "./quantites.js";
import { duoSeul } from "./animations.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const svg = (paths, extra = "") =>
  `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${extra}>${paths}</svg>`;
export const ICON = {
  basket: svg(`<path d="M2.5 8h15l-1.6 8.5H4.1zM6.5 8l3.5-5 3.5 5"/>`),
  download: svg(`<path d="M10 3v10M6 9.5l4 4 4-4M4 17h12"/>`),
  clock: svg(`<circle cx="10" cy="10" r="7.5"/><path d="M10 5.5V10l3 2"/>`),
  home: svg(`<path d="M3 9.5 10 3.5l7 6V17h-4.5v-5h-5v5H3z"/>`),
  book: svg(`<path d="M10 5.5C8.5 4.2 6.3 3.8 3 4v11c3.3-.2 5.5.2 7 1.5 1.5-1.3 3.7-1.7 7-1.5V4c-3.3-.2-5.5.2-7 1.5zM10 5.5v11"/>`),
  search: svg(`<circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4.5 4.5"/>`),
  again: svg(`<path d="M16.5 10a6.5 6.5 0 0 1-11.6 4M3.5 10a6.5 6.5 0 0 1 11.6-4"/><path d="M15.5 3v3.2h-3.2M4.5 17v-3.2h3.2"/>`),
  filters: svg(`<path d="M3 6h14M3 14h14"/><circle cx="7" cy="6" r="2" fill="#fff"/><circle cx="13" cy="14" r="2" fill="#fff"/>`),
  share: svg(`<path d="M10 12.5V2.8M6.6 6 10 2.6 13.4 6M6 9.5H4.2v8h11.6v-8H14"/>`),
  back: svg(`<path d="M12.5 4 6.5 10l6 6"/>`),
  note: svg(`<path d="M5 2.8h10v14.4H5zM7.8 6.8h4.4M7.8 10h4.4M7.8 13.2h2.6"/>`),
};

// Small pictograms that say what kind of gesture a line is. Each is one outline, as a path only
// (no <circle>): the PDF draws the same ones (site/pdf.js).
export const PICTO = {
  couper: "M7.4 6.8h11.2c-2.4 3.9-6.1 5.9-11.2 5.9zM7.4 8.3H2.9a1.45 1.45 0 0 0 0 2.9h4.5",
  peser: "M3.2 5.5h13.6M10 5.5v2.8M5.2 8.3h9.6l1.4 8.9H3.8zM10 14.6l2-2.7",
  cuire: "M10 2.5c.3 2.8 4.2 4.6 4.2 8.9a4.2 4.2 0 0 1-8.4 0c0-1.7.7-3 1.7-4 .2 1.3.8 2.1 1.6 2.4-.2-2.8-.4-5 .9-7.3z",
  avance: "M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM10 5.5V10l3 2",
  laver: "M10 2.8c2.6 3.3 5 5.7 5 8.8a5 5 0 0 1-10 0c0-3.1 2.4-5.5 5-8.8z",
  sortir: "M2.6 7.6h14.8c0 4.4-3.2 7.6-7.4 7.6s-7.4-3.2-7.4-7.6zM7 17.4h6",
  toi: "M6.2 12.6v4.2h7.6v-4.2M6.2 12.6a3.7 3.7 0 0 1-.4-7.3 4.4 4.4 0 0 1 8.4 0 3.7 3.7 0 0 1-.4 7.3",
  attente: "M5.5 2.8h9M5.5 17.2h9M6.8 2.8c0 3.6 3.2 4.6 3.2 7.2s-3.2 3.6-3.2 7.2M13.2 2.8c0 3.6-3.2 4.6-3.2 7.2s3.2 3.6 3.2 7.2",
};
export const picto = (name) => svg(`<path d="${PICTO[name] || PICTO.sortir}"/>`, ' class="picto"');

// Which gesture a line of "Avant de commencer" is, read in its words. What is started ahead
// comes first ("la veille : lancer le bouillon"), then the fire, the knife, the scale, the tap;
// anything else is something to take out or get ready.
const GESTES = [
  ["avance", /la veille|à l[’']avance|l[’']avant-veille|tremper|mariner|dessaler/i],
  ["cuire", /fondre|tiédir|bouillir|chauff|cuire|griller|torréfier|dorer|blanchir/i],
  ["couper", /coup|éminc|hach|cisel|râp|épluch|peler|équeut|zest|taill|tranch|épépin|concass|dénoyaut|effeuill/i],
  ["peser", /peser|mesurer/i],
  ["laver", /laver|rincer|égoutter|essorer/i],
];
// A line of "Avant de commencer": "Ail : éplucher 9 gousses." as the recipe writes it, or the
// { label, texte, picto, plats } a menu makes of it -> { label, texte, picto, plats }
export function prepItem(t) {
  if (typeof t !== "string") return { plats: [], ...t, picto: t.picto || gesteOf(`${t.label} ${t.texte}`) };
  const cut = t.indexOf(" : ");
  const label = cut > 0 ? t.slice(0, cut) : "";
  return { label, texte: (cut > 0 ? t.slice(cut + 3) : t).replace(/\.$/, ""), picto: gesteOf(t), plats: [] };
}
export const gesteOf = (text) => (GESTES.find(([, re]) => re.test(text)) || ["sortir"])[0];
export const prepText = (t) => {
  const it = prepItem(t);
  return it.label ? `${it.label} : ${it.texte}` : it.texte;
};

// A menu gives each dish a colour and a letter: the mark that says which dish a line belongs to
export const dot = (plat) => (plat ? `<abbr class="dot" style="--d:${esc(plat.couleur)}" title="${esc(plat.titre)}">${esc(plat.code)}</abbr>` : "");
const dots = (list, plats) => (list?.length && plats ? `<span class="dots">${list.map((i) => dot(plats[i])).join("")}</span>` : "");

// One line of "Avant de commencer", on the page and in cooking mode: the box to tick, the
// pictogram of the gesture, the ingredient in bold, what to do, the dishes it is for
export function prepRow(t, attrs, plats) {
  const it = prepItem(t);
  return `<label class="check"><input type="checkbox"${attrs}><span class="prep-line">${picto(it.picto)}<span class="prep-text">${it.label ? `<b>${esc(it.label)}</b> ` : ""}${esc(it.texte)}</span>${dots(it.plats, plats)}</span></label>`;
}

// The Laulau Kikitchen logo of the top band: a link to the home page
export const brand = () =>
  `<a class="brand" href="/" aria-label="Laulau Kikitchen, accueil"><img src="/assets/branding/logo-horizontal.svg?v=2" alt="" width="147" height="54"></a>`;

// The three places of the notebook. `current` is where we are ("accueil", "recettes", "liste" or
// nothing). A recipe counts as "recettes"; the shopping list and a menu belong to "liste":
// one list of dishes, one name for it, one counter.
const PLACES = [
  ["accueil", "/", "home", "Accueil"],
  ["recettes", "/recettes", "book", "Recettes"],
  ["liste", "/liste", "basket", "Ma liste"],
];
const count = `<span class="badge menu-count" hidden></span>`; // dishes in my list, filled by app.js

// On a computer: the band at the top of every page, logo then links. Words sit inside a plain
// <span>: bare text in a flex link loses its spaces.
export const topNav = (current = "", more = "") => `<nav class="top no-print" aria-label="Carnet">
    ${brand()}
    <span class="top-links">
      ${PLACES.map(([key, href, icon, label]) => `<a href="${href}" class="with-icon"${current === key ? ' aria-current="page"' : ""}>${ICON[icon]}<span>${label}</span>${key === "liste" ? count : ""}</a>`).join("\n      ")}
    </span>
    ${more}
  </nav>`;

// On a phone: tabs at the bottom of the screen, like an app. Written once per page by the build.
export const tabBar = (current = "") => `<nav class="tabbar no-print" aria-label="Onglets">
  ${PLACES.map(([key, href, icon, label]) => `<a href="${href}"${current === key ? ' aria-current="page"' : ""}>${ICON[icon]}<span>${label}</span>${key === "liste" ? count : ""}</a>`).join("\n  ")}
</nav>`;

// 90 -> "1 h 30", 45 -> "45 min", 1.5 -> "1 min 30", 1/3 -> "20 s"
export function minutesText(m) {
  if (m >= 60) return `${Math.floor(m / 60)} h${Math.round(m % 60) ? " " + String(Math.round(m % 60)).padStart(2, "0") : ""}`;
  const s = Math.round((m % 1) * 60);
  return m < 1 ? `${s} s` : `${Math.floor(m)} min${s ? " " + s : ""}`;
}

// The timers a step offers, in minutes. A timed step says how long it cooks alone
// (attente); otherwise the durations are read in its text: "10 min", "5 à 10 min",
// "1 h 30", "1 min 30", "20 secondes".
export function timersOf(step) {
  if (step.attente) return [step.attente];
  const found = [];
  let text = step.texte.replace(/(\d+)\s*h(?:\s*(\d{1,2}))?(?![a-zà-ÿ\d])/gi, (_, h, m) => {
    found.push(Number(h) * 60 + Number(m || 0));
    return " ";
  });
  text = text.replace(/(\d+)\s*min\s*(\d{1,2})(?![\d])/gi, (_, m, sec) => {
    found.push(Number(m) + Number(sec) / 60);
    return " ";
  });
  for (const m of text.matchAll(/(\d+)(?:\s*à\s*(\d+))?\s*min/gi)) found.push(Number(m[1]), ...(m[2] ? [Number(m[2])] : []));
  for (const m of text.matchAll(/(\d+)\s*secondes?/gi)) found.push(Number(m[1]) / 60);
  return [...new Set(found)].filter((m) => m > 0 && m <= 24 * 60).slice(0, 3);
}

// Under the text of a step: what the menu says about it, and its timer buttons.
// `n` is the step number on the page, `titre` names the timer when the step has no name.
// A menu says it in a few marks (step.chips): how long you are busy, how long it then cooks or
// rests alone and until when, which dishes are waiting meanwhile.
export function stepExtras(step, n, titre, plats) {
  const name = step.minuteur || `${titre} · étape ${n + 1}`;
  const timers = timersOf(step)
    .map((m) => `<button type="button" class="timer" data-timer="${m}" data-name="${esc(name)}">${ICON.clock}Minuteur ${minutesText(m)}</button>`)
    .join("");
  const chips = (step.chips || [])
    .map((c) => `<span class="mark">${c.picto ? picto(c.picto) : ""}<span class="sr-only">${esc(c.dit)} </span>${c.texte ? `<span>${esc(c.texte)}</span>` : ""}${dots(c.plats, plats)}</span>`)
    .join("");
  return `${chips ? `<span class="marks">${chips}</span>` : ""}${timers ? `<span class="timers no-print">${timers}</span>` : ""}`;
}

// The heading above a step. In a menu: the time and the mark of the dish. Its name is not
// written again at every step (the marks are named at the top of the menu); cooking mode, which shows
// one step alone, has the room to write it (`full`).
export const stepHead = (e, plats, full) => {
  if (!e.heure) return esc(e.section);
  const mark = dot(plats?.[e.plat]);
  const words = full || !mark ? e.nom : e.sous;
  return `<b class="at">${esc(e.heure)}</b>${mark}${words ? `<span>${esc(words)}</span>` : ""}`;
};
// Which mark is which dish
export const dishLegend = (plats) => (plats?.length ? `<p class="legend which">${plats.map((d) => `<span class="mark">${dot(d)}<span>${esc(d.titre)}</span></span>`).join("")}</p>` : "");

// v: { kicker, titre, accroche, origine, signature, photo, portions, meta, heure, tags,
//      menu (a menu: portions are set per dish, on the list page; they show in the tags),
//      titres (the dishes of a menu: one line each), page (current page for the top band),
//      groupes, materiel, mise_en_place, etapes, notes, variantes, pied, avant, site,
//      plats (a menu: [{ code, couleur, titre }], the mark of each dish), legende }
export function ficheHtml(v) {
  const ingredients = v.groupes
    .map(
      (g, gi) => `
        ${g.titre ? `<h3 class="group">${dot(v.plats?.[g.plat])}${esc(g.titre)}</h3>` : ""}
        <ul class="ings">${g.liste
          .map((i, ii) => `<li data-ing="${gi}.${ii}"><span class="q">${esc(qtyText(i) || "—")}</span><span class="n">${esc(nameText(i))}</span></li>`)
          .join("")}</ul>`
    )
    .join("");

  let lastSection = "";
  const steps = v.etapes
    .map((e, n) => {
      const tint = v.plats?.[e.plat] ? ` style="--cat:${esc(v.plats[e.plat].couleur)}"` : "";
      const head = e.section && e.section !== lastSection ? `<li class="section"${tint}><h3 class="group">${stepHead(e, v.plats)}</h3></li>` : "";
      lastSection = e.section;
      return `${head}<li class="step"${tint}><span class="num">${n + 1}</span><div class="step-body"><p>${esc(e.texte)}</p>${stepExtras(e, n, v.titre, v.plats)}</div></li>`;
    })
    .join("");

  const box = (title, items, cls) => (items.length ? `<section class="box ${cls}"><h2>${title}</h2>${items.map((t) => `<p>${esc(t)}</p>`).join("")}</section>` : "");
  const stamp = !v.menu && (v.origine || v.signature) ? `<div class="stamp">${v.origine ? `<b>${esc(v.origine)}</b>` : ""}${v.signature ? `<span>${esc(v.signature)}</span>` : ""}</div>` : "";
  // A menu lists its dishes, one per line, in a smaller size: three long names must not fill the screen
  const title =
    v.titres?.length > 1
      ? `<h1 class="multi${v.titres.length > 2 ? " many" : ""}">${v.titres.map((t, i) => `<span>${i ? "<i>+</i> " : ""}${esc(t)}</span>`).join(" ")}</h1>`
      : `<h1>${esc(v.titre)}</h1>`;
  // The labels of a recipe are for finding it, not for cooking it: they sit at the foot of the
  // page. A menu shows its dishes and their portions at the top.
  const tags = `<div class="tags">${v.tags.map((t) => (t.href ? `<a href="${esc(t.href)}">${dot(v.plats?.[t.plat])}${esc(t.texte)}${t.detail ? ` <small>· ${esc(t.detail)}</small>` : ""}</a>` : `<span>${esc(t.texte)}</span>`)).join("")}</div>`;
  const cell = ([label, value, accent]) => `<div class="cell"><span class="lab">${esc(label)}</span><span class="val${accent ? " accent" : ""}">${esc(value)}</span></div>`;

  return `
<main class="page${v.menu ? " menu" : ""}">
  ${topNav(v.page)}
  <p class="top print-only"><span>${esc(v.site[0])}</span><span>${esc(v.site[1])}</span></p>
  <div class="rule"></div>
  ${v.avant || ""}

  <header class="head">
    <div class="head-text">
      <p class="kicker">${esc(v.kicker)}</p>
      ${title}
      ${v.accroche ? `<p class="deck">${esc(v.accroche)}</p>` : ""}
      ${stamp}
    </div>
    ${v.photo ? `<img class="photo" src="/photos/${esc(v.photo)}" alt="${esc(v.titre)}">` : `<div class="drawing no-print">${duoSeul}</div>`}
  </header>

  <section class="meta">
    ${
      v.menu
        ? ""
        : `<div class="cell portions">
      <span class="lab">Portions</span>
      <div class="stepper">
        <button type="button" id="moins" class="no-print" aria-label="Moins de portions">−</button>
        <output id="portions">${esc(portionsText(v.portions, v.portions.nombre))}</output>
        <button type="button" id="plus" class="no-print" aria-label="Plus de portions">+</button>
      </div>
    </div>`
    }
    ${v.heure ? `<div class="cell"><label class="lab" for="heure">À table à</label><input id="heure" type="time" step="300" value="${esc(v.heure)}"></div>` : ""}
    ${v.meta.map(cell).join("")}
  </section>

  <section class="bar">
    ${v.menu ? tags : ""}
    <div class="actions go no-print">
      <button type="button" id="cuisine-open" class="btn primary">Mode cuisine</button>
      ${
        v.menu
          ? `<button type="button" id="now" class="btn">${ICON.clock}Je commence maintenant</button>`
          : `<button type="button" id="list-add" class="row-add labelled" data-add="${esc(v.slug)}" aria-pressed="false" aria-label="Ajouter ${esc(v.titre)} à ma liste" title="Ajouter à ma liste"><span>Ma liste</span></button>`
      }
      <button type="button" id="share" class="round" aria-label="Envoyer le PDF" title="Envoyer le PDF" hidden>${ICON.share}<span class="share-label"></span></button>
    </div>
  </section>

  <div class="cols">
    <section class="col-ing">
      <h2>Ingrédients</h2>${ingredients}
      ${v.materiel.length ? `<h2 class="small">Matériel</h2><p class="plain">${v.materiel.map(esc).join(" · ")}</p>` : ""}
    </section>
    <section class="col-steps">
      ${
        v.mise_en_place.length
          ? `<div class="prep">
        <h2 class="small">Avant de commencer</h2>
        ${v.menu ? "" : `<p class="hint">À sortir, peser et couper avant d’allumer le feu.</p>`}
        ${v.mise_en_place.map((t, i) => prepRow(t, ` data-prep="${i}"`, v.plats)).join("")}
      </div>`
          : ""
      }
      <h2>Préparation</h2>
      ${v.legende?.length ? `<p class="legend">${v.legende.map((l) => `<span class="mark">${picto(l.picto)}<span>${esc(l.texte)}</span></span>`).join("")}</p>` : ""}
      <p class="scale-note" id="scale-note" hidden>Les quantités citées dans les étapes et entre parenthèses restent celles de la recette de base (${esc(portionsText(v.portions, v.portions.nombre))}).</p>
      <ol class="steps">${steps}</ol>
    </section>
  </div>

  ${v.notes.length || v.variantes.length ? `<div class="boxes">
    ${box("Notes et astuces", v.notes, "tint")}
    ${box("Variantes", v.variantes, "line")}
  </div>` : ""}
  <section class="end no-print">
    ${v.menu ? "" : tags}
    <button type="button" id="pdf" class="btn">${ICON.download}Télécharger le PDF</button>
  </section>
  ${v.pied ? `<p class="source">${esc(v.pied)}</p>` : ""}
</main>
<dialog id="cuisine" class="cuisine" aria-label="Mode cuisine"></dialog>`;
}
