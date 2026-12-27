// The PDF of a recipe or of a menu, made in the browser at the moment it is shared: nothing
// is sent anywhere to build it, and the page does not carry it. Loaded on demand (the library
// weighs more than the whole notebook), from share() in app.js.
//
// makePdf(view, env) draws; recipeFile(view, portions) fetches what makePdf needs in a browser.
import { qtyText, nameText, portionsText } from "./quantites.js";
import { mark } from "./animations.js";

const W = 595.28, H = 841.89; // A4, in points
const M = 40;                 // margin
const BOTTOM = H - 46;        // nothing is drawn below (the foot of the page sits there)
const INK = "#652705", SOFT = "#7a3b14", MUTE = "#8a5a3c", BRAND = "#da4608", LINE = "#e8cfa8", BLANK = "#fbf1e2";

// The fonts of the PDF hold the Latin letters only: what they lack is written another way
const plain = (s) =>
  String(s ?? "")
    .replace(/≈\s*/g, "env.\u00a0")
    .replace(/⅓/g, "1/3")
    .replace(/⅔/g, "2/3")
    .replace(/\u202f/g, "\u00a0")
    .replace(/\u2212/g, "-")
    .replace(/[\r\n\t]+/g, " ");

export async function makePdf(v, env) {
  const { lib, fontkit, fonts, photo, wordmark } = env;
  const { PDFDocument, rgb, setCharacterSpacing } = lib;
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(v.titre);
  doc.setAuthor(v.site?.[0] || "");
  const F = {};
  for (const [key, bytes] of Object.entries(fonts)) F[key] = await doc.embedFont(bytes, { subset: true });
  const sets = new Map(Object.values(F).map((f) => [f, new Set(f.getCharacterSet())]));
  // A character the font does not have would stop the whole PDF: it becomes a "?"
  const safe = (s, font) => [...plain(s)].map((c) => (sets.get(font).has(c.codePointAt(0)) ? c : "?")).join("");
  const col = (hex) => rgb(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255);
  const C = { ink: col(INK), soft: col(SOFT), mute: col(MUTE), brand: col(BRAND), line: col(LINE), blank: col(BLANK), cat: col(/^#[0-9a-f]{6}$/i.test(v.couleur || "") ? v.couleur : INK), white: rgb(1, 1, 1) };

  const pages = [];
  const page = (i) => {
    while (pages.length <= i) pages.push(doc.addPage([W, H]));
    return pages[i];
  };
  const width = (s, font, size, spacing = 0) => font.widthOfTextAtSize(s, size) + spacing * s.length;
  // One line of text; y is the top of the line, counted from the top of the page
  const put = (p, s, x, y, font, size, color, spacing = 0) => {
    if (!s) return;
    const pg = page(p);
    if (spacing) pg.pushOperators(setCharacterSpacing(spacing));
    pg.drawText(s, { x, y: H - y - size * 0.8, font, size, color });
    if (spacing) pg.pushOperators(setCharacterSpacing(0));
  };
  const rule = (p, x, y, w, thickness, color) => page(p).drawRectangle({ x, y: H - y - thickness, width: w, height: thickness, color });
  const wrap = (s, font, size, max, spacing = 0) => {
    const lines = [];
    let line = "";
    for (const word of safe(s, font).split(" ").filter(Boolean)) {
      const next = line ? line + " " + word : word;
      if (line && width(next, font, size, spacing) > max) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };
  // A cursor is where a column stands: { p: page, y: from the top }. need() moves it to the
  // next page when `height` does not fit any more.
  const need = (cur, height) => {
    if (cur.y + height <= BOTTOM) return;
    cur.p++;
    cur.y = M + 8;
  };
  const para = (cur, s, x, max, font, size, color, lead = size * 1.36) => {
    for (const line of wrap(s, font, size, max)) {
      need(cur, lead);
      put(cur.p, line, x, cur.y, font, size, color);
      cur.y += lead;
    }
  };
  const caps = (cur, s, x, color, size = 7.5) => {
    const t = safe(s, F.bold).toUpperCase();
    put(cur.p, t, x, cur.y, F.bold, size, color, 0.9);
    cur.y += size * 1.7;
  };

  // --- Head of the first page: the two of the logo, the name of the notebook, a rule
  const cur = { p: 0, y: M - 8 };
  page(0);
  for (const [cls, d] of [...mark.matchAll(/class="lk-(\w+)"[^>]*? d="([^"]+)"/g)].map((m) => [m[1], m[2]])) {
    // The first outline is the shape; the others are its eyes and its smile, cut out
    d.split(/(?=M )/).forEach((sub, i) => page(0).drawSvgPath(sub, { x: M - 3, y: H - cur.y + 2, scale: 0.22, color: i ? C.white : C.brand }));
    void cls;
  }
  // The name as the logo draws it (the lettering of the brand kit); in plain letters if it is missing
  if (wordmark) page(0).drawSvgPath(wordmark, { x: M + 24, y: H - cur.y + 2 + 155 * 0.142, scale: 0.142, color: C.brand });
  else put(0, safe(v.site?.[0] || "", F.title), M + 27, cur.y + 6, F.title, 12.5, C.brand);
  const sub = safe(v.site?.[1] || "", F.bold).toUpperCase();
  put(0, sub, W - M - width(sub, F.bold, 7, 0.9), cur.y + 10, F.bold, 7, C.mute, 0.9);
  cur.y += 26;
  rule(0, M, cur.y, W - 2 * M, 2.2, C.brand);
  cur.y += 16;

  // --- Title block, the photo on its right
  const PW = 132, PH = 99;
  const headTop = cur.y;
  const textW = W - 2 * M - (photo ? PW + 18 : 0);
  if (v.kicker) caps(cur, v.kicker, M, C.cat, 8);
  if (v.titres?.length > 1) {
    v.titres.forEach((t, i) => {
      if (i) put(cur.p, "+", M, cur.y + 1, F.serif, 17, C.brand);
      para(cur, t, M + (i ? 13 : 0), textW - 13, F.title, 17, C.ink, 20);
    });
    cur.y += 4;
  } else {
    para(cur, v.titre, M, textW, F.title, 27, C.ink, 29);
    cur.y += 3;
  }
  if (v.accroche) para(cur, v.accroche, M, textW, F.serif, 12, C.soft, 15.5);
  if (!v.menu && (v.origine || v.signature)) {
    cur.y += 3;
    caps(cur, [v.origine, v.signature].filter(Boolean).join("  ·  "), M, C.cat, 7);
  }
  if (photo) {
    const img = await doc.embedJpg(photo);
    page(0).drawImage(img, { x: W - M - PW, y: H - headTop - PH, width: PW, height: PH });
    cur.y = Math.max(cur.y, headTop + PH);
  }
  cur.y += 10;

  // --- Portions and times, on a line between two rules
  const cells = [];
  if (!v.menu) cells.push(["Portions", portionsText(v.portions, v.n ?? v.portions.nombre)]);
  if (v.heure) cells.push(["À table à", v.heure.replace(":", " h ")]);
  for (const [label, value] of v.meta || []) cells.push([label, value]);
  rule(0, M, cur.y, W - 2 * M, 1.2, C.ink);
  cur.y += 8;
  let x = M;
  for (const [label, value] of cells) {
    const val = safe(value, F.title);
    const lab = safe(label, F.bold).toUpperCase();
    const w = Math.max(width(lab, F.bold, 6.5, 0.8), width(val, F.title, 11.5)) + 26;
    if (x > M && x + w - 26 > W - M) {
      x = M;
      cur.y += 28;
    }
    put(0, lab, x, cur.y, F.bold, 6.5, C.mute, 0.8);
    put(0, val, x, cur.y + 10, F.title, 11.5, C.ink);
    x += w;
  }
  cur.y += 28;
  rule(0, M, cur.y, W - 2 * M, 0.5, C.ink);
  cur.y += 12;
  if (v.menu && v.tags?.length) {
    para(cur, v.tags.map((t) => t.texte + (t.detail ? " (" + t.detail + ")" : "")).join("  ·  "), M, W - 2 * M, F.sans, 9, C.soft);
    cur.y += 8;
  }

  // --- Two columns: the ingredients, then what to do. Each runs on to the next pages by itself.
  const LX = M, LW = 168, RX = M + LW + 22, RW = W - M - RX;
  const L = { p: 0, y: cur.y }, R = { p: 0, y: cur.y };
  const h2 = (c, s, x, size = 14.5) => {
    need(c, size + 30);
    put(c.p, safe(s, F.title), x, c.y, F.title, size, C.ink);
    c.y += size + 7;
  };

  const factor = v.menu ? 1 : (v.n ?? v.portions.nombre) / v.portions.nombre;
  h2(L, "Ingrédients", LX);
  for (const g of v.groupes) {
    if (g.titre) {
      need(L, 34);
      L.y += 3;
      for (const line of wrap(g.titre.toUpperCase(), F.bold, 7, LW, 0.8)) {
        put(L.p, line, LX, L.y, F.bold, 7, C.cat, 0.8);
        L.y += 10;
      }
      L.y += 2;
    }
    for (const ing of g.liste) {
      const q = wrap(qtyText(ing, factor) || "—", F.bold, 9.5, 50);
      const n = wrap(nameText(ing, factor), F.sans, 9.5, LW - 56);
      const lines = Math.max(q.length, n.length);
      need(L, lines * 12.5 + 5);
      q.forEach((s, i) => put(L.p, s, LX, L.y + i * 12.5, F.bold, 9.5, C.ink));
      n.forEach((s, i) => put(L.p, s, LX + 56, L.y + i * 12.5, F.sans, 9.5, C.ink));
      L.y += lines * 12.5 + 2;
      rule(L.p, LX, L.y, LW, 0.4, C.line);
      L.y += 3;
    }
  }
  if (v.materiel?.length) {
    L.y += 8;
    h2(L, "Matériel", LX, 11.5);
    para(L, v.materiel.join(" · "), LX, LW, F.sans, 9.5, C.ink);
  }

  if (v.mise_en_place?.length) {
    const items = v.mise_en_place.map((t) => wrap(t, F.sans, 9.5, RW - 20 - 14));
    const height = 12 + 16 + 13 + items.reduce((sum, lines) => sum + lines.length * 12.5 + 3, 0) + 6;
    need(R, Math.min(height, BOTTOM - M - 8));
    page(R.p).drawRectangle({ x: RX, y: H - R.y - height, width: RW, height, borderColor: C.cat, borderWidth: 0.75 });
    let y = R.y + 10;
    put(R.p, "Avant de commencer", RX + 10, y, F.title, 11.5, C.ink);
    y += 16;
    put(R.p, safe("À sortir, peser et couper avant d’allumer le feu.", F.sans), RX + 10, y, F.sans, 8.5, C.mute);
    y += 13;
    for (const lines of items) {
      page(R.p).drawRectangle({ x: RX + 10, y: H - y - 8.2, width: 6.5, height: 6.5, borderColor: C.ink, borderWidth: 0.6 });
      lines.forEach((s, i) => put(R.p, s, RX + 24, y + i * 12.5, F.sans, 9.5, C.ink));
      y += lines.length * 12.5 + 3;
    }
    R.y += height + 14;
  }
  h2(R, "Préparation", RX);
  if (factor !== 1) {
    para(R, `Les quantités citées dans les étapes restent celles de la recette de base (${portionsText(v.portions, v.portions.nombre)}).`, RX, RW, F.sans, 8.5, C.mute);
    R.y += 4;
  }
  let section = "";
  v.etapes.forEach((e, i) => {
    const lines = wrap(e.texte, F.sans, 9.5, RW - 26);
    const info = e.info ? wrap(e.info, F.sans, 8, RW - 26) : [];
    const head = e.section && e.section !== section ? wrap(v.menu ? e.section : e.section.toUpperCase(), F.bold, v.menu ? 8.5 : 7, RW, v.menu ? 0 : 0.8) : [];
    section = e.section;
    need(R, head.length * 11 + (head.length ? 6 : 0) + Math.max(18, lines.length * 13) + info.length * 10.5 + 8);
    if (head.length) {
      R.y += 2;
      for (const line of head) {
        put(R.p, line, RX, R.y, F.bold, v.menu ? 8.5 : 7, C.cat, v.menu ? 0 : 0.8);
        R.y += 11;
      }
      R.y += 4;
    }
    put(R.p, String(i + 1), RX, R.y - 2, F.title, 16, C.cat);
    lines.forEach((s, k) => put(R.p, s, RX + 26, R.y + k * 13, F.sans, 9.5, C.ink));
    R.y += Math.max(16, lines.length * 13);
    info.forEach((s) => {
      put(R.p, s, RX + 26, R.y, F.sans, 8, C.mute);
      R.y += 10.5;
    });
    R.y += 3;
    rule(R.p, RX, R.y, RW, 0.4, C.line);
    R.y += 5;
  });

  // --- Under the two columns: notes, variations, where the recipe comes from
  const end = { p: Math.max(L.p, R.p), y: 0 };
  end.y = Math.max(L.p === end.p ? L.y : 0, R.p === end.p ? R.y : 0) + 10;
  const box = (title, items, tinted) => {
    if (!items?.length) return;
    const body = items.map((t) => wrap(t, F.sans, 9.5, W - 2 * M - 24));
    const height = 12 + 17 + body.reduce((sum, lines) => sum + lines.length * 13 + 3, 0) + 6;
    need(end, Math.min(height, BOTTOM - M - 8));
    page(end.p).drawRectangle({ x: M, y: H - end.y - height, width: W - 2 * M, height, ...(tinted ? { color: C.blank } : { borderColor: C.ink, borderWidth: 0.75 }) });
    let y = end.y + 11;
    put(end.p, safe(title, F.title), M + 12, y, F.title, 11.5, C.ink);
    y += 17;
    for (const lines of body) {
      lines.forEach((s, i) => put(end.p, s, M + 12, y + i * 13, F.sans, 9.5, C.ink));
      y += lines.length * 13 + 3;
    }
    end.y += height + 10;
  };
  box("Notes et astuces", v.notes, true);
  box("Variantes", v.variantes, false);
  if (v.pied) {
    need(end, 26);
    rule(end.p, M, end.y, W - 2 * M, 0.4, C.line);
    end.y += 7;
    para(end, v.pied, M, W - 2 * M, F.sans, 7.5, C.mute);
  }

  // --- Foot of every page
  pages.forEach((pg, i) => {
    const s = safe(`${v.site?.[0] || ""}  ·  ${v.titre}${pages.length > 1 ? `  ·  ${i + 1}/${pages.length}` : ""}`, F.sans);
    const fit = width(s, F.sans, 7.5) > W - 2 * M ? safe(`${v.site?.[0] || ""}  ·  ${i + 1}/${pages.length}`, F.sans) : s;
    pg.drawText(fit, { x: (W - width(fit, F.sans, 7.5)) / 2, y: 24, font: F.sans, size: 7.5, color: C.mute });
  });
  return doc.save();
}

// A photo of the notebook (WebP) as a JPEG cut to 4:3: the only kinds a PDF can hold are JPEG and PNG
async function photoJpeg(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const ratio = 4 / 3;
  const sw = Math.min(img.naturalWidth, img.naturalHeight * ratio), sh = sw / ratio;
  const canvas = document.createElement("canvas");
  canvas.width = 660;
  canvas.height = 495;
  canvas.getContext("2d").drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.86));
  return new Uint8Array(await blob.arrayBuffer());
}

// In a browser: fetch the library, the fonts and the photo, then draw. The library and the
// fonts sit beside this file (same address, kept for good by the browser).
export async function recipeFile(v, n) {
  const here = (name) => new URL(name, import.meta.url).href;
  const bytes = (name) => fetch(here(name)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(name))));
  // fontkit comes as a plain script: once loaded it is globalThis.fontkit
  const [lib, , title, serif, sans, bold, photo, logo] = await Promise.all([
    import(here("./pdf/pdf-lib.js")),
    import(here("./pdf/fontkit.js")),
    bytes("./pdf/fraunces-600.ttf"),
    bytes("./pdf/fraunces-400.ttf"),
    bytes("./pdf/figtree-400.ttf"),
    bytes("./pdf/figtree-700.ttf"),
    v.photo ? photoJpeg("/photos/" + String(v.photo).replace(/^\/?photos\//, "")).catch(() => null) : null,
    fetch("/assets/branding/logo-typographique.svg?v=2").then((r) => r.text()).catch(() => ""),
  ]);
  const wordmark = (logo.match(/ d="([^"]+)"/) || [])[1];
  const pdf = await makePdf({ ...v, n }, { lib, fontkit: globalThis.fontkit, fonts: { title, serif, sans, bold }, photo, wordmark });
  const name = (v.titres?.length > 1 ? `Menu de ${v.titres.length} plats` : v.titre).replace(/[\\/:*?"<>|]+/g, " ").slice(0, 80).trim();
  return new File([pdf], `${name}.pdf`, { type: "application/pdf" });
}
