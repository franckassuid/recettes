// Motion of the Laulau Kikitchen brand. The drawings and the keyframes come from the
// brand's animation kit (site/animations.css is its stylesheet, unchanged); this file holds
// its drawings, cut into the pieces every component shares, and says how the notebook
// puts them together. Used by the pages (browser) and by the build (splash, password page).

// The fork and the spoon holding a heart: paths named lk-fork, lk-spoon, lk-arms, lk-heart
export const mark = "<svg class=\"lk-mark\" viewBox=\"0 0 130 130\" aria-hidden=\"true\" focusable=\"false\"><path class=\"lk-fork\" fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M 51.32 84.60 C 49.57 83.96 47.20 82.25 46.05 80.79 C 44.73 79.11 41.94 77.54 38.49 76.54 C 28.42 73.61 24.56 67.60 19.98 47.69 C 18.22 40.04 17.99 37.61 18.93 36.69 C 20.58 35.06 22.38 37.64 24.98 45.40 C 27.65 53.35 28.58 54.82 30.05 53.35 C 30.89 52.51 30.39 49.96 28.14 43.41 C 25.84 36.75 25.37 34.26 26.21 33.24 C 27.84 31.28 29.21 33.12 32.53 41.76 C 35.40 49.22 37.31 51.92 38.44 50.10 C 38.78 49.55 37.48 45.20 35.55 40.42 C 33.62 35.64 32.29 31.34 32.58 30.87 C 34.04 28.51 36.19 30.76 39.89 38.50 C 42.12 43.18 44.41 47.00 44.97 47.00 C 46.61 47.00 46.21 45.16 42.80 36.82 C 40.31 30.72 39.87 28.73 40.81 27.79 C 42.50 26.10 43.79 27.66 50.03 38.98 C 59.02 55.30 59.97 60.95 55.30 70.46 C 52.64 75.89 52.62 76.02 54.21 80.98 C 55.09 83.74 55.52 85.95 55.16 85.88 C 54.80 85.82 53.07 85.24 51.32 84.60 Z  M 47.61 64.47 C 49.83 61.08 48.58 60.11 45.60 62.91 C 44.28 64.15 42.37 65.07 41.35 64.96 C 38.23 64.64 37.43 64.99 39.00 66.00 C 41.86 67.85 45.87 67.13 47.61 64.47 Z  M 35.29 61.75 C 38.33 60.34 38.72 59.21 36.46 58.35 C 34.95 57.77 31.00 60.52 31.00 62.15 C 31.00 63.32 32.14 63.21 35.29 61.75 Z  M 47.52 56.97 C 47.87 56.41 48.90 56.07 49.83 56.22 C 52.10 56.60 51.98 53.62 49.70 53.18 C 47.58 52.77 45.00 54.66 45.00 56.62 C 45.00 58.23 46.60 58.46 47.52 56.97 Z \"/><path class=\"lk-spoon\" fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M 71.01 85.08 C 71.02 84.76 71.70 82.58 72.52 80.22 C 73.95 76.10 73.91 75.76 71.30 70.72 C 65.85 60.20 68.50 48.33 78.31 39.29 C 85.30 32.84 92.66 31.44 99.50 35.27 C 108.23 40.15 110.18 51.40 104.29 62.92 C 100.89 69.56 94.94 74.38 87.43 76.56 C 83.50 77.71 81.29 79.07 79.46 81.46 C 77.87 83.55 75.82 84.95 73.96 85.22 C 72.33 85.46 71.01 85.39 71.01 85.08 Z  M 87.80 65.80 C 89.83 63.77 89.15 63.10 85.60 63.68 C 82.83 64.13 81.98 63.84 81.06 62.12 C 79.64 59.47 78.00 59.37 78.00 61.94 C 78.00 65.76 85.06 68.54 87.80 65.80 Z  M 98.00 60.83 C 98.00 59.00 94.87 56.00 92.97 56.00 C 90.85 56.00 88.50 58.58 89.86 59.41 C 90.39 59.74 91.48 59.75 92.28 59.45 C 93.09 59.14 94.01 59.58 94.34 60.44 C 95.03 62.25 98.00 62.56 98.00 60.83 Z  M 82.37 53.22 C 80.88 50.87 75.64 50.92 75.18 53.29 C 74.90 54.74 75.31 54.96 77.28 54.46 C 79.06 54.02 79.91 54.33 80.40 55.59 C 80.92 56.94 81.33 57.07 82.26 56.14 C 83.14 55.26 83.16 54.48 82.37 53.22 Z \"/><path class=\"lk-arms\" fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M 53.54 101.71 C 52.08 97.70 50.76 93.54 50.61 92.46 C 50.41 90.99 48.31 89.79 42.17 87.64 C 36.79 85.75 34.00 84.26 34.00 83.26 C 34.00 82.07 34.79 81.87 37.61 82.32 C 42.88 83.18 57.87 88.81 61.09 91.14 C 62.35 92.05 63.29 91.85 65.59 90.19 C 67.19 89.03 71.65 87.20 75.50 86.13 C 79.35 85.05 84.30 83.50 86.50 82.68 C 90.73 81.10 92.00 81.28 92.00 83.45 C 92.00 84.97 92.75 84.64 75.65 90.62 C 62.97 95.06 62.71 95.10 58.87 93.56 C 53.68 91.49 50.50 91.55 54.50 93.66 C 56.15 94.52 58.92 96.58 60.66 98.22 L 63.81 101.21 L 65.56 98.56 C 67.23 96.00 71.76 93.00 73.94 93.00 C 75.04 93.00 70.75 105.40 68.86 107.67 C 68.17 108.50 65.56 109.00 61.98 109.00 L 56.20 109.00 L 53.54 101.71 Z \"/><path class=\"lk-heart\" fill=\"currentColor\" fill-rule=\"evenodd\" d=\"M 58.61 36.02 C 54.51 31.63 53.92 30.48 54.19 27.33 C 54.62 22.32 57.08 20.92 60.71 23.63 L 63.48 25.70 L 66.28 23.63 C 68.44 22.04 69.47 21.81 70.79 22.63 C 74.72 25.10 73.12 31.52 67.11 37.39 L 63.34 41.07 L 58.61 36.02 Z\"/></svg>";

// "Laulau Kikitchen", drawn: the kit's logo-typographique.svg, the very path its components
// carry inline. As a file it is fetched once instead of travelling inside every page.
// Decorative here: the page says the name in text.
// ?v=2: browsers keep the logo files for a day and more. The number goes up when the file
// changes (the lettering became "Kikitchen"), so that nobody keeps seeing the old one.
export const wordmark = `<img class="lk-wordmark" src="/assets/branding/logo-typographique.svg?v=2" alt="" width="350" height="177">`;

// "Les amoureux": the fork and the spoon lean towards each other, the heart beats.
// The opening screen of the notebook, and "Générer mon mix".
export const duo = `<div class="lk-motion lk-stack"><div class="lk-duo">${mark}</div>${wordmark}</div>`;
// The same two, alone and small: empty lists, a recipe without a photo.
export const duoSeul = `<span class="lk-motion"><span class="lk-duo">${mark}</span></span>`;

// "Bon appétit !": the two appear, then the name. Password page, end of the cooking mode.
export const reveal = `<div class="lk-motion lk-stack lk-reveal">${mark}${wordmark}</div>`;

// "Le tour de cuisine": a ring around the two. On a timer the ring is the time left.
export const ring = `<span class="lk-motion"><span class="lk-ring-loader"><svg class="lk-ring" viewBox="0 0 120 120" aria-hidden="true"><circle class="lk-ring-track" cx="60" cy="60" r="52" stroke-width="4" fill="none"/><circle class="lk-ring-active" cx="60" cy="60" r="52" pathLength="100" stroke-width="4" fill="none"/></svg>${mark}</span></span>`;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// A small bounce, once: a timer starts, the counter of my list goes up.
export function pop(el) {
  if (!el || calm()) return;
  el.classList.remove("lk-pop-once");
  void el.offsetWidth; // restart on a quick second tap
  el.classList.add("lk-pop-once");
  el.addEventListener("animationend", () => el.classList.remove("lk-pop-once"), { once: true });
}

// "Un coup de cœur": a button pops and throws four sparks when a dish joins the list.
export function celebrate(button) {
  if (calm()) return;
  if (!button.querySelector(".lk-particle")) button.insertAdjacentHTML("beforeend", '<span class="lk-particle"></span>'.repeat(4));
  button.classList.remove("is-celebrating");
  void button.offsetWidth;
  button.classList.add("is-celebrating");
  button.addEventListener("animationend", (ev) => ev.animationName === "lk-pop" && button.classList.remove("is-celebrating"), { once: true });
}
