// Quantity formatting, shared by the build (Node) and the pages (browser).
// An ingredient is { q, q2, u, nom, sing, note, texte, environ }.

const SINGULAR = {
  gousses: "gousse", pots: "pot", feuilles: "feuille", pincées: "pincée", verres: "verre",
  gouttes: "goutte", cubes: "cube", bouquets: "bouquet", blancs: "blanc", tranches: "tranche",
};
// Portion units known in both forms; anything else comes from the recipe (singulier / pluriel)
const PORTION_UNITS = [
  ["personne", "personnes"], ["part", "parts"], ["pièce", "pièces"], ["cigare", "cigares"],
  ["plat", "plats"], ["verre", "verres"], ["bol", "bols"], ["pot", "pots"],
];
const FRACTIONS = { 0.25: "¼", 0.5: "½", 0.75: "¾" };

// Round to something a cook can measure
function round(n, u) {
  if (u === "g" || u === "ml") {
    if (n >= 100) return Math.round(n / 5) * 5;
    if (n >= 10) return Math.round(n);
    return Math.round(n * 2) / 2;
  }
  if (u === "kg" || u === "l") return Math.round(n * 100) / 100;
  return Math.max(0.25, Math.round(n * 4) / 4);
}

function num(n) {
  if (n < 1 && FRACTIONS[n]) return FRACTIONS[n];
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

// Scaled bounds of an ingredient, or null when it has no number
export function bounds(i, factor = 1) {
  if (i.q == null) return null;
  const min = round(i.q * factor, i.u);
  const max = i.q2 != null ? round(i.q2 * factor, i.u) : min;
  return { min, max };
}

// Pick the readable unit: 0,13 kg reads better as 130 g, 1500 g as 1,5 kg
function readable(b, u) {
  const small = { kg: "g", l: "ml" }[u];
  if (small && b.max < 1) return [{ min: round(b.min * 1000, small), max: round(b.max * 1000, small) }, small];
  const big = { g: "kg", ml: "l" }[u];
  if (big && b.min >= 1000) return [{ min: round(b.min / 1000, big), max: round(b.max / 1000, big) }, big];
  return [b, u];
}

export function formatBounds(bounds, unit, environ) {
  const [b, u] = readable(bounds, unit);
  let s = num(b.min) + (b.max !== b.min ? " à " + num(b.max) : "");
  if (u) s += " " + (b.max < 2 && SINGULAR[u] ? SINGULAR[u] : u);
  return (environ ? "≈ " : "") + s;
}

// "800 g", "5 à 6 gousses", "≈ 20", "un peu", or "" when nothing is given
export function qtyText(i, factor = 1) {
  const b = bounds(i, factor);
  return b ? formatBounds(b, i.u, i.environ) : i.texte || "";
}

// Name with its singular form when the count drops below 2, plus the note
export function nameText(i, factor = 1) {
  const b = bounds(i, factor);
  const nom = b && !i.u && i.sing && b.max < 2 ? i.sing : i.nom;
  return i.note ? `${nom} (${i.note})` : nom;
}

// Portions label: "10 personnes", "1 personne", "≈ 40 makroud", "2 grands saladiers"
export function portionsText(p, n) {
  const known = PORTION_UNITS.find((pair) => pair.includes(p.unite));
  const singular = p.singulier || (known ? known[0] : p.unite);
  const plural = p.pluriel || (known ? known[1] : p.unite);
  return (p.environ ? "≈ " : "") + num(n) + " " + (n < 2 ? singular : plural);
}
