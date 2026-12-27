// Build of recettes.franckassuid.fr
// 1. reads recettes/*.yaml (one file per recipe)
// 2. renders every page from one template: home, recipe pages, shopping list
// 3. encrypts all HTML into dist/ with StatiCrypt (password: STATICRYPT_PASSWORD)
// Flags: --clair writes an unencrypted preview to apercu/ (local only, never deployed)
//        --drive writes plain copies to .drive/ (source of the Google Drive copies)

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { qtyText, nameText, portionsText } from "../site/quantites.js";
import { ficheHtml, ICON, topNav, tabBar } from "../site/fiche.js";
import { duo, duoSeul, reveal } from "../site/animations.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLEAR = process.argv.includes("--clair");
const DRIVE = process.argv.includes("--drive");
const DIST = path.join(ROOT, "dist");
const STAGE = path.join(ROOT, CLEAR ? "apercu" : ".stage");
// Styles and scripts are served from a folder named after their content (/assets/v/3fa9c1d2e4/):
// the browser keeps them for good and never asks for them again, a change gives them a new
// address. Pages then open in one request instead of eight (see vercel.json for the headers).
const SITE_DIR = path.join(ROOT, "site");
const CODE = fs.readdirSync(SITE_DIR).filter((f) => /\.(css|js)$/.test(f)).sort();
// The PDF of a recipe is made in the browser (site/pdf.js) with pdf-lib, fontkit and four
// fonts. They are served beside the scripts, under the same imprint, so they count in it.
const PDF_DIR = path.join(SITE_DIR, "pdf");
const PDF_FONTS = fs.readdirSync(PDF_DIR).filter((f) => f.endsWith(".ttf")).sort();
const PDF_LIBS = [
  ["pdf-lib.js", path.join(ROOT, "node_modules", "pdf-lib", "dist", "pdf-lib.esm.min.js")],
  ["fontkit.js", path.join(ROOT, "node_modules", "@pdf-lib", "fontkit", "dist", "fontkit.umd.min.js")],
];
const VERSION = crypto
  .createHash("sha1")
  .update(CODE.map((f) => f + "\0" + fs.readFileSync(path.join(SITE_DIR, f), "utf8")).join("\0"))
  .update(PDF_FONTS.map((f) => crypto.createHash("sha1").update(fs.readFileSync(path.join(PDF_DIR, f))).digest("hex")).join("\0"))
  .update(PDF_LIBS.map(([, src]) => String(fs.statSync(src).size)).join("\0"))
  .digest("hex")
  .slice(0, 10);
const A = `/assets/v/${VERSION}`;
const SITE = "Laulau Kikitchen"; // the brand (logo and colours: site/branding/, from the brand kit)
const SUBTITLE = "Carnet de recettes";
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


const esc = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");
const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const plural = (n, s, p) => `${n} ${n > 1 ? p : s}`;

// --- Recipes ------------------------------------------------------------------
// Every key a recipe file may use. Anything else stops the build with a clear message.
const KEYS = {
  recette: ["titre", "categorie", "accroche", "origine", "signature", "de_qui", "source", "portions", "temps", "difficulte", "testee", "regime", "etiquettes", "materiel", "photo", "photo_source", "ingredients", "mise_en_place", "etapes", "notes", "variantes"],
  portions: ["nombre", "unite", "environ", "singulier", "pluriel"],
  temps: ["preparation", "cuisson", "repos", "total"],
  ingredient: ["q", "q2", "u", "nom", "sing", "note", "texte", "environ", "rayon", "cle", "courses"],
  groupe: ["groupe", "liste"],
  photo_source: ["auteur", "banque", "page"],
  etape: ["texte", "actif", "attente", "estime", "pendant", "minuteur"],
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
  // A section marked `parallele: true` is prepared beside the parallel sections next to
  // it (the broth simmers while the eggs marinate); any other section comes after
  // everything written before it. `etage` and `fil` tell the planner which is which.
  let section = "";
  let etage = 0;
  let fil = 0;
  let beside = false;
  const etapes = [];
  for (const e of list(d.etapes)) {
    if (e && typeof e === "object") {
      if ("section" in e) {
        if (Object.keys(e).some((k) => !["section", "parallele"].includes(k))) fail("un intertitre s'écrit { section: Titre } ou { section: Titre, parallele: true }");
        section = e.section || "";
        if (!(e.parallele && beside)) etage++;
        fil++;
        beside = !!e.parallele;
        continue;
      }
      checkKeys(e, "etape", "étape");
      if (!e.texte) fail("une étape minutée a besoin de son texte (texte avec « : » ? mets-le entre guillemets)");
      for (const k of ["actif", "attente"]) if (e[k] != null && (!Number.isInteger(e[k]) || e[k] < 0)) fail(`${k} se compte en minutes entières (étape « ${String(e.texte).slice(0, 30)}… »)`);
      if (e.pendant && (!etapes.length || etapes.at(-1).fil !== fil || e.attente)) fail("pendant: true se met sur une étape faite pendant l'attente de la précédente, sans attente à elle");
      etapes.push({ section, etage, fil, texte: String(e.texte), actif: e.actif, attente: e.attente || 0, estime: !!e.estime, pendant: !!e.pendant, minuteur: e.minuteur ? String(e.minuteur) : undefined });
    } else if (e != null && String(e).trim()) etapes.push({ section, etage, fil, texte: String(e) });
  }
  // All the steps are timed, or none: half a timeline would be a wrong one
  const minutee = etapes.every((e) => e.actif != null);
  if (!minutee && etapes.some((e) => e.actif != null)) fail("minutage incomplet : chaque étape doit avoir sa durée « actif », ou aucune");
  if (!etapes.length) fail("etapes manquantes");
  const photo = d.photo ? path.basename(String(d.photo)) : ""; // "/photos/x.webp" (admin) or "x.jpg" (by hand)
  if (photo && !fs.existsSync(path.join(ROOT, "photos", photo))) fail(`photo introuvable : photos/${photo}`);

  // A photo taken from a free image bank is named stock-….webp and says where it comes from.
  // The credit goes away by itself the day Franck puts his own photo in its place.
  if (d.photo_source) checkKeys(d.photo_source, "photo_source", "photo_source");
  const stock = photo.startsWith("stock-");
  if (stock && !(d.photo_source?.auteur && d.photo_source?.banque)) fail("une photo de banque d'images (stock-…) a besoin de photo_source : auteur, banque, page");
  const credit = stock ? `Photo d’illustration : ${d.photo_source.auteur}, ${d.photo_source.banque}` : "";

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
    credit,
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
const FAVICON = `<link rel="icon" href="/assets/branding/favicon.ico" sizes="any">
<link rel="icon" type="image/svg+xml" href="/assets/branding/favicon.svg">
<link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png">`;

// What the browser needs before the first paint, written in the page itself:
// - the cream background, and the content kept invisible until styles and scripts are in
//   place ("ready"), so that nothing shows unstyled or half-built; 3 s at most, in case a
//   script fails;
// - the opening screen of the notebook, once per visit (a new tab, the app reopened).
const FIRST_PAINT = `<script>(function(d){try{if(!sessionStorage.getItem("ouvert")){sessionStorage.setItem("ouvert","1");if(!(matchMedia("(display-mode: standalone)").matches||navigator.standalone))d.classList.add("splash-on")}}catch(e){}setTimeout(function(){d.classList.add("ready")},3000)})(document.documentElement)</script>
<style>html{background:#fff6e7}.splash{display:none}html:not(.ready) body>:not(.splash){opacity:0}</style>
<noscript><style>html:not(.ready) body>:not(.splash){opacity:1}</style></noscript>`;
const FONTS = `<link rel="preload" href="/assets/fonts/fraunces.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/figtree.woff2" as="font" type="font/woff2" crossorigin>`;
const READY = `document.documentElement.classList.add("ready")`;

const page = ({ title, name, style = "", body, data }) => `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#FFF6E7">
<title>${esc(title)}</title>
${FAVICON}
<link rel="manifest" href="/assets/manifest.webmanifest">
${FIRST_PAINT}
${FONTS}
<link rel="stylesheet" href="${A}/fonts.css">
<link rel="stylesheet" href="${A}/style.css">
<link rel="stylesheet" href="${A}/animations.css">
</head>
<body data-page="${name}"${style ? ` style="${style}"` : ""}>
<div class="splash no-print" aria-hidden="true">${duo}</div>
${body}
${tabBar({ accueil: "accueil", recettes: "recettes", fiche: "recettes", liste: "liste", courses: "liste", ensemble: "liste" }[name])}
${data ? `<script type="application/json" id="data">${json(data)}</script>
<script type="module" src="${A}/app.js"></script>` : `<script type="module">${READY}</script>`}
</body>
</html>
`;

// --- Recipe page ----------------------------------------------------------------
function recipePage(r) {
  const cat = CATS[r.cat];
  const view = {
    site: [SITE, SUBTITLE],
    slug: r.slug,
    page: "recettes",
    kicker: cat.label,
    titre: r.titre,
    accroche: r.accroche,
    origine: r.origine,
    signature: r.signature,
    photo: r.photo,
    portions: r.portions,
    meta: [
      ["Préparation", r.temps.preparation],
      ["Cuisson", r.temps.cuisson],
      ["Repos", r.temps.repos],
      ["Temps total", r.temps.total],
      ["Difficulté", r.difficulte],
      ["Statut", statut(r), true],
    ].filter(([, v]) => v),
    tags: [...r.etiquettes, ...r.regime.slice(-1)].map((texte) => ({ texte })),
    groupes: r.groupes,
    materiel: r.materiel,
    mise_en_place: r.mise_en_place,
    etapes: r.etapes,
    notes: r.notes,
    variantes: r.variantes,
    pied: [r.de_qui && `De : ${r.de_qui}`, r.source && `Source : ${r.source}`, r.credit].filter(Boolean).join(" · "),
  };
  const body = ficheHtml(view);
  return page({
    title: `${r.titre} — ${SITE}`,
    name: "fiche",
    style: `--cat:${cat.color}`,
    body,
    data: {
      slug: r.slug, titre: r.titre, portions: r.portions, groupes: r.groupes, mise_en_place: r.mise_en_place, etapes: r.etapes,
      // what the PDF prints besides (site/pdf.js): made in the browser when the recipe is shared
      site: [SITE, SUBTITLE], kicker: cat.label, couleur: cat.color, accroche: r.accroche, origine: r.origine, signature: r.signature, photo: r.photo || "",
      meta: view.meta, materiel: r.materiel, notes: r.notes, variantes: r.variantes, pied: view.pied,
    },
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

// A recipe as a card: its photo, or a cover in the colour of its category with the two
// mascots of the logo, then its name and one line. The whole card is the link; the + (list
// page only) sits on the cover.
// Under a card: how long it takes, not for how many (Franck: the number of people is noise in a
// list). Without a cooking time, the resting time, named; without any, nothing is made up.
const cardTime = (r) => mainTime(r) || (r.temps.repos ? `repos ${r.temps.repos}` : "") || r.temps.preparation || "";
const cardMeta = (r) => [cardTime(r), r.regime.at(-1)].filter(Boolean).join(" · ");
const heroMeta = (r) => [portionsText(r.portions, r.portions.nombre), cardTime(r), r.regime.at(-1)].filter(Boolean).join(" · ");
// Two shades per category, so that a row of recipes without photos is not a wall of one colour
const altCover = (r) => recipes.filter((x) => x.cat === r.cat && !x.photo).indexOf(r) % 2 === 1;
const coverHtml = (r) =>
  r.photo
    ? `<span class="cover"><img src="/photos/${esc(r.photo)}" alt="" loading="lazy"></span>`
    : `<span class="cover plain${altCover(r) ? " alt" : ""}"><img src="/assets/branding/symbole-creme.svg" alt=""></span>`;
// --i: the place of the card in its row, for the cards to come in one after the other
const cardHtml = (r, { add = false, attrs = "", i = 0 } = {}) => `
      <div class="card" style="--cat:${CATS[r.cat].color};--i:${Math.min(i, 9)}"${attrs}>
        <a class="card-link" href="/${r.slug}">
          ${coverHtml(r)}
          <b class="card-title">${esc(r.titre)}</b>
          <span class="card-meta">${esc(cardMeta(r))}</span>
        </a>${add ? `
        <span class="card-over"><button type="button" class="row-add" data-add="${r.slug}" data-n="${r.portions.nombre}" aria-pressed="false" aria-label="Ajouter ${esc(r.titre)} à ma liste" title="Ajouter à ma liste"></button></span>` : ""}
      </div>`;
const usedCats = () => Object.keys(CATS).filter((c) => recipes.some((r) => r.cat === c));

// --- All the recipes ------------------------------------------------------------
// A grid of cards. On the page: the search field and one line of categories. Every other
// filter is in a sheet that rises from the bottom, behind "Filtrer".
function recipesPage() {
  const groups = FACETS.map(([label, get]) => ({ label, values: [...new Set(recipes.flatMap(get))] })).filter((g) => g.values.length);
  const card = (r, i) => {
    const facets = Object.fromEntries(FACETS.map(([label, get]) => [label, get(r)]));
    const search = [r.titre, r.accroche, CATS[r.cat].label, r.origine, r.signature, r.de_qui, ...r.regime, ...r.etiquettes, ...r.groupes.flatMap((g) => g.liste.map((i) => i.nom))].join(" ").toLowerCase();
    return cardHtml(r, { add: true, i, attrs: ` data-cat="${r.cat}" data-search="${esc(search)}" data-facets="${esc(JSON.stringify(facets))}"` });
  };
  const body = `
<main class="page">
  ${topNav("recettes")}
  <div class="rule ink"></div>

  <header class="list-head">
    <h1>Recettes</h1>
    <span id="count" aria-live="polite">${plural(recipes.length, "recette", "recettes")}</span>
  </header>

  <div class="tools">
    <div class="searchbar">
      ${ICON.search}
      <label class="sr-only" for="q">Chercher une recette ou un ingrédient</label>
      <input id="q" type="search" autocomplete="off" placeholder="Recette ou ingrédient">
      <button type="button" id="filtrer" class="pill" aria-haspopup="dialog">${ICON.filters}<span>Filtrer</span><span class="badge" id="filtres-n" hidden></span></button>
    </div>
    <div class="chips line" role="toolbar" aria-label="Catégories">
      <button type="button" class="chip" data-cat="" aria-pressed="true">Tout</button>
      ${usedCats().map((c) => `<button type="button" class="chip" data-cat="${c}" aria-pressed="false">${CATS[c].plural}</button>`).join("\n      ")}
    </div>
  </div>

  <div class="grid" id="grid">${recipes.slice().sort((a, b) => Object.keys(CATS).indexOf(a.cat) - Object.keys(CATS).indexOf(b.cat)).map(card).join("")}
  </div>
  <div class="empty" id="empty" hidden>${duoSeul}<p>Aucune recette ne correspond.</p><button type="button" class="btn" id="reset">Tout afficher</button></div>

  <dialog id="filtres" class="sheet" aria-labelledby="filtres-titre">
    <div class="sheet-in">
    <span class="sheet-handle" aria-hidden="true"></span>
    <div class="sheet-head"><h2 id="filtres-titre">Filtrer</h2><button type="button" id="clear" class="link">Tout effacer</button></div>
    <div id="panel" class="panel">
      ${groups
        .map(
          (g) => `<div class="group-f"><span class="field">${g.label}</span><div class="opts">${g.values
            .map((v) => `<button type="button" class="chip" data-group="${esc(g.label)}" data-value="${esc(v)}" aria-pressed="false">${esc(v)}</button>`)
            .join("")}</div></div>`
        )
        .join("\n      ")}
    </div>
    <button type="button" class="btn primary" id="voir">Voir les ${recipes.length} recettes</button>
    </div>
  </dialog>
</main>`;
  return page({ title: `Recettes — ${SITE}`, name: "recettes", body, data: {} });
}

// --- Home page ------------------------------------------------------------------
// A shop window, not a catalogue: the idea of the day in large (picked in the browser, a new
// one each day), then one row of cards to swipe per category.
function homePage() {
  // A category with fewer than three recipes shares the last row with the other small ones
  const big = usedCats().filter((c) => recipes.filter((r) => r.cat === c).length >= 3);
  const small = usedCats().filter((c) => !big.includes(c));
  const rail = (title, href, items) => `
  <section class="rail">
    <div class="rail-head"><h2>${title}</h2><a href="${href}">Tout voir</a></div>
    <div class="rail-row">${[...items.filter((r) => r.photo), ...items.filter((r) => !r.photo)].slice(0, 8).map((r, i) => cardHtml(r, { i, add: true })).join("")}
    </div>
  </section>`;
  const body = `
<main class="page home">
  ${topNav("accueil", `<a class="round" href="/recettes#chercher" aria-label="Chercher une recette">${ICON.search}</a>`)}
  <div class="rule ink"></div>
  <h1 class="sr-only">Qu’est-ce qu’on mange\u00a0?</h1>

  <section class="hero" id="idea" aria-live="polite"></section>
  ${big.map((c) => rail(`Les ${CATS[c].plural.toLowerCase()}`, `/recettes#cat=${c}`, recipes.filter((r) => r.cat === c))).join("")}
  ${small.length ? rail(`Les ${small.map((c) => CATS[c].plural.toLowerCase()).join(" et ")}`, small.length === 1 ? `/recettes#cat=${small[0]}` : "/recettes", recipes.filter((r) => small.includes(r.cat))) : ""}
</main>`;
  const data = {
    recettes: recipes.map((r) => ({ slug: r.slug, titre: r.titre, accroche: r.accroche, couleur: CATS[r.cat].color, photo: r.photo || "", alt: altCover(r), meta: heroMeta(r) })),
  };
  return page({ title: `${SITE} — ${SUBTITLE}`, name: "accueil", body, data });
}

// --- Shopping list ----------------------------------------------------------------
function shoppingPage() {
  const body = `
<main class="page narrow">
  ${topNav("liste")}
  <div class="rule ink"></div>
  <div class="courses-top no-print">
    <p class="back"><a href="/liste">${ICON.back}<span>Ma liste</span></a></p>
    <button type="button" id="share" class="round" aria-label="Envoyer le PDF" title="Envoyer le PDF" hidden>${ICON.share}<span class="share-label"></span></button>
  </div>
  <header class="courses-head">
    <h1>Liste de courses</h1>
    <p class="deck no-print" id="summary"></p>
    <p class="plain" id="for"></p>
  </header>
  <div id="aisles"></div>
  <div class="empty" id="empty" hidden>${duoSeul}<p>Ta liste est vide.</p><p class="empty-sub">Ajoute des plats avec le + depuis les recettes\u00a0: leurs ingrédients s’additionnent ici, rayon par rayon.</p><a class="btn primary" href="/recettes">Voir les recettes</a></div>
  <div class="actions wide stack no-print" id="tools">
    <button type="button" id="texte" class="btn">${ICON.note}<span>Envoyer en texte</span></button>
    <button type="button" id="pdf" class="btn">${ICON.download}Télécharger le PDF</button>
    <button type="button" id="uncheck" class="btn">Tout décocher</button>
    <p class="tools-hint">En texte\u00a0: un article par ligne, pour Google Keep ou une note.</p>
  </div>
</main>`;
  const data = {
    site: [SITE, SUBTITLE],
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
// The visitor picks dishes (same selection as the shopping list) and the page builds a
// menu from them: one recipe page, same template as the others, with the ingredients of
// every dish, what to cut grouped by ingredient, and all the steps on one timeline that
// ends at the time of the meal (site/planning.js). Nothing is stored: any combination works.
// --- My list ----------------------------------------------------------------------
// The dishes picked with the + of a card or of a recipe. From here: the shopping list, or
// cooking (one dish: its recipe; several: one recipe made of them, see "Cuisiner ensemble").
function myListPage() {
  const body = `
<main class="page narrow">
  ${topNav("liste")}
  <div class="rule ink"></div>
  <header class="courses-head">
    <h1>Ma liste</h1>
    <p class="deck" id="summary"></p>
  </header>
  <div id="dishes" class="dishes"></div>
  <p class="later" id="later" hidden></p>
  <div class="actions wide stack" id="tools">
    <a class="btn" href="/courses">${ICON.basket}<span>Liste de courses</span></a>
    <button type="button" id="cook" class="btn primary"></button>
  </div>
  <p class="quiet" id="clear-line"><button type="button" id="clear" class="link">Vider ma liste</button></p>
  <div class="empty" id="empty" hidden>${duoSeul}<p>Ta liste est vide.</p><p class="empty-sub">Ajoute des plats avec le + depuis les recettes. Ensuite, d’ici, tu fais la liste de courses ou tu cuisines\u00a0: à plusieurs plats, le carnet en fait une seule recette, dans le bon ordre.</p><a class="btn primary" href="/recettes">Voir les recettes</a></div>
</main>`;
  const data = {
    recettes: recipes.map((r) => ({ slug: r.slug, titre: r.titre, portions: r.portions, minutee: r.minutee, photo: r.photo || "", couleur: CATS[r.cat].color })),
  };
  return page({ title: `Ma liste — ${SITE}`, name: "liste", body, data });
}

function togetherPage() {
  const data = {
    site: [SITE, SUBTITLE],
    recettes: recipes.map((r) => ({
      slug: r.slug,
      titre: r.titre,
      origine: r.origine,
      portions: r.portions,
      minutee: r.minutee,
      groupes: r.groupes,
      ingredients: r.groupes.flatMap((g) => g.liste),
      materiel: r.materiel,
      mise_en_place: r.mise_en_place,
      etapes: r.minutee ? r.etapes : [],
      notes: r.notes,
      variantes: r.variantes,
    })),
  };
  return page({ title: `Menu — ${SITE}`, name: "ensemble", body: `<div id="fiche"></div>`, data });
}

// --- Not-found page (holds no recipe text, so it stays unencrypted) --------------------
const notFoundPage = () =>
  page({
    title: `Page introuvable — ${SITE}`,
    name: "introuvable",
    body: `
<main class="page narrow">
  ${topNav()}
  <div class="rule ink"></div>
  <header class="courses-head">
    ${duoSeul}
    <p class="kicker ink">Erreur 404</p>
    <h1>Page introuvable</h1>
    <p class="deck">Cette recette n’existe pas, ou son adresse a changé.</p>
  </header>
  <div class="actions"><a class="btn primary" href="/recettes">Toutes les recettes</a></div>
</main>`,
  });

// --- Test page (temporary): can a web page create a timer in the Android Clock app? ------
// One link that asks Android for a named one-minute timer. Holds no recipe: written in clear.
const TIMER_INTENT = "intent:#Intent;action=android.intent.action.SET_TIMER;i.android.intent.extra.alarm.LENGTH=60;S.android.intent.extra.alarm.MESSAGE=Test%20carnet;end";
const timerTestPage = () =>
  page({
    title: `Test du minuteur Android — ${SITE}`,
    name: "test",
    body: `
<main class="page narrow">
  ${topNav()}
  <div class="rule ink"></div>
  <header class="courses-head">
    <p class="kicker ink">Test</p>
    <h1>Minuteur Android</h1>
    <p class="deck">À ouvrir sur le téléphone. Ce bouton demande à Android de créer un minuteur d’une minute nommé « Test carnet ».</p>
  </header>
  <div class="actions wide"><a class="btn primary" href="${TIMER_INTENT}">Créer le minuteur dans l’Horloge</a></div>
  <p class="plain">Si l’app Horloge s’ouvre avec ce minuteur, dis-le à Claude : tous les minuteurs du carnet pourront y aller. S’il ne se passe rien, le téléphone refuse, et les minuteurs restent dans la page.</p>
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
          ...kept("photo_source", "materiel", "ingredients", "mise_en_place", "etapes", "notes", "variantes"),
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
<link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png">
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
fs.writeFileSync(path.join(STAGE, "recettes.html"), recipesPage());
fs.writeFileSync(path.join(STAGE, "liste.html"), myListPage());
fs.writeFileSync(path.join(STAGE, "courses.html"), shoppingPage());
fs.writeFileSync(path.join(STAGE, "ensemble.html"), togetherPage());
for (const r of recipes) {
  if (["index", "recettes", "liste", "courses", "ensemble", "assets", "photos", "404", "admin", "test-minuteur"].includes(r.slug)) throw new Error(`recettes/${r.slug}.yaml : nom de fichier réservé`);
  fs.writeFileSync(path.join(STAGE, `${r.slug}.html`), recipePage(r));
}

// Styles, scripts and photos are copied as they are (they hold no recipe text).
// The 404 and admin pages are written in clear: neither holds any recipe.
const copyAssets = (out) => {
  fs.cpSync(SITE_DIR, path.join(out, "assets"), { recursive: true, filter: (f) => f !== PDF_DIR && !(path.dirname(f) === SITE_DIR && CODE.includes(path.basename(f))) });
  fs.mkdirSync(path.join(out, "assets", "v", VERSION, "pdf"), { recursive: true });
  for (const f of CODE) fs.copyFileSync(path.join(SITE_DIR, f), path.join(out, "assets", "v", VERSION, f));
  for (const f of fs.readdirSync(PDF_DIR)) fs.copyFileSync(path.join(PDF_DIR, f), path.join(out, "assets", "v", VERSION, "pdf", f));
  // without the line that points to a source map we do not publish
  for (const [name, src] of PDF_LIBS) fs.writeFileSync(path.join(out, "assets", "v", VERSION, "pdf", name), fs.readFileSync(src, "utf8").replace(/\n?\/\/# sourceMappingURL=.*$/, ""));
  fs.cpSync(path.join(ROOT, "photos"), path.join(out, "photos"), { recursive: true, filter: (f) => !f.endsWith(".gitkeep") });
  // Sveltia CMS comes from node_modules (exact version in package.json), never from a CDN
  const cms = path.join(ROOT, "node_modules", "@sveltia", "cms", "dist");
  fs.cpSync(cms, path.join(out, "assets", "admin"), { recursive: true, filter: (f) => !/\.(map|mjs)$/.test(f) });
  fs.writeFileSync(path.join(out, "404.html"), notFoundPage());
  fs.writeFileSync(path.join(out, "admin.html"), adminPage());
  fs.writeFileSync(path.join(out, "test-minuteur.html"), timerTestPage());
};

if (CLEAR) {
  copyAssets(STAGE);
  // Every recipe has a picture: its drawing (illustrations/), or a photo of Franck's
  for (const r of recipes.filter((r) => !r.photo)) console.warn(`⚠ ${r.slug} n'a pas d'image : la dessiner (illustrations/dessins.py), voir « Images » dans CLAUDE.md`);
  console.log(`✔ Aperçu en clair : ${recipes.length} recettes dans apercu/ (ne jamais publier ce dossier)`);
  process.exit(0);
}

// --- Encryption -----------------------------------------------------------------
// The password page gets the address of the styles, the drawings of the brand, and a list of
// what the page behind it will need: fetched while the page is being opened.
const preload = [
  FONTS,
  `<link rel="preload" href="${A}/style.css" as="style">`,
  ...CODE.filter((f) => f.endsWith(".js")).map((f) => `<link rel="modulepreload" href="${A}/${f}">`),
  `<link rel="preload" href="/assets/branding/logo-horizontal.svg?v=2" as="image">`,
  `<link rel="preload" href="/assets/branding/logo-typographique.svg?v=2" as="image">`,
].join("\n");
const TEMPLATE = path.join(os.tmpdir(), `recettes-mot-de-passe-${process.pid}.html`);
fs.writeFileSync(
  TEMPLATE,
  fs.readFileSync(path.join(ROOT, "scripts", "password_template.html"), "utf8").replaceAll("%A%", A).replace("<!--LK:preload-->", preload).replace("<!--LK:duo-->", duo).replace("<!--LK:reveal-->", reveal)
);
const res = spawnSync(
  path.join(ROOT, "node_modules", ".bin", "staticrypt"),
  [
    ".stage", "-r", "-d", "dist", "-c", ".staticrypt.json",
    "-t", TEMPLATE,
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
fs.rmSync(TEMPLATE, { force: true });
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

// Every recipe has a picture: its drawing (illustrations/), or a photo of Franck's
for (const r of recipes.filter((r) => !r.photo)) console.warn(`⚠ ${r.slug} n'a pas d'image : la dessiner (illustrations/dessins.py), voir « Images » dans CLAUDE.md`);
console.log(`✔ ${recipes.length} recettes + accueil + liste de courses chiffrés dans dist/`);
