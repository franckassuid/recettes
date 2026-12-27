# The drawings of the recipes: one picture per dish, in flat shapes and in the colours of the
# notebook, all built the same way (the dish seen from above on a striped cloth, two or three
# things beside it). `python3 illustrations/dessins.py` writes illustrations/<slug>.svg for
# every recipe below; illustrations/rendre.py turns them into photos/dessin-<slug>.webp.
#
# A new recipe: add a function named after its slug (dashes become underscores) and list it in
# DESSINS. Draw what the recipe really holds: read its ingredients first.
import math, pathlib, random

W, H = 1600, 1200
TAU = 2 * math.pi


class Art:
    """One picture. Shapes are added back to front."""

    def __init__(self, seed, stripe="#F3C98F"):
        random.seed(seed)
        self.out, self.ids, self.placed = [], 0, []
        self.add(f'<rect width="{W}" height="{H}" fill="#FBE3BC"/>')
        # a striped cloth under the dish
        self.add('<g transform="rotate(-9 800 600)"><rect x="-100" y="250" width="1900" height="760" fill="#FFF4E0"/>'
                 + "".join(f'<rect x="-100" y="{y}" width="1900" height="22" fill="{stripe}"/>' for y in (310, 366, 872, 928)) + "</g>")

    def add(self, s):
        self.out.append(s)

    def svg(self):
        return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">\n' + "\n".join(self.out) + "\n</svg>\n"

    # --- containers -------------------------------------------------------------------
    def shadow(self, cx, cy, rx, ry=None, dx=26, dy=38):
        self.add(f'<ellipse cx="{cx + dx}" cy="{cy + dy}" rx="{rx}" ry="{ry or rx}" fill="#652705" opacity=".16"/>')

    def bowl(self, cx, cy, r, outer, rim, inner, food):
        """A round dish seen from above: r is the radius of what is inside."""
        self.shadow(cx, cy, r + 96, r + 90)
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r + 88}" fill="{outer}"/><circle cx="{cx}" cy="{cy}" r="{r + 62}" fill="{rim}"/>'
                 f'<circle cx="{cx}" cy="{cy}" r="{r + 22}" fill="{inner}"/><circle cx="{cx}" cy="{cy}" r="{r}" fill="{food}"/>')

    def plate(self, cx, cy, r, colour="#FFFDF6", ring="#F1E2C6"):
        """A flat plate: r is its whole radius."""
        self.shadow(cx, cy, r + 6, r)
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{colour}"/><circle cx="{cx}" cy="{cy}" r="{r - 70}" fill="none" stroke="{ring}" stroke-width="10"/>')

    def inside(self, cx, cy, r):
        """Opens a group cut to a circle (what lies in a dish). Close it with end()."""
        self.ids += 1
        self.add(f'<clipPath id="c{self.ids}"><circle cx="{cx}" cy="{cy}" r="{r}"/></clipPath><g clip-path="url(#c{self.ids})">')

    def end(self):
        self.add("</g>")

    def ramekin(self, cx, cy, r, food, glint=None, rim="#FFFDF6"):
        self.add(f'<circle cx="{cx + 14}" cy="{cy + 18}" r="{r}" fill="#652705" opacity=".14"/><circle cx="{cx}" cy="{cy}" r="{r}" fill="{rim}"/><circle cx="{cx}" cy="{cy}" r="{r * .77:.0f}" fill="{food}"/>')
        if glint:
            self.add(f'<path d="M{cx - r * .42:.0f} {cy - r * .14:.0f}q{r * .27:.0f} {-r * .3:.0f} {r * .7:.0f} {-r * .14:.0f}" fill="none" stroke="{glint}" stroke-width="{r * .09:.0f}" stroke-linecap="round"/>')

    # --- textures and scattering --------------------------------------------------------
    def patches(self, cx, cy, r, n, colours, lo=50, hi=120, opacity=.85):
        for _ in range(n):
            a, d = random.uniform(0, TAU), random.uniform(0, r * .95)
            x, y = cx + d * math.cos(a), cy + d * math.sin(a)
            self.add(f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="{random.uniform(lo, hi):.0f}" ry="{random.uniform(lo * .6, hi * .6):.0f}" transform="rotate({random.uniform(0, 180):.0f} {x:.0f} {y:.0f})" fill="{random.choice(colours)}" opacity="{opacity}"/>')

    def grains(self, cx, cy, r, n, colours, lo=5, hi=10):
        s = []
        for _ in range(n):
            a, d = random.uniform(0, TAU), math.sqrt(random.uniform(0, 1)) * r
            s.append(f'<circle cx="{cx + d * math.cos(a):.0f}" cy="{cy + d * math.sin(a):.0f}" r="{random.uniform(lo, hi):.1f}" fill="{random.choice(colours)}"/>')
        self.add("".join(s))

    def spot(self, cx, cy, r, size, gap=10, tries=500):
        """A free place for something `size` wide inside a circle, away from what is already there."""
        for _ in range(tries):
            a, d = random.uniform(0, TAU), math.sqrt(random.uniform(0, 1)) * max(0, r - size - 14)
            x, y = cx + d * math.cos(a), cy + d * math.sin(a)
            if all(math.hypot(x - px, y - py) > size + ps + gap for px, py, ps in self.placed):
                self.placed.append((x, y, size))
                return x, y
        return None

    def at(self, x, y, rot, body, scale=1):
        self.add(f'<g transform="translate({x:.0f} {y:.0f}) rotate({rot:.0f}) scale({scale})">{body}</g>')

    # --- things -------------------------------------------------------------------------
    def leaf(self, x, y, rot, k=1, col="#7FA23A", vein="#557522"):
        self.at(x, y, rot, f'<path d="M0 0C28 -46 104 -52 150 0C104 52 28 46 0 0Z" fill="{col}"/>'
                f'<path d="M10 0H132M44 0l22 -22M44 0l22 22M82 0l20 -19M82 0l20 19" fill="none" stroke="{vein}" stroke-width="5" stroke-linecap="round"/>', k)

    def sprig(self, x=150, y=1060):
        self.add(f'<path d="M{x} {y} Q{x + 110} {y - 70} {x + 180} {y - 180}" fill="none" stroke="#557522" stroke-width="10" stroke-linecap="round"/>')
        self.leaf(x + 50, y - 30, -80, .8); self.leaf(x + 100, y - 75, 10, .85, "#93B548"); self.leaf(x + 140, y - 130, -110, .7); self.leaf(x + 175, y - 175, -30, .8, "#93B548")

    def spoon(self, x=1340, y=760, rot=34, wood="#D29A5B", hollow="#B97F42"):
        self.add(f'<g transform="rotate({rot} {x} {y})"><rect x="{x - 22}" y="{y - 200}" width="44" height="470" rx="22" fill="#652705" opacity=".14" transform="translate(14 16)"/>'
                 f'<rect x="{x - 22}" y="{y - 200}" width="44" height="470" rx="22" fill="{wood}"/><ellipse cx="{x}" cy="{y - 240}" rx="84" ry="112" fill="{wood}"/><ellipse cx="{x}" cy="{y - 246}" rx="58" ry="84" fill="{hollow}"/></g>')

    def chopsticks(self, x=1330, y=640, rot=24, col="#7A3F1F"):
        for dx in (-26, 26):
            self.add(f'<g transform="rotate({rot + dx * .12:.1f} {x} {y})"><rect x="{x + dx - 11 + 12}" y="{y - 420 + 14}" width="22" height="840" rx="11" fill="#652705" opacity=".14"/>'
                     f'<rect x="{x + dx - 11}" y="{y - 420}" width="22" height="840" rx="11" fill="{col}"/><rect x="{x + dx - 11}" y="{y - 420}" width="22" height="150" rx="11" fill="#C3301C"/></g>')

    def blob(self, n, rx, ry, jitter=.16):
        """An uneven rounded outline, as a path, around 0 0."""
        pts = [(rx * random.uniform(1 - jitter, 1 + jitter) * math.cos(i * TAU / n), ry * random.uniform(1 - jitter, 1 + jitter) * math.sin(i * TAU / n)) for i in range(n)]
        return "M" + " L".join(f"{x:.0f} {y:.0f}" for x, y in pts) + "Z"

    def chunk(self, x, y, rot, d, fill, edge=22, dark="#1B220F", extra=""):
        """A piece with soft corners (the outline is drawn thick, in the same colour) and its shadow."""
        self.at(x, y, rot, f'<path d="{d}" transform="translate(6 9)" fill="{dark}" opacity=".4" stroke="{dark}" stroke-width="{edge}" stroke-linejoin="round"/>'
                f'<path d="{d}" fill="{fill}" stroke="{fill}" stroke-width="{edge}" stroke-linejoin="round"/>{extra}')


# --- the dishes -------------------------------------------------------------------------

def pkaila():
    a = Art(7); cx, cy, r = 760, 610, 372
    a.bowl(cx, cy, r, "#B73508", "#DA4608", "#8F2A06", "#2F3B1C")
    a.inside(cx, cy, r)
    a.patches(cx, cy, r, 26, ["#263016", "#3A4A22", "#222B14", "#445627"])   # spinach cooked dark
    a.grains(cx, cy, r * .9, 16, ["#8C8A2E"], 7, 16)                            # glints of oil
    for _ in range(6):                                                           # beef
        s = a.spot(cx, cy, r, 78)
        if s: a.chunk(*s, random.uniform(0, 360), a.blob(7, 63, 50), "#7A3F1F", 26, extra='<path d="M-34 -8 q16 -14 34 -6 M-12 20 q22 -10 44 2" fill="none" stroke="#9A5A30" stroke-width="9" stroke-linecap="round"/>')
    for _ in range(22):                                                          # white beans
        s = a.spot(cx, cy, r, 40)
        if s: a.at(*s, random.uniform(0, 180), '<ellipse cx="4" cy="7" rx="42" ry="27" fill="#1B220F" opacity=".45"/><ellipse rx="42" ry="27" fill="#FFF1D2"/><ellipse cx="-10" cy="-8" rx="18" ry="7" fill="#FFFDF6"/><path d="M-12 14 q14 8 28 -2" fill="none" stroke="#E7CFA0" stroke-width="5" stroke-linecap="round"/>')
    a.end()
    a.leaf(cx - 40, cy - 30, -28, 1.05); a.leaf(cx - 30, cy - 20, 22, .95, "#93B548"); a.leaf(cx - 36, cy - 18, 96, .8)   # mint
    a.spoon(); a.ramekin(1352, 262, 150, "#C3301C", "#E0553A"); a.sprig()                                                    # harissa
    return a


def ramen_japonais():
    a = Art(11, "#E9B9A0"); cx, cy, r = 760, 610, 372
    a.bowl(cx, cy, r, "#1F4E5A", "#2C6B79", "#F6E7CC", "#D58A3C")
    a.inside(cx, cy, r)
    a.patches(cx, cy, r, 14, ["#C97B2E", "#DE9A4C", "#E2A55B"], 60, 140, .7)    # miso broth
    a.grains(cx, cy, r * .92, 22, ["#F0BE6E"], 6, 15)
    # noodles: a nest of wavy lines, bottom left
    for i in range(15):
        y = cy + 40 + i * 17; x0 = cx - 330 + abs(i - 7) * 14
        a.add(f'<path d="M{x0} {y} q45 {-26 if i % 2 else 26} 90 0 t90 0 t90 0 t90 0" fill="none" stroke="{"#F6DC8E" if i % 3 else "#EBC873"}" stroke-width="15" stroke-linecap="round"/>')
    # cabbage, carrot, pepper: sautéed strips, top right
    for _ in range(26):
        ang, d = random.uniform(-1.3, .5), random.uniform(60, 320)
        x, y = cx + d * math.cos(ang), cy + d * math.sin(ang)
        col = random.choice(["#C9DC8A", "#A9C766", "#E8823A", "#F09A4A", "#C3301C", "#DDE9A8"])
        a.at(x, y, random.uniform(0, 180), f'<path d="M-52 0q26 -22 52 0t52 0" fill="none" stroke="{col}" stroke-width="17" stroke-linecap="round"/>')
    # chicken: three slices, top left
    for dx, dy, rot in [(-235, -120, -52), (-150, -205, -34), (-45, -250, -14)]:
        a.chunk(cx + dx, cy + dy, rot, "M-62 -30C-20 -44 30 -44 66 -28L60 34C24 44 -24 44 -58 32Z", "#F0D9B0", 18, "#7A4A1C",
                '<path d="M-58 -30C-20 -44 30 -44 62 -28" fill="none" stroke="#B26A2A" stroke-width="15" stroke-linecap="round"/><path d="M-36 2q34 -10 70 0M-30 22q30 -8 58 0" fill="none" stroke="#D9BC8A" stroke-width="6" stroke-linecap="round"/>')
    # two halves of a marinated egg
    for dx, dy, rot in [(120, 110, 20), (245, 30, -35)]:
        a.at(cx + dx, cy + dy, rot, '<ellipse cx="6" cy="9" rx="86" ry="66" fill="#7A4A1C" opacity=".35"/><ellipse rx="86" ry="66" fill="#EBD3A2"/><ellipse rx="74" ry="55" fill="#FFF8EA"/><circle cx="-6" r="34" fill="#F39A1F"/><circle cx="-14" cy="-8" r="10" fill="#F9BE55"/>')
    a.end()
    a.chopsticks(); a.ramekin(1362, 1010, 120, "#3A2212", "#6A4A2E")           # soy sauce
    return a


def salade_de_poivrons():
    a = Art(23, "#EFC08A"); cx, cy, r = 760, 610, 455
    a.plate(cx, cy, r)
    a.inside(cx, cy, r - 86)
    a.add(f'<ellipse cx="{cx}" cy="{cy}" rx="330" ry="300" fill="#F4C44F" opacity=".35"/>')     # oil on the plate
    reds = ["#C3301C", "#D9482B", "#A82414", "#E05A3A"]
    for i in range(30):                                                         # strips of roasted pepper
        ang, d = random.uniform(0, TAU), random.uniform(0, 215)
        x, y = cx + d * math.cos(ang), cy + d * math.sin(ang)
        L, w, b = random.uniform(140, 200), random.uniform(30, 44), random.uniform(-60, 60)
        strip = f"M{-L:.0f} 0C{-L / 2:.0f} {-w + b:.0f} {L / 2:.0f} {-w + b:.0f} {L:.0f} 0C{L / 2:.0f} {w + b:.0f} {-L / 2:.0f} {w + b:.0f} {-L:.0f} 0Z"
        a.at(x, y, random.uniform(0, 180), f'<path d="{strip}" transform="translate(5 9)" fill="#7A1B0C" opacity=".28" stroke="#7A1B0C" stroke-width="20" stroke-linejoin="round"/><path d="{strip}" fill="{reds[i % 4]}" stroke="{reds[i % 4]}" stroke-width="20" stroke-linejoin="round"/>'
             f'<path d="M{-L * .6:.0f} {b * .55 - w * .3:.0f}Q0 {b - w * .55:.0f} {L * .6:.0f} {b * .55 - w * .3:.0f}" fill="none" stroke="#F0795A" stroke-width="7" stroke-linecap="round" opacity=".75"/>'
             f'<path d="M{-L * .5:.0f} {b * .6 + w * .25:.0f}Q0 {b + w * .5:.0f} {L * .5:.0f} {b * .6 + w * .25:.0f}" fill="none" stroke="#8F1E10" stroke-width="5" stroke-linecap="round" opacity=".5"/>')
    for _ in range(7):                                                          # confit garlic
        ang, d = random.uniform(0, TAU), random.uniform(40, 250)
        a.at(cx + d * math.cos(ang), cy + d * math.sin(ang), random.uniform(0, 360), '<path d="M0 -34C26 -14 30 22 0 36C-30 22 -26 -14 0 -34Z" transform="translate(4 6)" fill="#7A1B0C" opacity=".3"/><path d="M0 -34C26 -14 30 22 0 36C-30 22 -26 -14 0 -34Z" fill="#F3DDA6"/><path d="M-8 -12q-6 16 2 30" fill="none" stroke="#D9B978" stroke-width="5" stroke-linecap="round"/>')
    a.grains(cx, cy, 280, 70, ["#7A3F1F", "#B5651D", "#5E7A24"], 3, 6)          # cumin, paprika, coriander
    a.end()
    # a whole pepper and a head of garlic beside the plate
    a.add('<g transform="translate(1385 300) rotate(18)"><path d="M-95 -60C-120 40 -80 150 -20 160C0 164 0 164 20 160C80 150 120 40 95 -60C60 -100 -60 -100 -95 -60Z" transform="translate(14 18)" fill="#652705" opacity=".14"/>'
          '<path d="M-95 -60C-120 40 -80 150 -20 160C0 164 0 164 20 160C80 150 120 40 95 -60C60 -100 -60 -100 -95 -60Z" fill="#C3301C"/><path d="M0 -84C-8 0 -6 90 0 158" fill="none" stroke="#A82414" stroke-width="10"/><path d="M-52 -50C-66 10 -52 80 -30 120" fill="none" stroke="#E05A3A" stroke-width="14" stroke-linecap="round"/>'
          '<path d="M-34 -84C-20 -104 20 -104 34 -84L20 -72H-20Z" fill="#557522"/><path d="M0 -96q10 -34 34 -44" fill="none" stroke="#557522" stroke-width="20" stroke-linecap="round"/></g>')
    a.add('<g transform="translate(1340 930)"><ellipse cx="12" cy="16" rx="96" ry="88" fill="#652705" opacity=".14"/><path d="M0 -100C70 -60 110 30 60 80C30 100 -30 100 -60 80C-110 30 -70 -60 0 -100Z" fill="#FBF0D8"/>'
          '<path d="M0 -96C-20 -30 -20 40 -8 92M0 -96C22 -30 24 40 12 92M0 -96C-56 -40 -74 20 -52 76M0 -96C56 -40 74 20 52 76" fill="none" stroke="#E2CFA4" stroke-width="6" stroke-linecap="round"/><path d="M0 -100q-6 -26 8 -44" fill="none" stroke="#D9C08C" stroke-width="14" stroke-linecap="round"/></g>')
    return a


def semoule_moyenne():
    a = Art(31); cx, cy, r = 760, 610, 372
    a.bowl(cx, cy, r, "#2F6F7A", "#3F8794", "#F6E7CC", "#EFC75E")
    a.inside(cx, cy, r)
    a.patches(cx, cy, r, 16, ["#E8BA4C", "#F4D377", "#F7DC8C"], 70, 150, .6)
    a.grains(cx, cy, r, 2600, ["#F9E3A0", "#F2CF6E", "#E3B347", "#FFF0C2", "#D9A53A"], 5, 9)   # the grains
    a.end()
    # a fork to separate the grains
    a.add('<g transform="rotate(32 1350 700)"><g transform="translate(14 16)" fill="#652705" opacity=".14"><rect x="1332" y="640" width="36" height="430" rx="18"/><rect x="1290" y="480" width="120" height="190" rx="30"/></g>'
          '<rect x="1332" y="640" width="36" height="430" rx="18" fill="#C9CED2"/><path d="M1290 500v120q0 50 60 50t60 -50v-120" fill="#C9CED2"/>'
          + "".join(f'<rect x="{x}" y="330" width="22" height="210" rx="11" fill="#C9CED2"/>' for x in (1290, 1323, 1355, 1388)) + '<rect x="1340" y="700" width="10" height="330" rx="5" fill="#E4E8EB"/></g>')
    a.ramekin(1352, 262, 150, "#EFC75E")                                        # dry semolina
    a.inside(1352, 262, 114); a.grains(1352, 262, 114, 260, ["#F9E3A0", "#E3B347", "#FFF0C2"], 4, 7); a.end()
    return a


def couscous_au_beurre():
    a = Art(37, "#E9B9A0"); cx, cy, r = 760, 610, 372
    a.bowl(cx, cy, r, "#8E2C5A", "#A84674", "#F6E7CC", "#F6E3AE")
    a.inside(cx, cy, r)
    a.patches(cx, cy, r, 16, ["#F1D892", "#FBEDC4", "#FFF4D6"], 70, 150, .6)
    a.grains(cx, cy, r, 3200, ["#FFF4D6", "#F8E4AC", "#EFD387", "#FFFBEA", "#E8C673"], 4, 7)   # fine semolina
    for _ in range(34):                                                         # golden raisins
        s = a.spot(cx, cy, r, 24, 14)
        if s: a.at(*s, random.uniform(0, 180), '<ellipse cx="3" cy="5" rx="27" ry="18" fill="#7A4A1C" opacity=".3"/><ellipse rx="27" ry="18" fill="#D99A2B"/><path d="M-14 -4q12 -8 26 -2M-10 8q10 4 20 0" fill="none" stroke="#B5761A" stroke-width="4" stroke-linecap="round"/><ellipse cx="-8" cy="-8" rx="8" ry="3" fill="#F2C766"/>')
    a.end()
    a.grains(cx - 60, cy - 40, 150, 70, ["#FFFFFF"], 3, 6)                      # a little sugar on top
    # a glass of buttermilk, seen from above, and a small bowl of sugar
    a.add('<circle cx="1366" cy="280" r="150" fill="#652705" opacity=".14"/><circle cx="1352" cy="262" r="150" fill="#DCEBEE"/><circle cx="1352" cy="262" r="128" fill="#FFFFFF"/><circle cx="1352" cy="262" r="112" fill="#FBF7EC"/>'
          '<path d="M1290 222q44 -44 110 -22" fill="none" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round"/>')
    a.ramekin(1352, 1000, 120, "#FFFFFF"); a.inside(1352, 1000, 92); a.grains(1352, 1000, 92, 220, ["#F3EEE2", "#FFFFFF", "#E9E2D0"], 4, 7); a.end()
    a.spoon(1330, 700, 30)
    return a


def mousse_au_chocolat():
    a = Art(41, "#E9B9A0"); cx, cy, r = 760, 610, 372
    a.bowl(cx, cy, r, "#F1E2C6", "#FFFDF6", "#E7D5B4", "#4A2412")
    a.inside(cx, cy, r)
    a.patches(cx, cy, r, 18, ["#3B1B0C", "#5A2D17", "#44200F"], 70, 150, .8)
    for i in range(7):                                                          # the swirls left by the spatula
        rr = 60 + i * 44
        a.add(f'<path d="M{cx - rr} {cy + 20}A{rr} {rr * .86:.0f} 0 0 1 {cx + rr * .9:.0f} {cy - rr * .35:.0f}" fill="none" stroke="#6B3A1F" stroke-width="16" stroke-linecap="round" opacity=".8" transform="rotate({i * 47} {cx} {cy})"/>')
    for _ in range(46):                                                         # chopped hazelnuts and almonds
        s = a.spot(cx, cy, r * .82, 16, 8)
        if s: a.chunk(*s, random.uniform(0, 360), a.blob(5, 15, 11, .3), random.choice(["#D9A566", "#C58B4A", "#E8C08A", "#9A5A30"]), 9, "#1E0C04")
    a.end()
    # a bar of chocolate, a few whole nuts
    sq = "".join(f'<rect x="{-150 + i * 78}" y="{-112 + j * 78}" width="66" height="66" rx="10" fill="#5A2D17"/><rect x="{-142 + i * 78}" y="{-104 + j * 78}" width="50" height="50" rx="7" fill="none" stroke="#3B1B0C" stroke-width="5"/>' for i in range(4) for j in range(3))
    a.add(f'<g transform="translate(1350 290) rotate(16)"><rect x="-150" y="-112" width="322" height="244" rx="18" fill="#652705" opacity=".16"/><rect x="-162" y="-124" width="322" height="244" rx="18" fill="#3B1B0C"/>{sq}</g>')
    for x, y, rot in [(1260, 930, 20), (1390, 880, -30), (1340, 1020, 70)]:
        a.at(x, y, rot, '<path d="M0 -44C34 -26 38 26 0 46C-38 26 -34 -26 0 -44Z" transform="translate(6 8)" fill="#652705" opacity=".16"/><path d="M0 -44C34 -26 38 26 0 46C-38 26 -34 -26 0 -44Z" fill="#B5763A"/><path d="M-10 -24q-8 22 2 48M8 -26q10 22 2 50" fill="none" stroke="#8F5524" stroke-width="5" stroke-linecap="round"/>')
    for x, y in [(1175, 1030), (1450, 990)]:
        a.add(f'<circle cx="{x + 6}" cy="{y + 8}" r="40" fill="#652705" opacity=".16"/><circle cx="{x}" cy="{y}" r="40" fill="#9A5A30"/><circle cx="{x}" cy="{y - 6}" r="24" fill="#B9783A"/><circle cx="{x - 8}" cy="{y - 14}" r="8" fill="#D9A566"/>')
    return a


def makroud():
    a = Art(53); cx, cy, r = 760, 610, 455
    a.plate(cx, cy, r)
    diamond = "M-120 0L0 -62L120 0L0 62Z"
    marks = '<path d="M-60 0L0 -30L60 0L0 30ZM-60 0H60M0 -30V30" fill="none" stroke="#A85A1A" stroke-width="6" stroke-linejoin="round"/><path d="M-84 -10L-8 -48" fill="none" stroke="#F0B866" stroke-width="8" stroke-linecap="round"/>'
    spots = [(-175, -185, -24), (95, -215, 18), (250, -40, -40), (-255, 25, 32), (205, 175, 24), (-130, 215, -30), (50, 105, 8), (-10, -60, -12)]
    for dx, dy, rot in spots:                                                   # the pastries, piled loosely
        a.add('<g transform="translate(%d %d) scale(1.4) translate(%d %d)">' % (cx + dx, cy + dy, -(cx + dx), -(cy + dy)))
        a.chunk(cx + dx, cy + dy, rot, diamond, "#C9772B", 30, "#7A4A1C", f'<path d="{diamond}" fill="#D98C3A" transform="scale(.82)"/>{marks}')
        a.end()
    a.inside(cx, cy, r - 90)
    for i in range(4):                                                          # threads of honey
        a.add(f'<path d="M{cx - 330 + i * 30} {cy - 210 + i * 130}q150 60 300 -10t300 30" fill="none" stroke="#F2B83A" stroke-width="10" stroke-linecap="round" opacity=".85"/>')
    a.end()
    # half a lemon, two sticks of cinnamon
    seg = "".join(f'<path d="M0 0L{92 * math.cos(i * TAU / 8 + .2):.0f} {92 * math.sin(i * TAU / 8 + .2):.0f}" stroke="#FBF3C4" stroke-width="8"/>' for i in range(8))
    a.add(f'<g transform="translate(1352 270)"><circle cx="14" cy="18" r="132" fill="#652705" opacity=".14"/><circle r="132" fill="#F2C81E"/><circle r="112" fill="#FBF3C4"/><circle r="98" fill="#F7DC4A"/>{seg}<circle r="14" fill="#FBF3C4"/></g>')
    for dx, rot in [(0, 28), (70, 40)]:
        a.add(f'<g transform="translate({1300 + dx} 930) rotate({rot})"><rect x="-26" y="-190" width="56" height="390" rx="26" fill="#652705" opacity=".14" transform="translate(10 12)"/><rect x="-26" y="-190" width="56" height="390" rx="26" fill="#9A5A30"/>'
              '<path d="M-6 -176V184M12 -176V184" fill="none" stroke="#7A3F1F" stroke-width="7" stroke-linecap="round"/><path d="M-18 -170V170" fill="none" stroke="#B9783A" stroke-width="6" stroke-linecap="round"/></g>')
    return a


def cigares_aux_amandes():
    a = Art(59, "#E9B9A0"); cx, cy, r = 760, 610, 455
    a.plate(cx, cy, r)
    roll = ('<rect x="-164" y="-34" width="340" height="80" rx="38" fill="#7A4A1C" opacity=".3"/><rect x="-170" y="-40" width="340" height="80" rx="38" fill="#D9963F"/>'
            '<rect x="-150" y="-30" width="300" height="20" rx="10" fill="#EDB868"/><path d="M-110 -40q24 40 0 80M-20 -40q24 40 0 80M70 -40q24 40 0 80" fill="none" stroke="#B9742A" stroke-width="6"/>'
            '<ellipse cx="-160" rx="16" ry="34" fill="#B9742A"/><ellipse cx="160" rx="16" ry="34" fill="#B9742A"/>')
    for dx, dy, rot in [(-150, -210, -8), (130, -180, 12), (-200, -80, 6), (120, -60, -10), (-140, 50, -4), (160, 80, 14), (-60, 190, 8), (-20, -130, 40), (10, 0, -32)]:
        a.at(cx + dx, cy + dy, rot, roll)                                       # the rolls of brick pastry
    a.inside(cx, cy, r - 90)
    for i in range(4):                                                          # honey
        a.add(f'<path d="M{cx - 320 + i * 40} {cy - 200 + i * 120}q140 50 280 -10t280 30" fill="none" stroke="#F2B83A" stroke-width="10" stroke-linecap="round" opacity=".85"/>')
    a.end()
    almond = '<path d="M0 -44C34 -26 38 26 0 46C-38 26 -34 -26 0 -44Z" transform="translate(6 8)" fill="#652705" opacity=".16"/><path d="M0 -44C34 -26 38 26 0 46C-38 26 -34 -26 0 -44Z" fill="#B5763A"/><path d="M-10 -24q-8 22 2 48M8 -26q10 22 2 50" fill="none" stroke="#8F5524" stroke-width="5" stroke-linecap="round"/>'
    for x, y, rot in [(1250, 900, 20), (1380, 860, -30), (1330, 1000, 70), (1460, 960, 120), (1230, 1030, -60)]:
        a.at(x, y, rot, almond)
    a.ramekin(1352, 262, 150, "#E8A21E", "#F7CE6A")                             # a pot of honey
    return a


def crumble_sale_butternut():
    a = Art(61); x0, y0, w, h = 300, 260, 920, 700
    # a dish for the oven
    a.add(f'<rect x="{x0 - 50 + 26}" y="{y0 - 50 + 38}" width="{w + 100}" height="{h + 100}" rx="110" fill="#652705" opacity=".16"/>'
          f'<rect x="{x0 - 50}" y="{y0 - 50}" width="{w + 100}" height="{h + 100}" rx="110" fill="#FFFDF6"/><rect x="{x0 - 22}" y="{y0 - 22}" width="{w + 44}" height="{h + 44}" rx="86" fill="#E7D5B4"/>'
          f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="66" fill="#E58A2B"/>')
    a.ids += 1
    a.add(f'<clipPath id="c{a.ids}"><rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="66"/></clipPath><g clip-path="url(#c{a.ids})">')
    for _ in range(40):                                                         # butternut, in cubes
        x, y = random.uniform(x0, x0 + w), random.uniform(y0, y0 + h)
        a.chunk(x, y, random.uniform(0, 90), "M-34 -34H34V34H-34Z", random.choice(["#F09A3A", "#E07A1E", "#F4AC52"]), 18, "#8A4A10")
    for _ in range(26):                                                         # smoked bacon
        x, y = random.uniform(x0, x0 + w), random.uniform(y0, y0 + h)
        a.at(x, y, random.uniform(0, 180), '<rect x="-30" y="-12" width="60" height="24" rx="8" fill="#C4574A"/><rect x="-26" y="-3" width="52" height="7" rx="3" fill="#F2C2B4"/>')
    for _ in range(520):                                                        # the crumble, which leaves gaps
        x, y = random.uniform(x0 - 10, x0 + w + 10), random.uniform(y0 - 10, y0 + h + 10)
        if random.random() < .16: continue
        col = random.choice(["#E9C98A", "#DDB26A", "#F2DCA6", "#CF9E52", "#E3BE7C", "#C68E44"])
        a.at(x, y, random.uniform(0, 360), f'<path d="{a.blob(6, random.uniform(20, 40), random.uniform(16, 30), .28)}" fill="{col}" stroke="{col}" stroke-width="10" stroke-linejoin="round"/>')
    a.grains(x0 + w / 2, y0 + h / 2, 560, 160, ["#B5651D", "#A85A1A"], 3, 6)    # browned bits, Espelette pepper
    a.end()
    # half a butternut and a wedge of parmesan
    a.add('<g transform="translate(1425 395) rotate(22) scale(.86)"><path d="M-56 -210C-70 -90 -130 -20 -120 80C-110 170 110 170 120 80C130 -20 70 -90 56 -210C40 -240 -40 -240 -56 -210Z" transform="translate(14 18)" fill="#652705" opacity=".14"/>'
          '<path d="M-56 -210C-70 -90 -130 -20 -120 80C-110 170 110 170 120 80C130 -20 70 -90 56 -210C40 -240 -40 -240 -56 -210Z" fill="#E9B36A"/><path d="M-36 -196C-48 -90 -100 -20 -94 76C-86 140 86 140 94 76C100 -20 48 -90 36 -196C24 -214 -24 -214 -36 -196Z" fill="#F09A3A"/>'
          '<ellipse cy="74" rx="52" ry="46" fill="#F6C27A"/>' + "".join(f'<ellipse cx="{-26 + i % 3 * 26}" cy="{52 + i // 3 * 24}" rx="7" ry="11" fill="#FBF0D8"/>' for i in range(6)) + '</g>')
    a.add('<g transform="translate(1400 960) rotate(-12)"><path d="M-130 70L110 -80L140 70Z" transform="translate(12 16)" fill="#652705" opacity=".14" stroke="#652705" stroke-opacity=".14" stroke-width="24" stroke-linejoin="round"/>'
          '<path d="M-130 70L110 -80L140 70Z" fill="#F4DC8C" stroke="#F4DC8C" stroke-width="24" stroke-linejoin="round"/><path d="M110 -80L140 70" fill="none" stroke="#D9B45A" stroke-width="22" stroke-linecap="round"/>'
          '<circle cx="20" cy="30" r="9" fill="#E3C46C"/><circle cx="70" cy="44" r="6" fill="#E3C46C"/><circle cx="-40" cy="48" r="7" fill="#E3C46C"/></g>')
    return a


def shiratama_dango():
    a = Art(67, "#E9B9A0"); cx, cy, r = 760, 610, 372
    a.bowl(cx, cy, r, "#27323F", "#394859", "#1D2630", "#2B3644")
    a.inside(cx, cy, r)
    a.patches(cx, cy, r, 8, ["#323F4F", "#252F3B"], 80, 160, .7)
    ball = ('<circle cx="10" cy="16" r="104" fill="#0E141B" opacity=".5"/><circle r="104" fill="#FFFFFF"/><path d="M-78 44A92 92 0 0 0 82 40A104 104 0 0 1 -78 44Z" fill="#E4E0D6"/>'
            '<circle cy="6" r="20" fill="#EFECE4"/><ellipse cx="-36" cy="-44" rx="30" ry="16" fill="#FFFFFF" transform="rotate(-30 -36 -44)"/>')
    for dx, dy in [(0, -215), (-205, -100), (205, -105), (-10, 5), (-215, 125), (210, 125), (0, 230)]:
        a.at(cx + dx + random.uniform(-10, 10), cy + dy + random.uniform(-10, 10), 0, ball)   # the mochi balls, a dimple in each
    a.end()
    a.chopsticks()
    a.ramekin(1362, 1010, 120, "#D9B078"); a.inside(1362, 1010, 92); a.grains(1362, 1010, 92, 200, ["#E6C28E", "#C99A5C", "#D9B078"], 4, 7); a.end()   # kinako
    return a


DESSINS = {"pkaila": pkaila, "ramen-japonais": ramen_japonais, "salade-de-poivrons": salade_de_poivrons, "semoule-moyenne": semoule_moyenne, "couscous-au-beurre": couscous_au_beurre,
           "mousse-au-chocolat": mousse_au_chocolat, "makroud": makroud, "cigares-aux-amandes": cigares_aux_amandes, "crumble-sale-butternut": crumble_sale_butternut, "shiratama-dango": shiratama_dango}

if __name__ == "__main__":
    here = pathlib.Path(__file__).parent
    for slug, draw in DESSINS.items():
        (here / f"{slug}.svg").write_text(draw().svg())
    print(len(DESSINS), "dessins écrits dans", here)
