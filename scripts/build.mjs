// Build of recettes.franckassuid.fr
// 1. reads recettes/*.yaml (one file per recipe)
// 2. renders every page from one template: home, recipe pages, shopping list
// 3. encrypts all HTML into dist/ with StatiCrypt (password: STATICRYPT_PASSWORD)
// Flags: --clair writes an unencrypted preview to apercu/ (local only, never deployed)
//        --drive writes plain copies to .drive/ (source of the Google Drive copies)

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { qtyText, nameText, portionsText } from "../site/quantites.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLEAR = process.argv.includes("--clair");
const DRIVE = process.argv.includes("--drive");
const DIST = path.join(ROOT, "dist");
const STAGE = path.join(ROOT, CLEAR ? "apercu" : ".stage");
const SITE = "Carnet de recettes";
const SUBTITLE = "La table familiale";
const URL_SITE = "https://recettes.franckassuid.fr";
const REPO = "franckassuid/recettes"; // where the admin page commits

// Category: label, colour and default drawing (used when a recipe has no photo)
const CATS = {
  entree: { label: "Entrée", plural: "Entrées", color: "#5B6B1F", icon: "M7 25h34a17 14 0 0 1-34 0zM17 25c-2-6 0-11 5-13c1 5 0 9-2 13M31 25c2-6 0-11-5-13c-1 5 0 9 2 13" },
  plat: { label: "Plat principal", plural: "Plats", color: "#A63A1E", icon: "M9 22h30v9a7 7 0 0 1-7 7H16a7 7 0 0 1-7-7zM5 25h4M39 25h4M13 22c0-6 5-9 11-9s11 3 11 9M24 13v-3" },
  accompagnement: { label: "Accompagnement", plural: "Accompagnements", color: "#8A5A00", icon: "M7 27h34a17 13 0 0 1-34 0zM18 21c-2-3 2-5 0-8M24 21c-2-3 2-5 0-8M30 21c-2-3 2-5 0-8" },
  dessert: { label: "Dessert", plural: "Desserts", color: "#8E2C5A", icon: "M13 26h22l-3 13H16zM11 26c0-8 6-13 13-13s13 5 13 13zM24 13V9" },
  boisson: { label: "Boisson", plural: "Boissons", color: "#1F5E7A", icon: "M15 10h18l-2 28H17zM16 20h16" },
  base: { label: "Base", plural: "Bases", color: "#4A4F57", icon: "M15 16h18v20a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3zM17 10h14v6H17z" },
};

// Shop aisles, in the order of the shopping list
const RAYONS = {
  "fruits-legumes": "Fruits et légumes",
  boucherie: "Boucherie",
  poissonnerie: "Poissonnerie",
  cremerie: "Crèmerie",
  boulangerie: "Boulangerie",
  epicerie: "Épicerie",
  epices: "Épices et condiments",
  surgeles: "Surgelés",
  boissons: "Boissons",
  autre: "Autre",
};
const REGIMES = { vegan: ["Végétarien", "Vegan"], vegetarien: ["Végétarien"] };

const ICON = {
  basket: `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 8h15l-1.6 8.5H4.1zM6.5 8l3.5-5 3.5 5"/></svg>`,
  download: `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3v10M6 9.5l4 4 4-4M4 17h12"/></svg>`,
  clock: `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="7.5"/><path d="M10 5.5V10l3 2"/></svg>`,
  filters: `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 6h14M3 14h14"/><circle cx="7" cy="6" r="2" fill="#fff"/><circle cx="13" cy="14" r="2" fill="#fff"/></svg>`,
};

const esc = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");
const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const plural = (n, s, p) => `${n} ${n > 1 ? p : s}`;
const drawing = (cat, size) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${cat.icon}"/></svg>`;

// --- Recipes ------------------------------------------------------------------
// Every key a recipe file may use. Anything else stops the build with a clear message.
const KEYS = {
  recette: ["titre", "categorie", "accroche", "origine", "signature", "de_qui", "source", "portions", "temps", "difficulte", "testee", "regime", "etiquettes", "materiel", "photo", "ingredients", "mise_en_place", "etapes", "notes", "variantes"],
  portions: ["nombre", "unite", "environ", "singulier", "pluriel"],
  temps: ["preparation", "cuisson", "repos", "total"],
  ingredient: ["q", "q2", "u", "nom", "sing", "note", "texte", "environ", "rayon", "cle", "courses"],
  groupe: ["groupe", "liste"],
  etape: ["texte", "actif", "attente", "estime", "pendant"],
};
const DIFFICULTES = ["Facile", "Moyenne", "Technique"];

function loadRecipe(file) {
  const slug = path.basename(file, ".yaml");
  const d = yaml.load(fs.readFileSync(file, "utf8")) || {};
  const fail = (msg) => {
    throw new Error(`recettes/${slug}.yaml : ${msg}`);
  };
  const checkKeys = (obj, kind, where) => {
    if (obj == null || typeof obj !== "object" || Array.isArray(obj)) fail(`${where} : une liste de champs est attendue`);
    for (const k of Object.keys(obj)) if (!KEYS[kind].includes(k)) fail(`${where} : champ inconnu « ${k} » (champs possibles : ${KEYS[kind].join(", ")})`);
  };
  checkKeys(d, "recette", "recette");
  if (d.portions) checkKeys(d.portions, "portions", "portions");
  if (d.temps) checkKeys(d.temps, "temps", "temps");
  if (d.difficulte && !DIFFICULTES.includes(d.difficulte)) fail(`difficulte inconnue « ${d.difficulte} » (${DIFFICULTES.join(", ")})`);
  if (d.testee != null && typeof d.testee !== "boolean") fail("testee doit valoir true ou false");
  if (!d.titre) fail("titre manquant");
  if (!CATS[d.categorie]) fail(`categorie inconnue « ${d.categorie} » (${Object.keys(CATS).join(", ")})`);
  if (typeof d.portions?.nombre !== "number" || d.portions.nombre <= 0 || !d.portions?.unite) fail("portions.nombre (un nombre) et portions.unite sont obligatoires");

  // Ingredients: a flat list, or groups { groupe, liste }
  const raw = list(d.ingredients);
  if (!raw.length) fail("ingredients manquants");
  const groupes = raw[0]?.liste ? raw.map((g) => ({ titre: g.groupe || "", liste: list(g.liste) })) : [{ titre: "", liste: raw }];
  if (raw[0]?.liste) raw.forEach((g) => checkKeys(g, "groupe", "groupe d'ingrédients"));
  for (const g of groupes)
    for (const i of g.liste) {
      checkKeys(i, "ingredient", `ingrédient « ${i?.nom ?? "?"} »`);
      if (!i.nom) fail("un ingrédient n'a pas de nom");
      if (i.rayon && !RAYONS[i.rayon]) fail(`rayon inconnu « ${i.rayon} » pour ${i.nom} (${Object.keys(RAYONS).join(", ")})`);
      for (const k of ["q", "q2"]) if (i[k] != null && typeof i[k] !== "number") fail(`${k} doit être un nombre pour ${i.nom} (une quantité floue va dans texte)`);
      if (i.q2 != null && i.q == null) fail(`q2 sans q pour ${i.nom}`);
    }

  // Steps: a text, or { texte, actif, attente, estime, pendant } when the step is timed
  // (minutes: busy, then cooking alone), with optional { section: "…" } headings in between
  let section = "";
  const etapes = [];
  for (const e of list(d.etapes)) {
    if (e && typeof e === "object") {
      if ("section" in e) {
        if (Object.keys(e).length > 1) fail("un intertitre s'écrit seul : { section: Titre }");
        section = e.section || "";
        continue;
      }
      checkKeys(e, "etape", "étape");
      if (!e.texte) fail("une étape minutée a besoin de son texte (texte avec « : » ? mets-le entre guillemets)");
      for (const k of ["actif", "attente"]) if (e[k] != null && (!Number.isInteger(e[k]) || e[k] < 0)) fail(`${k} se compte en minutes entières (étape « ${String(e.texte).slice(0, 30)}… »)`);
      if (e.pendant && (!etapes.length || e.attente)) fail("pendant: true se met sur une étape faite pendant l'attente de la précédente, sans attente à elle");
      etapes.push({ section, texte: String(e.texte), actif: e.actif, attente: e.attente || 0, estime: !!e.estime, pendant: !!e.pendant });
    } else if (e != null && String(e).trim()) etapes.push({ section, texte: String(e) });
  }
  // All the steps are timed, or none: half a timeline would be a wrong one
  const minutee = etapes.every((e) => e.actif != null);
  if (!minutee && etapes.some((e) => e.actif != null)) fail("minutage incomplet : chaque étape doit avoir sa durée « actif », ou aucune");
  if (!etapes.length) fail("etapes manquantes");
  const photo = d.photo ? path.basename(String(d.photo)) : ""; // "/photos/x.webp" (admin) or "x.jpg" (by hand)
  if (photo && !fs.existsSync(path.join(ROOT, "photos", photo))) fail(`photo introuvable : photos/${photo}`);

  const regime = list(d.regime).flatMap((r) => REGIMES[r] || fail(`regime inconnu « ${r} » (vegan, vegetarien)`));
  return {
    slug,
    titre: d.titre,
    cat: d.categorie,
    accroche: d.accroche || "",
    origine: d.origine || "",
    de_qui: d.de_qui || "",
    signature: d.signature || "",
    source: d.source || "",
    portions: { nombre: d.portions.nombre, unite: d.portions.unite, environ: !!d.portions.environ, singulier: d.portions.singulier, pluriel: d.portions.pluriel },
    temps: d.temps || {},
    difficulte: d.difficulte || "",
    testee: d.testee,
    regime: [...new Set(regime)],
    etiquettes: list(d.etiquettes),
    materiel: list(d.materiel),
    groupes,
    mise_en_place: list(d.mise_en_place),
    etapes,
    minutee,
    notes: list(d.notes),
    variantes: list(d.variantes),
    photo,
  };
}

const dir = path.join(ROOT, "recettes");
let recipes;
try {
  recipes = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".yaml"))
    .map((f) => loadRecipe(path.join(dir, f)))
    .sort((a, b) => a.titre.localeCompare(b.titre, "fr"));
} catch (e) {
  // A recipe file is wrong: say which one and why, and publish nothing
  console.error(`✖ ${e.message}`);
  process.exit(1);
}

const statut = (r) => (r.testee === true ? "Testée" : r.testee === false ? "À essayer" : "");
const mainTime = (r) => r.temps.total || r.temps.cuisson || "";

// --- Shared layout --------------------------------------------------------------
const FAVICON = `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' fill='%231B1A17'/><text x='32' y='46' font-family='Georgia,serif' font-size='40' text-anchor='middle' fill='%23ffffff'>R</text></svg>`;

const page = ({ title, name, style = "", body, data }) => `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#ffffff">
<title>${esc(title)}</title>
<link rel="icon" href="${FAVICON}">
<link rel="apple-touch-icon" href="/assets/icons/icon-180.png">
<link rel="manifest" href="/assets/manifest.webmanifest">
<link rel="stylesheet" href="/assets/fonts.css">
<link rel="stylesheet" href="/assets/style.css">
</head>
<body data-page="${name}"${style ? ` style="${style}"` : ""}>
${body}
${data ? `<script type="application/json" id="data">${json(data)}</script>
<script type="module" src="/assets/app.js"></script>` : ""}
</body>
</html>
`;

const stamp = (r) =>
  r.origine || r.signature
    ? `<div class="stamp">${r.origine ? `<b>${esc(r.origine)}</b>` : ""}${r.signature ? `<span>${esc(r.signature)}</span>` : ""}</div>`
    : "";

// --- Recipe page ----------------------------------------------------------------
function recipePage(r) {
  const cat = CATS[r.cat];
  const meta = [
    ["Préparation", r.temps.preparation],
    ["Cuisson", r.temps.cuisson],
    ["Repos", r.temps.repos],
    ["Temps total", r.temps.total],
    ["Difficulté", r.difficulte],
    ["Statut", statut(r)],
  ].filter(([, v]) => v);

  const ingredients = r.groupes
    .map(
      (g, gi) => `
        ${g.titre ? `<h3 class="group">${esc(g.titre)}</h3>` : ""}
        <ul class="ings">${g.liste
          .map(
            (i, ii) =>
              `<li data-ing="${gi}.${ii}"><span class="q">${esc(qtyText(i) || "—")}</span><span class="n">${esc(nameText(i))}</span></li>`
          )
          .join("")}</ul>`
    )
    .join("");

  let lastSection = "";
  const steps = r.etapes
    .map((e, n) => {
      const head = e.section && e.section !== lastSection ? `<li class="section"><h3 class="group">${esc(e.section)}</h3></li>` : "";
      lastSection = e.section;
      return `${head}<li class="step"><span class="num">${n + 1}</span><p>${esc(e.texte)}</p></li>`;
    })
    .join("");

  const box = (title, items, cls) =>
    items.length ? `<section class="box ${cls}"><h2>${title}</h2>${items.map((t) => `<p>${esc(t)}</p>`).join("")}</section>` : "";
  const tags = [...r.etiquettes, ...r.regime.slice(-1)];

  const body = `
<main class="page">
  <nav class="top no-print">
    <a href="/">← Toutes les recettes</a>
    <a href="/courses" class="with-icon">${ICON.basket}<span><span class="long">Liste de </span>courses</span></a>
  </nav>
  <p class="top print-only"><span>${SITE}</span><span>${SUBTITLE}</span></p>
  <div class="rule"></div>

  <header class="head">
    <div class="head-text">
      <p class="kicker">${esc(cat.label)}</p>
      <h1>${esc(r.titre)}</h1>
      ${r.accroche ? `<p class="deck">${esc(r.accroche)}</p>` : ""}
      ${stamp(r)}
    </div>
    ${
      r.photo
        ? `<img class="photo" src="/photos/${esc(r.photo)}" alt="${esc(r.titre)}">`
        : `<div class="drawing no-print">${drawing(cat, 96)}</div>`
    }
  </header>

  <section class="meta">
    <div class="cell portions">
      <span class="lab">Portions</span>
      <div class="stepper">
        <button type="button" id="moins" class="no-print" aria-label="Moins de portions">−</button>
        <output id="portions">${esc(portionsText(r.portions, r.portions.nombre))}</output>
        <button type="button" id="plus" class="no-print" aria-label="Plus de portions">+</button>
      </div>
    </div>
    ${meta.map(([k, v]) => `<div class="cell"><span class="lab">${k}</span><span class="val${k === "Statut" ? " accent" : ""}">${esc(v)}</span></div>`).join("")}
  </section>

  <section class="bar">
    <div class="tags">${tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
    <div class="actions no-print">
      <button type="button" id="cuisine-open" class="btn primary">Mode cuisine</button>
      <button type="button" id="courses-add" class="btn">${ICON.basket}Ajouter aux courses</button>
      <button type="button" id="pdf" class="btn">${ICON.download}Exporter en PDF</button>
    </div>
  </section>

  <div class="cols">
    <section class="col-ing">
      <h2>Ingrédients</h2>${ingredients}
      ${r.materiel.length ? `<h2 class="small">Matériel</h2><p class="plain">${r.materiel.map(esc).join(" · ")}</p>` : ""}
    </section>
    <section class="col-steps">
      ${
        r.mise_en_place.length
          ? `<div class="prep">
        <h2 class="small">Avant de commencer</h2>
        <p class="hint">À sortir, peser et couper avant d’allumer le feu.</p>
        ${r.mise_en_place.map((t, i) => `<label class="check"><input type="checkbox" data-prep="${i}"><span>${esc(t)}</span></label>`).join("")}
      </div>`
          : ""
      }
      <h2>Préparation</h2>
      <p class="scale-note" id="scale-note" hidden>Les quantités citées dans les étapes et entre parenthèses restent celles de la recette de base (${esc(portionsText(r.portions, r.portions.nombre))}).</p>
      <ol class="steps">${steps}</ol>
    </section>
  </div>

  ${r.notes.length || r.variantes.length ? `<div class="boxes">
    ${box("Notes et astuces", r.notes, "tint")}
    ${box("Variantes", r.variantes, "line")}
  </div>` : ""}
  ${r.de_qui || r.source ? `<p class="source">${[r.de_qui && `De : ${esc(r.de_qui)}`, r.source && `Source : ${esc(r.source)}`].filter(Boolean).join(" · ")}</p>` : ""}
</main>
<dialog id="cuisine" class="cuisine" aria-label="Mode cuisine"></dialog>`;

  return page({
    title: `${r.titre} — ${SITE}`,
    name: "fiche",
    style: `--cat:${cat.color}`,
    body,
    data: { slug: r.slug, titre: r.titre, portions: r.portions, groupes: r.groupes, mise_en_place: r.mise_en_place, etapes: r.etapes },
  });
}

// --- Home -----------------------------------------------------------------------
// Filter groups are built from whatever values exist in the recipes
const FACETS = [
  ["Origine", (r) => list(r.origine || null)],
  ["De qui", (r) => list(r.de_qui || null)],
  ["Régime", (r) => r.regime],
  ["Étiquettes", (r) => r.etiquettes],
  ["Difficulté", (r) => list(r.difficulte || null)],
  ["Statut", (r) => list(statut(r) || null)],
];

function homePage() {
  const used = Object.keys(CATS).filter((c) => recipes.some((r) => r.cat === c));
  const groups = FACETS.map(([label, get]) => ({ label, values: [...new Set(recipes.flatMap(get))] })).filter((g) => g.values.length);

  const row = (r) => {
    const cat = CATS[r.cat];
    const facets = Object.fromEntries(FACETS.map(([label, get]) => [label, get(r)]));
    const search = [r.titre, r.accroche, cat.label, r.origine, r.signature, r.de_qui, ...r.regime, ...r.etiquettes, ...r.groupes.flatMap((g) => g.liste.map((i) => i.nom))].join(" ").toLowerCase();
    const meta = [portionsText(r.portions, r.portions.nombre), mainTime(r), r.regime.at(-1)].filter(Boolean).join(" · ");
    return `
      <a class="row" href="/${r.slug}" data-cat="${r.cat}" data-search="${esc(search)}" data-facets="${esc(JSON.stringify(facets))}">
        ${r.photo ? `<img class="thumb" src="/photos/${esc(r.photo)}" alt="">` : `<span class="thumb">${drawing(cat, 44)}</span>`}
        <span class="row-text">
          <span class="row-head"><span class="row-title">${esc(r.titre)}</span><span class="leader" aria-hidden="true"></span><span class="row-meta">${esc(meta)}</span></span>
          <span class="row-sub"><span>${esc(r.accroche)}</span>${r.origine ? `<span class="mini-stamp">${esc(r.origine)}</span>` : ""}</span>
        </span>
      </a>`;
  };

  const sections = used
    .map((c) => {
      const items = recipes.filter((r) => r.cat === c);
      return `
    <section class="cat" data-section="${c}" style="--cat:${CATS[c].color}">
      <div class="cat-head"><h2>${CATS[c].plural}</h2><span data-count>${plural(items.length, "recette", "recettes")}</span></div>${items.map(row).join("")}
    </section>`;
    })
    .join("");

  const body = `
<main class="page">
  <nav class="top">
    <span>Carnet<span class="long"> de recettes · ${SUBTITLE}</span></span>
    <span class="top-links">
      <a href="/ensemble" class="with-icon">${ICON.clock}<span><span class="long">Cuisiner </span>ensemble</span></a>
      <a href="/courses" class="with-icon">${ICON.basket}<span><span class="long">Liste de </span>courses</span></a>
    </span>
  </nav>
  <div class="rule ink"></div>

  <header class="home-head">
    <h1>Toutes les recettes</h1>
    <span id="count">${plural(recipes.length, "recette", "recettes")}</span>
  </header>

  <div class="tools">
    <label class="field" for="q">Chercher une recette ou un ingrédient</label>
    <input id="q" type="search" autocomplete="off" placeholder="pkaïla, semoule, poivrons…">
    <div class="chips" role="toolbar" aria-label="Filtrer par catégorie">
      <button type="button" class="chip" data-cat="" aria-pressed="true"><i></i>Toutes</button>
      ${used.map((c) => `<button type="button" class="chip" data-cat="${c}" aria-pressed="false" style="--cat:${CATS[c].color}"><i></i>${CATS[c].plural}</button>`).join("\n      ")}
    </div>
    <div class="more-row">
      <button type="button" id="more" class="btn" aria-expanded="false" aria-controls="panel">${ICON.filters}<span id="more-label">Plus de filtres</span></button>
      <button type="button" id="clear" class="link" hidden>Tout effacer</button>
    </div>
    <div id="panel" class="panel" hidden>
      ${groups
        .map(
          (g) => `<div class="group-f"><span class="field">${g.label}</span><div class="opts">${g.values
            .map((v) => `<button type="button" class="chip small" data-group="${esc(g.label)}" data-value="${esc(v)}" aria-pressed="false">${esc(v)}</button>`)
            .join("")}</div></div>`
        )
        .join("\n      ")}
    </div>
  </div>
  ${sections}
  <p class="empty" id="empty" hidden>Aucune recette ne correspond à ces filtres.</p>
</main>`;
  return page({ title: `${SITE} — ${SUBTITLE}`, name: "accueil", body, data: {} });
}

// --- Shopping list ----------------------------------------------------------------
function shoppingPage() {
  const body = `
<main class="page narrow">
  <nav class="top no-print"><a href="/">← Toutes les recettes</a><a href="/ensemble" class="with-icon">${ICON.clock}<span>Cuisiner ensemble</span></a></nav>
  <div class="rule ink"></div>
  <header class="courses-head">
    <p class="kicker ink">Mode courses</p>
    <h1>Liste de courses</h1>
    <p class="deck no-print" id="summary"></p>
    <p class="plain print-only" id="for"></p>
  </header>
  <section class="no-print">
    <span class="field">Plats au menu</span>
    <div id="dishes" class="dishes"></div>
  </section>
  <div id="aisles"></div>
  <p class="empty" id="empty" hidden>Ajoute un plat pour remplir la liste.</p>
  <div class="actions wide no-print">
    <button type="button" id="uncheck" class="btn">Tout décocher</button>
    <button type="button" id="pdf" class="btn">${ICON.download}Liste en PDF</button>
  </div>
</main>`;
  const data = {
    rayons: RAYONS,
    recettes: recipes.map((r) => ({
      slug: r.slug,
      titre: r.titre,
      portions: r.portions,
      ingredients: r.groupes.flatMap((g) => g.liste).filter((i) => i.courses !== false),
    })),
  };
  return page({ title: `Liste de courses — ${SITE}`, name: "courses", body, data });
}

// --- Cooking several dishes at once ---------------------------------------------------
// The page picks the dishes (same selection as the shopping list), groups what has to be
// cut or weighed by ingredient, and lays the steps of all the dishes on one timeline that
// ends at the time of the meal. The timeline is computed in the browser (site/planning.js).
function togetherPage() {
  const body = `
<main class="page narrow">
  <nav class="top no-print"><a href="/">← Toutes les recettes</a><a href="/courses" class="with-icon">${ICON.basket}<span>Liste de courses</span></a></nav>
  <div class="rule ink"></div>
  <header class="courses-head">
    <p class="kicker ink">Plusieurs plats</p>
    <h1>Cuisiner ensemble</h1>
    <p class="deck" id="summary"></p>
  </header>
  <section class="no-print">
    <span class="field">Plats au menu</span>
    <div id="dishes" class="dishes"></div>
  </section>
  <section class="serve no-print" id="serve" hidden>
    <label class="field" for="heure">On passe à table à</label>
    <div class="serve-row">
      <input id="heure" type="time" step="300">
      <button type="button" id="now" class="btn">Je commence maintenant</button>
    </div>
  </section>
  <section id="prep" class="prep" hidden></section>
  <section id="timeline" hidden></section>
  <p class="empty" id="empty" hidden>Choisis au moins un plat pour voir le déroulé.</p>
  <div class="actions wide no-print" id="tools" hidden>
    <button type="button" id="uncheck" class="btn">Tout décocher</button>
    <button type="button" id="pdf" class="btn">${ICON.download}Déroulé en PDF</button>
  </div>
</main>`;
  const data = {
    recettes: recipes.map((r) => ({
      slug: r.slug,
      titre: r.titre,
      couleur: CATS[r.cat].color,
      portions: r.portions,
      minutee: r.minutee,
      ingredients: r.groupes.flatMap((g) => g.liste),
      mise_en_place: r.mise_en_place,
      etapes: r.minutee ? r.etapes : [],
    })),
  };
  return page({ title: `Cuisiner ensemble — ${SITE}`, name: "ensemble", body, data });
}

// --- Not-found page (holds no recipe text, so it stays unencrypted) --------------------
const notFoundPage = () =>
  page({
    title: `Page introuvable — ${SITE}`,
    name: "introuvable",
    body: `
<main class="page narrow">
  <nav class="top"><span>${SITE}</span></nav>
  <div class="rule ink"></div>
  <header class="courses-head">
    <p class="kicker ink">Erreur 404</p>
    <h1>Page introuvable</h1>
    <p class="deck">Cette recette n’existe pas, ou son adresse a changé.</p>
  </header>
  <div class="actions"><a class="btn primary" href="/">Toutes les recettes</a></div>
</main>`,
  });

// --- Plain copies for Google Drive ----------------------------------------------
function driveCopy(r) {
  const cat = CATS[r.cat];
  const lines = [
    ["Catégorie", cat.label],
    ["Origine", r.origine],
    ["De", r.de_qui],
    ["Portions", portionsText(r.portions, r.portions.nombre)],
    ["Préparation", r.temps.preparation],
    ["Cuisson", r.temps.cuisson],
    ["Repos", r.temps.repos],
    ["Temps total", r.temps.total],
    ["Difficulté", r.difficulte],
    ["Statut", statut(r)],
    ["Régime", r.regime.at(-1)],
    ["Étiquettes", r.etiquettes.join(", ")],
    ["Matériel", r.materiel.join(", ")],
  ].filter(([, v]) => v);
  const ul = (items) => `<ul>${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
  let last = "";
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(r.titre)}</title></head><body>
<h1>${esc(r.titre)}</h1>
${r.accroche ? `<p><i>${esc(r.accroche)}</i></p>` : ""}
<p>${lines.map(([k, v]) => `<b>${k} :</b> ${esc(v)}`).join("<br>")}</p>
<h2>Ingrédients</h2>
${r.groupes.map((g) => `${g.titre ? `<h3>${esc(g.titre)}</h3>` : ""}${ul(g.liste.map((i) => [qtyText(i), nameText(i)].filter(Boolean).join(" ")))}`).join("\n")}
${r.mise_en_place.length ? `<h2>Avant de commencer</h2>${ul(r.mise_en_place)}` : ""}
<h2>Préparation</h2>
${r.etapes
  .map((e, n) => {
    const head = e.section && e.section !== last ? `<h3>${esc(e.section)}</h3>` : "";
    last = e.section;
    return `${head}<p><b>${n + 1}.</b> ${esc(e.texte)}</p>`;
  })
  .join("\n")}
${r.notes.length ? `<h2>Notes et astuces</h2>${ul(r.notes)}` : ""}
${r.variantes.length ? `<h2>Variantes</h2>${ul(r.variantes)}` : ""}
<p>${[r.source && `Source : ${esc(r.source)}`, `Fiche en ligne : https://recettes.franckassuid.fr/${r.slug}`].filter(Boolean).join("<br>")}</p>
</body></html>`;
}

if (DRIVE) {
  const out = path.join(ROOT, ".drive");
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const r of recipes) fs.writeFileSync(path.join(out, `${r.slug}.html`), driveCopy(r));
  console.log(`✔ ${recipes.length} copies écrites dans .drive/`);
  process.exit(0);
}

// --- Admin page -------------------------------------------------------------------
// /admin is Sveltia CMS: a form that changes how a recipe is filed (category, origin,
// tags…) and its photo, then commits to GitHub; Vercel rebuilds the site.
// The fields left out of the form (ingredients, steps…) are kept as they are.
// The page holds no secret: the GitHub token is typed by Franck and stays in his browser.
const adminConfig = () => {
  const text = (name, label, hint) => ({ name, label, widget: "string", required: false, ...(hint && { hint }) });
  const choice = (name, label, options, required) => ({ name, label, widget: "select", options, required });
  // Not in the form: named here only so that a saved file keeps its fields in reading order
  const kept = (...names) => names.map((name) => ({ name, widget: "hidden" }));
  return {
    load_config_file: false,
    app_title: `${SITE} — admin`,
    site_url: URL_SITE,
    backend: { name: "github", repo: REPO, branch: "main", auth_methods: ["token"] },
    media_folder: "photos",
    public_folder: "/photos",
    // A phone photo is resized and converted before it is committed.
    // Two ways to add one: pick a file, or take the picture; no image bank, no AI.
    media_libraries: {
      default: { config: { slugify_filename: true, transformations: { raster_image: { format: "webp", quality: 82, width: 1600, height: 1600 } } } },
      stock_assets: false,
      image_creation: { methods: ["camera"] },
    },
    editor: { preview: false, assistant: false }, // the form only
    // An optional field left empty is not written, a missing one stays missing
    output: { omit_empty_optional_fields: true, unset_optional_fields: true },
    collections: [
      {
        name: "recettes",
        label: "Recettes",
        label_singular: "Recette",
        folder: "recettes",
        extension: "yaml",
        format: "yaml",
        create: false, // a new recipe is a file written with Claude, not a form
        delete: false,
        identifier_field: "titre",
        summary: "{{titre}}",
        fields: [
          { name: "titre", label: "Titre", widget: "string", readonly: true },
          choice("categorie", "Catégorie", Object.entries(CATS).map(([value, c]) => ({ value, label: c.label })), true),
          { name: "photo", label: "Photo", widget: "image", required: false, choose_url: false, hint: "Sans photo, la fiche affiche le dessin de sa catégorie." },
          text("accroche", "Accroche", "La phrase sous le titre."),
          text("origine", "Origine", "1re ligne du tampon et filtre « Origine ». Ex. : Cuisine tunisienne"),
          text("signature", "Signature", "2e ligne du tampon. Ex. : Recette de famille"),
          text("de_qui", "De qui", "Filtre « De qui ». Ex. : Maman"),
          ...kept("source", "portions", "temps"),
          choice("difficulte", "Difficulté", DIFFICULTES, false),
          choice("regime", "Régime", [{ value: "vegetarien", label: "Végétarien" }, { value: "vegan", label: "Vegan" }], false),
          { name: "testee", label: "Testée", widget: "boolean", required: false, hint: "Coché : « Testée ». Décoché : « À essayer »." },
          { name: "etiquettes", label: "Étiquettes", widget: "list", required: false, hint: "Ex. : Grande tablée, Cocotte-minute" },
          ...kept("materiel", "ingredients", "mise_en_place", "etapes", "notes", "variantes"),
        ],
      },
    ],
  };
};

const adminPage = () => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(SITE)} — admin</title>
<link rel="apple-touch-icon" href="/assets/icons/icon-180.png">
</head>
<body>
<script>window.CMS_MANUAL_INIT = true;</script>
<script src="/assets/admin/sveltia-cms.js"></script>
<script>CMS.init({ config: ${json(adminConfig())} });</script>
</body>
</html>
`;

// --- Write the pages ----------------------------------------------------------------
// Safety: never publish unencrypted pages.
if (!CLEAR && !process.env.STATICRYPT_PASSWORD) {
  console.error("✖ STATICRYPT_PASSWORD manquant : build annulé pour ne rien publier en clair.");
  process.exit(1);
}

for (const d of CLEAR ? [STAGE] : [DIST, STAGE]) fs.rmSync(d, { recursive: true, force: true });
fs.mkdirSync(STAGE, { recursive: true });
fs.writeFileSync(path.join(STAGE, "index.html"), homePage());
fs.writeFileSync(path.join(STAGE, "courses.html"), shoppingPage());
fs.writeFileSync(path.join(STAGE, "ensemble.html"), togetherPage());
for (const r of recipes) {
  if (["index", "courses", "ensemble", "assets", "photos", "404", "admin"].includes(r.slug)) throw new Error(`recettes/${r.slug}.yaml : nom de fichier réservé`);
  fs.writeFileSync(path.join(STAGE, `${r.slug}.html`), recipePage(r));
}

// Styles, scripts and photos are copied as they are (they hold no recipe text).
// The 404 and admin pages are written in clear: neither holds any recipe.
const copyAssets = (out) => {
  fs.cpSync(path.join(ROOT, "site"), path.join(out, "assets"), { recursive: true });
  fs.cpSync(path.join(ROOT, "photos"), path.join(out, "photos"), { recursive: true, filter: (f) => !f.endsWith(".gitkeep") });
  // Sveltia CMS comes from node_modules (exact version in package.json), never from a CDN
  const cms = path.join(ROOT, "node_modules", "@sveltia", "cms", "dist");
  fs.cpSync(cms, path.join(out, "assets", "admin"), { recursive: true, filter: (f) => !/\.(map|mjs)$/.test(f) });
  fs.writeFileSync(path.join(out, "404.html"), notFoundPage());
  fs.writeFileSync(path.join(out, "admin.html"), adminPage());
};

if (CLEAR) {
  copyAssets(STAGE);
  console.log(`✔ Aperçu en clair : ${recipes.length} recettes dans apercu/ (ne jamais publier ce dossier)`);
  process.exit(0);
}

// --- Encryption -----------------------------------------------------------------
const res = spawnSync(
  path.join(ROOT, "node_modules", ".bin", "staticrypt"),
  [
    ".stage", "-r", "-d", "dist", "-c", ".staticrypt.json",
    "-t", "scripts/password_template.html",
    "--short",
    "--remember", "90",
    "--template-title", SITE,
    "--template-instructions", SUBTITLE,
    "--template-placeholder", "Mot de passe",
    "--template-button", "Ouvrir le carnet",
    "--template-remember", "Se souvenir de moi (90 jours)",
    "--template-error", "Mot de passe incorrect",
    "--template-toggle-show", "Afficher le mot de passe",
    "--template-toggle-hide", "Masquer le mot de passe",
  ],
  { cwd: ROOT, stdio: "inherit" }
);
if (res.status !== 0) {
  console.error("✖ Échec du chiffrement : build annulé.");
  process.exit(1);
}

// StatiCrypt writes into dist/.stage/… : move everything one level up
const nested = path.join(DIST, ".stage");
if (fs.existsSync(nested)) {
  for (const e of fs.readdirSync(nested)) fs.renameSync(path.join(nested, e), path.join(DIST, e));
  fs.rmSync(nested, { recursive: true, force: true });
}
copyAssets(DIST);
fs.rmSync(STAGE, { recursive: true, force: true });

console.log(`✔ ${recipes.length} recettes + accueil + liste de courses chiffrés dans dist/`);
