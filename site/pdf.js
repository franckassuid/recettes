// The PDF of a recipe, of a menu or of the shopping list, made in the browser at the moment it
// is shared: nothing is sent anywhere to build it, and the page does not carry it. Loaded on
// demand (the library weighs more than the whole notebook), from wirePdf() in app.js.
//
// makePdf(view, env) and makeListPdf(list, env) draw; recipeFile(view, portions) and
// listFile(list) fetch what they need in a browser.
import { qtyText, nameText, portionsText } from "./quantites.js";
import { mark } from "./animations.js";
import { PICTO, prepItem, prepText } from "./fiche.js";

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
    .replace(/\s*→\s*/g, ", jusqu’à ")
    .replace(/[\r\n\t]+/g, " ");

// What every PDF of the notebook starts with: the document, its fonts, and the few gestures the
// pages are drawn with. open() returns them; head() draws the top of the first page and foot()
// the bottom of all of them.
async function open(env, v) {
  const { lib, fontkit, fonts, wordmark } = env;
  const { PDFDocument, rgb, setCharacterSpacing, setLineJoin, LineJoinStyle, LineCapStyle } = lib;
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
  const hex = (c, fallback) => col(/^#[0-9a-f]{6}$/i.test(c || "") ? c : fallback);
  const C = { ink: col(INK), soft: col(SOFT), mute: col(MUTE), brand: col(BRAND), line: col(LINE), blank: col(BLANK), cat: hex(v.couleur, INK), white: rgb(1, 1, 1) };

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
  // A pictogram of the page (site/fiche.js), `size` points wide, its top left corner at x, y
  const icon = (p, name, x, y, size, color) => {
    const pg = page(p);
    pg.pushOperators(setLineJoin(LineJoinStyle.Round));
    pg.drawSvgPath(PICTO[name] || PICTO.sortir, { x, y: H - y, scale: size / 20, borderColor: color, borderWidth: 1.7, borderLineCap: LineCapStyle.Round });
  };
  // The mark of a dish in a menu: a disc of its colour, its letter in white
  const DOT = 10.5;
  const dishDot = (p, plat, x, y) => {
    const code = safe(plat.code, F.bold);
    page(p).drawCircle({ x: x + DOT / 2, y: H - y - DOT / 2, size: DOT / 2, color: hex(plat.couleur, INK) });
    put(p, code, x + (DOT - width(code, F.bold, 5.6)) / 2, y + 2.9, F.bold, 5.6, C.white);
  };

  // Head of the first page: the two of the logo, the name of the notebook, a rule
  const head = () => {
    const cur = { p: 0, y: M - 8 };
    page(0);
    for (const d of [...mark.matchAll(/class="lk-(\w+)"[^>]*? d="([^"]+)"/g)].map((m) => m[2])) {
      // The first outline is the shape; the others are its eyes and its smile, cut out
      d.split(/(?=M )/).forEach((sub, i) => page(0).drawSvgPath(sub, { x: M - 3, y: H - cur.y + 2, scale: 0.22, color: i ? C.white : C.brand }));
    }
    // The name as the logo draws it (the lettering of the brand kit); in plain letters if it is missing
    if (wordmark) page(0).drawSvgPath(wordmark, { x: M + 24, y: H - cur.y + 2 + 155 * 0.142, scale: 0.142, color: C.brand });
    else put(0, safe(v.site?.[0] || "", F.title), M + 27, cur.y + 6, F.title, 12.5, C.brand);
    const sub = safe(v.site?.[1] || "", F.bold).toUpperCase();
    put(0, sub, W - M - width(sub, F.bold, 7, 0.9), cur.y + 10, F.bold, 7, C.mute, 0.9);
    cur.y += 26;
    rule(0, M, cur.y, W - 2 * M, 2.2, C.brand);
    cur.y += 16;
    return cur;
  };
  // Foot of every page
  const foot = () =>
    pages.forEach((pg, i) => {
      const s = safe(`${v.site?.[0] || ""}  ·  ${v.titre}${pages.length > 1 ? `  ·  ${i + 1}/${pages.length}` : ""}`, F.sans);
      const fit = width(s, F.sans, 7.5) > W - 2 * M ? safe(`${v.site?.[0] || ""}  ·  ${i + 1}/${pages.length}`, F.sans) : s;
      pg.drawText(fit, { x: (W - width(fit, F.sans, 7.5)) / 2, y: 24, font: F.sans, size: 7.5, color: C.mute });
    });
  return { doc, F, C, hex, safe, page, pages, width, put, rule, wrap, need, para, caps, icon, dishDot, DOT, head, foot };
}

export async function makePdf(v, env) {
  const { photo } = env;
  const { doc, F, C, hex, safe, page, width, put, rule, wrap, need, para, caps, icon, dishDot, DOT, head, foot } = await open(env, v);
  const cur = head();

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
    // The dishes of the menu, each with its mark: the key to the marks used below
    let tx = M;
    for (const t of v.tags) {
      const plat = v.plats?.[t.plat];
      const text = safe(t.texte + (t.detail ? " (" + t.detail + ")" : ""), F.sans);
      const w = (plat ? DOT + 4 : 0) + width(text, F.sans, 9);
      if (tx > M && tx + w > W - M) {
        tx = M;
        cur.y += 14;
      }
      if (plat) dishDot(0, plat, tx, cur.y - 0.5);
      put(0, text, tx + (plat ? DOT + 4 : 0), cur.y, F.sans, 9, C.soft);
      tx += w + 16;
    }
    cur.y += 20;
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
      const plat = v.plats?.[g.plat];
      const shift = plat ? DOT + 4 : 0;
      if (plat) dishDot(L.p, plat, LX, L.y - 2);
      for (const line of wrap(g.titre.toUpperCase(), F.bold, 7, LW - shift, 0.8)) {
        put(L.p, line, LX + shift, L.y, F.bold, 7, plat ? hex(plat.couleur, INK) : C.cat, 0.8);
        L.y += 10;
      }
      L.y += plat ? 4 : 2;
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
    const preps = v.mise_en_place.map(prepItem);
    const items = v.mise_en_place.map((t, i) => wrap(prepText(t), F.sans, 9.5, RW - 20 - 14 - 13 - preps[i].plats.length * (DOT + 2)));
    const hint = v.menu ? 0 : 13;
    const height = 12 + 16 + hint + items.reduce((sum, lines) => sum + lines.length * 12.5 + 3, 0) + 6;
    need(R, Math.min(height, BOTTOM - M - 8));
    page(R.p).drawRectangle({ x: RX, y: H - R.y - height, width: RW, height, borderColor: C.cat, borderWidth: 0.75 });
    let y = R.y + 10;
    put(R.p, "Avant de commencer", RX + 10, y, F.title, 11.5, C.ink);
    y += 16;
    if (hint) put(R.p, safe("À sortir, peser et couper avant d’allumer le feu.", F.sans), RX + 10, y, F.sans, 8.5, C.mute);
    y += hint;
    items.forEach((lines, n) => {
      page(R.p).drawRectangle({ x: RX + 10, y: H - y - 8.2, width: 6.5, height: 6.5, borderColor: C.ink, borderWidth: 0.6 });
      icon(R.p, preps[n].picto, RX + 22, y + 0.2, 8.5, C.mute);
      lines.forEach((s, i) => put(R.p, s, RX + 37, y + i * 12.5, F.sans, 9.5, C.ink));
      preps[n].plats.forEach((d, k, all) => v.plats?.[d] && dishDot(R.p, v.plats[d], RX + RW - 10 - (all.length - k) * (DOT + 2) + 2, y - 0.8));
      y += lines.length * 12.5 + 3;
    });
    R.y += height + 14;
  }
  h2(R, "Préparation", RX);
  if (factor !== 1) {
    para(R, `Les quantités citées dans les étapes restent celles de la recette de base (${portionsText(v.portions, v.portions.nombre)}).`, RX, RW, F.sans, 8.5, C.mute);
    R.y += 4;
  }
  // A row of small signs: [{ picto, texte, plats }], one after the other, on as many lines as needed
  const signs = (c, list, x, max, draw = true) => {
    let sx = x, rows = 1;
    for (const m of list) {
      const text = m.texte ? safe(m.texte, F.sans) : "";
      const w = (m.picto ? 10 : 0) + width(text, F.sans, 8) + (m.plats?.length ? 3 + m.plats.length * (DOT + 2) : 0);
      if (sx > x && sx + w > x + max) {
        sx = x;
        rows++;
        if (draw) c.y += 12;
      }
      if (draw) {
        let at = sx;
        if (m.picto) icon(c.p, m.picto, at, c.y + 0.6, 7.5, C.mute), (at += 10);
        put(c.p, text, at, c.y, F.sans, 8, C.mute);
        at += width(text, F.sans, 8) + 3;
        for (const d of m.plats || []) v.plats?.[d] && (dishDot(c.p, v.plats[d], at, c.y - 1.6), (at += DOT + 2));
      }
      sx += w + 12;
    }
    if (draw) c.y += 12;
    return rows;
  };
  if (v.legende?.length) {
    need(R, 14);
    signs(R, v.legende, RX, RW);
    R.y += 3;
  }
  let section = "";
  v.etapes.forEach((e, i) => {
    const plat = v.plats?.[e.plat];
    const tint = plat ? hex(plat.couleur, INK) : C.cat;
    const lines = wrap(e.texte, F.sans, 9.5, RW - 26);
    const marks = e.chips?.length ? signs(R, e.chips, RX + 26, RW - 26, false) : 0;
    // In a menu the head is the time and the mark of the dish; its name is at the top of the page
    const words = e.heure ? (plat ? e.sous : e.nom) || "" : e.section || "";
    const head = e.section && e.section !== section ? (e.heure ? [words] : wrap(v.menu ? words : words.toUpperCase(), F.bold, v.menu ? 8.5 : 7, RW, v.menu ? 0 : 0.8)) : [];
    section = e.section;
    need(R, head.length * 11 + (head.length ? 6 : 0) + Math.max(18, lines.length * 13) + marks * 12 + 8);
    if (head.length) {
      R.y += 2;
      if (e.heure) {
        const time = safe(e.heure, F.bold);
        put(R.p, time, RX, R.y, F.bold, 8.5, C.ink);
        let hx = RX + width(time, F.bold, 8.5) + 5;
        if (plat) dishDot(R.p, plat, hx, R.y - 1.4), (hx += DOT + 4);
        put(R.p, safe(words, F.bold), hx, R.y, F.bold, 8.5, tint);
        R.y += 11;
      } else
        for (const line of head) {
          put(R.p, line, RX, R.y, F.bold, v.menu ? 8.5 : 7, C.cat, v.menu ? 0 : 0.8);
          R.y += 11;
        }
      R.y += 4;
    }
    put(R.p, String(i + 1), RX, R.y - 2, F.title, 16, tint);
    lines.forEach((s, k) => put(R.p, s, RX + 26, R.y + k * 13, F.sans, 9.5, C.ink));
    R.y += Math.max(16, lines.length * 13);
    if (marks) signs(R, e.chips, RX + 26, RW - 26);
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
    // The last, small lines may use the few points left above the foot: they must not open a
    // page for themselves
    const lines = wrap(v.pied, F.sans, 7.5, W - 2 * M);
    need(end, lines.length * 10.2 - 1);
    rule(end.p, M, end.y, W - 2 * M, 0.4, C.line);
    end.y += 7;
    lines.forEach((line, k) => put(end.p, line, M, end.y + k * 10.2, F.sans, 7.5, C.mute));
  }

  foot();
  return doc.save();
}

// The shopping list: what is left to take, aisle by aisle, on two columns, with a box to tick.
// v: { site, titre, pour, rayons: [{ titre, items: [{ nom, qty, de }] }], panier }
export async function makeListPdf(v, env) {
  const { doc, F, C, safe, page, width, put, rule, wrap, para, caps, head, foot } = await open(env, v);
  const cur = head();
  para(cur, v.titre, M, W - 2 * M, F.title, 27, C.ink, 29);
  cur.y += 3;
  if (v.pour) para(cur, v.pour, M, W - 2 * M, F.serif, 11.5, C.soft, 15);
  if (v.panier) para(cur, `Sans ce qui est déjà dans le panier (${v.panier}).`, M, W - 2 * M, F.sans, 8.5, C.mute);
  cur.y += 8;
  rule(0, M, cur.y, W - 2 * M, 1.2, C.ink);
  cur.y += 14;

  // Two columns: down the first, then the second, then the next page
  const GAP = 26, CW = (W - 2 * M - GAP) / 2;
  const c = { p: 0, col: 0, y: cur.y, top: cur.y };
  const need = (h) => {
    if (c.y + h <= BOTTOM) return;
    if (c.col === 0) c.col = 1;
    else (c.p += 1), (c.col = 0), (c.top = M + 8);
    c.y = c.top;
    page(c.p);
  };
  // A list that fits on one page is cut in two columns of about the same height
  const measure = (it) => {
    const qty = wrap(it.qty || "", F.bold, 9.5, 92);
    const qw = Math.max(0, ...qty.map((s) => width(s, F.bold, 9.5)));
    const name = wrap(it.nom, F.bold, 10, CW - 18 - qw - 8);
    const from = it.de ? wrap(it.de, F.sans, 7.5, CW - 18 - qw - 8) : [];
    return { qty, name, from, h: Math.max(name.length * 12.5 + from.length * 9.5, qty.length * 12.5) + 5 };
  };
  const tall = (r) => 7.5 * 1.7 + 4 + r.items.reduce((sum, it) => sum + measure(it).h + 4, 0) + 12;
  const total = v.rayons.reduce((sum, r) => sum + tall(r), 0);
  const half = total <= 2 * (BOTTOM - c.top) - 60 ? total / 2 : Infinity;
  for (const r of v.rayons) {
    if (c.col === 0 && c.p === 0 && c.y > c.top && c.y - c.top + tall(r) / 2 > half) (c.col = 1), (c.y = c.top);
    need(48); // the name of an aisle never stays alone at the foot of a column
    const x = M + c.col * (CW + GAP);
    const k = { p: c.p, y: c.y };
    caps(k, r.titre, x, C.ink, 7.5);
    const n = String(r.items.length);
    put(c.p, n, x + CW - width(n, F.sans, 7.5), c.y, F.sans, 7.5, C.mute);
    c.y = k.y - 2;
    rule(c.p, x, c.y, CW, 1.1, C.ink);
    c.y += 6;
    for (const it of r.items) {
      const { qty, name, from, h } = measure(it);
      need(h + 3);
      const ix = M + c.col * (CW + GAP);
      page(c.p).drawRectangle({ x: ix, y: H - c.y - 9, width: 7.5, height: 7.5, borderColor: C.ink, borderWidth: 0.6 });
      name.forEach((s, i) => put(c.p, s, ix + 18, c.y + i * 12.5, F.bold, 10, C.ink));
      from.forEach((s, i) => put(c.p, s, ix + 18, c.y + name.length * 12.5 + i * 9.5, F.sans, 7.5, C.mute));
      qty.forEach((s, i) => put(c.p, s, ix + CW - width(s, F.bold, 9.5), c.y + i * 12.5, F.bold, 9.5, C.ink));
      c.y += h;
      rule(c.p, ix, c.y, CW, 0.4, C.line);
      c.y += 4;
    }
    c.y += 12;
  }
  foot();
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
async function load(photoSrc) {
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
    photoSrc ? photoJpeg(photoSrc).catch(() => null) : null,
    fetch("/assets/branding/logo-typographique.svg?v=2").then((r) => r.text()).catch(() => ""),
  ]);
  return { lib, fontkit: globalThis.fontkit, fonts: { title, serif, sans, bold }, photo, wordmark: (logo.match(/ d="([^"]+)"/) || [])[1] };
}
const asFile = (pdf, name) => new File([pdf], `${name.replace(/[\\/:*?"<>|]+/g, " ").slice(0, 80).trim()}.pdf`, { type: "application/pdf" });

export async function recipeFile(v, n) {
  const env = await load(v.photo ? "/photos/" + String(v.photo).replace(/^\/?photos\//, "") : "");
  return asFile(await makePdf({ ...v, n }, env), v.titres?.length > 1 ? `Menu de ${v.titres.length} plats` : v.titre);
}
export async function listFile(v) {
  return asFile(await makeListPdf(v, await load("")), v.titre);
}
