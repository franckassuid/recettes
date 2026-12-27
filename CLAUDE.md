# recettes — carnet de recettes de Franck (« Laulau Kikitchen »)

Site : https://recettes.franckassuid.fr (Vercel, protégé par mot de passe via StatiCrypt).
Même mécanique que le dépôt `notions`, avec une différence : une recette n'est pas une
page écrite à la main, c'est un fichier de données. Un seul gabarit fabrique toutes les pages.

## Ajouter une recette

1. Crée `recettes/<slug>.yaml` (le slug devient l'adresse : `recettes/pkaila.yaml` → `/pkaila`).
2. Dessine son image (voir « Images ») : aucune recette ne sort sans.
3. Commit sur `main` puis push : Vercel reconstruit et publie en ~1 minute.
4. Dépose une copie dans Google Drive (60 Bibliothèque & médias › 66 Recettes) :
   `node scripts/build.mjs --drive` écrit une version simple de chaque recette dans `.drive/`.

L'accueil, les filtres, la liste de courses et le mode cuisine se mettent à jour tout seuls.
Ne jamais écrire de HTML à la main dans ce dépôt.

## Les pages

- `/` — **Accueil**, une vitrine : « L'idée du jour » en grand (la même toute la journée, une
  autre le lendemain), puis une rangée de cartes par catégorie, à faire glisser sur téléphone
  (8 cartes au plus, celles qui ont une photo d'abord, « Tout voir » pour le reste). Les
  catégories de moins de 3 recettes partagent la dernière rangée. La loupe mène à la recherche.
- `/recettes` — **toutes les recettes**, en grille de cartes (2 colonnes sur téléphone, 3 puis 4
  au-delà). Sur la page : un champ de recherche et une ligne de catégories, rien d'autre. Les
  autres filtres sont dans une feuille qui monte du bas (« Filtrer », un `<dialog>`) ; fermée,
  le bouton dit combien sont actifs. Les liens de l'accueil y arrivent filtrés :
  `/recettes#cat=dessert`, `/recettes#Étiquettes=Grande%20tablée`, `/recettes#chercher`.
- Une carte (`cardHtml()` dans le build) : la photo, ou une couverture de la couleur de la
  catégorie avec la mascotte crème (deux teintes en alternance), le nom, une ligne : la durée
  (cuisson ou total, à défaut le repos) et le régime. Pas le nombre de personnes, Franck l'a
  fait retirer des cartes ; il reste sur l'idée du jour et sur la fiche. Toute la
  carte est le lien ; le + de « ma liste » est posé sur la couverture (page des recettes).
  Franck trouvait que les filtres prenaient trop de place et que la liste ne donnait pas envie
  de cliquer : ne pas remettre de filtres visibles ni de liste sans images.
- `/<slug>` — **une recette**. Ce qui sert à cuisiner d'abord : titre, portions et temps, puis
  une seule ligne de boutons (« Mode cuisine », « + Ma liste », partager), puis les
  ingrédients, visibles dès le premier écran d'un téléphone. Les étiquettes et « Télécharger le
  PDF » sont au pied de la page. Ne pas rempiler de boutons ni d'étiquettes au-dessus des
  ingrédients. Sur téléphone, portions et durées tiennent sur une ligne (petits libellés,
  chiffres réduits) : Franck trouvait l'en-tête « trop gros, deux lignes pour pas grand-chose ».
- `/liste` — **Ma liste** : les plats choisis (photo, portions, croix pour retirer), puis
  « Liste de courses » et « Cuisiner ». Voir « Ma liste ».
- `/courses` — la liste de courses de ma liste, `/ensemble#a+b` — le menu de plusieurs plats.
  On y arrive depuis Ma liste ; les deux comptent pour l'onglet « Ma liste ».

Navigation (`site/fiche.js`, `PLACES`) : trois endroits, **Accueil, Recettes, Ma liste**. Sur
téléphone, trois onglets en bas de l'écran (`tabBar()`), écrits une fois par page par le build ;
la bande du haut ne garde que le logo. Sur ordinateur, pas d'onglets : les trois liens sont
dans la bande du haut (`topNav()`), en lettres normales. Le compteur de plats est sur « Ma
liste ». Les minuteurs se posent juste au-dessus des onglets ; la place en bas de page est
réservée en CSS (`--tabs-h`, `--minuteurs-h`).

Franck a d'abord eu quatre onglets (Courses et Ensemble séparés) et trouvait le carnet « pas
assez simple ni instinctif » : une seule liste portait trois noms et remplissait deux onglets.
Règles qui en sortent, à tenir :

- **Un seul nom : « ma liste ».** Jamais « mix », « panier de plats », « plats au menu »,
  « ajouter aux courses ». Le résultat de plusieurs plats s'appelle un **menu**.
- **Un seul geste pour ajouter : le +.** Sur une carte (accueil, recettes) comme sur une fiche,
  il ajoute ou retire, reste sur la page et montre l'état (`wireAdds()` dans `site/app.js`).
  Aucune autre page ne propose d'ajouter un plat.
- **Un seul plat ne fait pas un menu** : « Cuisiner » ouvre sa recette, aux portions de la
  liste (`/pkaila#p=12`). L'animation de 3 s est réservée à deux plats et plus.

## Format d'une recette

```yaml
titre: La pkaïla                       # obligatoire
categorie: plat                        # obligatoire : entree | plat | accompagnement | dessert | boisson | base
accroche: Paleron de bœuf, haricots blancs, menthe et coriandre.
origine: Cuisine tunisienne            # 1re ligne du tampon, filtre « Origine »
signature: Recette de famille          # 2e ligne du tampon
de_qui: Famille                        # filtre « De qui »
source: "D'où vient le texte"
portions: { nombre: 10, unite: personnes }   # obligatoire ; environ: true pour « ≈ »
# unité peu courante : { nombre: 2, unite: saladiers, singulier: saladier, pluriel: saladiers }
temps: { preparation: 30 min, cuisson: "≈ 1 h 45", repos: 2 h, total: 1 h 20 }
difficulte: Facile                     # Facile | Moyenne | Technique
testee: true                           # true → « Testée », false → « À essayer »
regime: vegan                          # vegan | vegetarien
etiquettes: [Recette de famille, Cocotte-minute]
materiel: [cocotte-minute, mixeur]
photo: dessin-pkaila.webp              # fichier dans photos/ : le dessin de la recette (voir « Images »)

ingredients:                           # liste simple, ou groupes { groupe, liste }
  - groupe: La pkaïla
    liste:
      - { q: 800, u: g, nom: paleron de bœuf, rayon: boucherie }
      - { q: 5, q2: 6, u: gousses, nom: ail, rayon: fruits-legumes }    # « 5 à 6 gousses »
      - { q: 2, nom: oignons, sing: oignon, rayon: fruits-legumes }    # sing : nom au singulier
      - { q: 20, environ: true, nom: merguez, note: 2 par personne, rayon: boucherie }
      - { nom: harissa, texte: un peu, rayon: epices }                 # quantité floue, jamais recalculée
      - { q: 2, u: pots, nom: eau, courses: false }                    # absent de la liste de courses

mise_en_place:                         # « Avant de commencer » : à sortir, peser, couper
  - "Paleron : couper en morceaux d’environ 5 cm."
etapes:                                # une action par étape ; { section: Titre } pour un intertitre
  - section: Le bouillon
  - Mettre la carcasse dans une grande marmite.
  - texte: Fermer et cuire 30 min sous pression.     # étape minutée (voir « Cuisiner ensemble »)
    actif: 5                                         # minutes où l'on est occupé
    attente: 30                                      # minutes où ça cuit ou repose tout seul
notes: ["…"]
variantes: ["…"]
```

Rayons : `fruits-legumes`, `boucherie`, `poissonnerie`, `cremerie`, `boulangerie`, `epicerie`,
`epices`, `surgeles`, `boissons`, `autre`. Deux ingrédients portant le même `nom` (ou la même
`cle`) sont regroupés sur une ligne dans la liste de courses. `cle` sert dans les deux sens :
`{ nom: beurre fondu, cle: beurre }` regroupe avec le beurre (la ligne s'appelle « Beurre ») ;
`{ nom: coriandre, cle: "coriandre (épice)" }` sépare l'épice du bouquet.

Garde-fou : le build refuse un champ inconnu ou mal écrit (`ingrédients`, `quantite`…), une
catégorie, une difficulté, un régime ou un rayon hors liste, et un `q` qui n'est pas un nombre.
Il nomme le fichier et le champ, et rien n'est publié. Toujours lancer `npm run apercu` avant de pousser, et regarder les pages touchées sur
téléphone et sur ordinateur, y compris un menu de 3 plats ou plus : un test automatique
ne voit pas un titre trop gros ni deux mots collés.

## Ma liste

La sélection de plats (`localStorage["courses.plats"]`, slug → portions) se remplit avec les +.
`/liste` la montre : on retire un plat, on règle les portions de chacun, on la vide. Deux
suites possibles :

- **Liste de courses** (`/courses`) : les ingrédients de tous les plats, additionnés, rayon par
  rayon. La liste commence tout de suite (une ligne « Pour : … » rappelle les plats) ; un
  article coché descend dans « Dans le panier », en bas. Le bouton de partage, en haut à
  droite, envoie le PDF de la liste, comme sur une fiche ; au pied : « Envoyer en texte » (un
  article par ligne, par la feuille de partage du téléphone, pour Google Keep ou une note ;
  copié dans le presse-papiers sur ordinateur), « Télécharger le PDF », « Tout décocher ».
  Le PDF et le texte ne reprennent que ce qui reste à prendre. Google Keep n'ouvre pas son
  accès aux sites pour un compte personnel : passer par le texte, ne pas chercher d'API.
- **Cuisiner** : un plat → sa recette ; plusieurs → « Cuisiner les n plats ensemble », 3 s
  d'animation (voulue par Franck), puis le menu (`/ensemble#a+b`). Pendant l'animation, les
  trois phrases tiennent chacune sur une ligne, de longueur voisine : une phrase qui passe à
  la ligne fait sauter le logo.

Liste vide : la page dit à quoi elle sert et renvoie vers les recettes. `/ensemble` sans plat
renvoie sur `/liste`.

Un geste qui efface d'un coup demande confirmation (`ask()` dans `site/app.js`, une petite
feuille « Annuler / Oui ») : « Tout décocher » (demandé par Franck) et « Vider ma liste ».
Jamais `confirm()` du navigateur.

## Cuisiner ensemble

Les plats d'un menu
deviennent **une fiche comme les autres**, dessinée dans le navigateur avec le même gabarit
(`site/fiche.js`) : en titre un plat par ligne (plus petit qu'un titre de recette, sinon trois
noms remplissent l'écran), portions de chaque plat dans les pastilles, ingrédients de chaque plat, « Avant de
commencer » trié par ingrédient avec le total à sortir, étapes de tous les plats dans l'ordre
où les faire, mode cuisine, PDF. Pas de tampon sur un menu ; ses repères sont « À table à »,
« Je commence », « Durée ». Rien n'est enregistré : n'importe quelle combinaison marche,
et l'adresse `/ensemble#pkaila+salade-de-poivrons` rouvre le même menu.

Un menu se lit avec des signes, pas des phrases. Franck trouvait qu'il y avait « trop de texte
pour rien », que réécrire le nom du plat à chaque ligne « prend trop de place » et que les
infos sous les étapes n'étaient « pas toujours claires ». Règles à tenir :

- **Une pastille par plat** : une couleur et l'initiale du nom (`marksOf()` dans `site/app.js` ;
  deux lettres quand deux plats commencent pareil, « Sa » et « Se »). Elle est nommée une fois,
  en haut du menu (les pastilles « plat · portions »), puis sert partout : groupes
  d'ingrédients, lignes d'« Avant de commencer », titres et numéros d'étape. Ne pas réécrire le
  nom du plat dans une ligne. Le mode cuisine, qui montre une étape seule, l'écrit en entier.
- **Un picto par geste** dans « Avant de commencer » (`PICTO` et `GESTES` dans `site/fiche.js`) :
  couper, peser, cuire, à l'avance, laver, sinon « à sortir ». Il est lu dans les mots de la
  ligne ; la ligne s'écrit toujours « Ingrédient : geste » dans la recette. Les pictos sont des
  tracés seuls (pas de `<circle>`) : le PDF dessine les mêmes.
- **Sous une étape, des marques** (`chips`) : la toque et la durée où l'on est occupé, le
  sablier et l'attente avec l'heure de fin (« 30 min → 19 h 20 »), « pendant » et les pastilles
  des plats qui cuisent ou reposent. « ≈ » devant une durée : elle est estimée. « (+5) » : une
  attente allongée. Une légende d'une ligne sous « Préparation » et deux notes en bas de page
  l'expliquent ; pas de phrase sous chaque étape.
- Les fiches seules gardent leurs étapes telles quelles (minuteurs seulement) ; leur « Avant de
  commencer » prend les mêmes pictos.

Le calcul est dans `site/planning.js` : il part de l'heure du repas, place chaque étape le plus
tard possible et glisse les étapes d'un plat dans les attentes des autres (une seule personne en
cuisine, jamais deux gestes en même temps). Une attente peut être allongée de quelques minutes
pour y arriver ; la fiche le dit à l'étape concernée.

Une recette n'apparaît dans ce mode que si elle est minutée : chaque étape s'écrit alors

```yaml
  - texte: "Ajouter l'eau, fermer : 30 min sous pression."
    actif: 5          # minutes occupé (0 possible)
    attente: 30       # puis minutes sans intervention ; absent = 0
    estime: true      # la source ne donne pas cette durée : c'est une estimation
    pendant: true     # se fait pendant l'attente de l'étape précédente (ex. griller les merguez)
    minuteur: Pkaïla · pression 1/2   # nom court du minuteur de cette étape (facultatif)
```

- Toutes les étapes d'une recette sont minutées, ou aucune (le build refuse le mélange).
- Durée donnée par la source : la reprendre telle quelle, le haut de la fourchette pour
  « 5 à 10 min ». Durée absente de la source : l'estimer et mettre `estime: true`, la fiche
  l'affiche comme « durée estimée » et Franck la corrige après avoir cuisiné.
- Le texte des étapes ne change pas : le site calcule, il ne réécrit rien.
- Une recette faite de préparations indépendantes les déclare en parallèle :
  `- { section: Les œufs marinés, parallele: true }`. Les sections parallèles voisines sont
  menées de front (le bouillon mijote pendant que les œufs marinent) ; une section sans
  `parallele` vient après tout ce qui est écrit avant elle.
- Les 10 recettes sont minutées (décembre 2026), avec beaucoup de durées estimées : Franck
  les corrige au fil de ses essais. Toute nouvelle recette doit l'être aussi, sinon elle
  reste hors du mix (la page le dit).

## Partager

Le bouton de partage d'une fiche ou d'un menu envoie **le PDF de la recette**, aux portions
affichées, par la feuille de partage du téléphone (WhatsApp, Messages, mail…). Sur ordinateur,
où un fichier ne se partage pas, il est téléchargé. Celui qui le reçoit n'a besoin de rien :
ni du carnet, ni du mot de passe.

- Le fichier est fabriqué dans le navigateur, au moment du geste (`site/pdf.js`, `makePdf()`),
  avec pdf-lib et fontkit (`node_modules`, versions exactes dans `package.json`) et quatre
  polices à graisse fixe (`site/pdf/*.ttf` : Fraunces 400 et 600, Figtree 400 et 700, licence
  OFL). Le build les copie dans `/assets/v/<empreinte>/pdf/` et les compte dans l'empreinte.
  Rien n'est chargé tant qu'on ne partage pas (1,3 Mo avant compression) ; ensuite le
  navigateur les garde.
- Sa mise en page est écrite à la main dans `makePdf()` : elle ne suit pas `site/style.css`.
  Une retouche de la fiche qui doit se voir dans le PDF se refait là. « Télécharger le PDF »,
  au pied de la fiche, enregistre ce même fichier : un seul PDF par recette, une seule mise en
  page (Franck l'a demandé). La liste de courses a le sien (`makeListPdf()`, deux colonnes,
  une case par article), envoyé et téléchargé de la même façon. `open()` donne aux deux
  l'en-tête, le pied et les outils de dessin. L'impression du navigateur ne sert plus que de
  secours si le fichier ne peut pas être fabriqué.
- Les polices du PDF n'ont que les lettres latines : `≈` s'écrit « env. », `⅓` « 1/3 » ; un
  caractère inconnu devient « ? » au lieu de faire échouer le fichier. Les polices variables
  du site (woff2) ne s'intègrent pas dans un PDF : ne pas essayer de les réutiliser.
- Une photo WebP est convertie en JPEG dans le navigateur (un PDF n'accepte que JPEG et PNG).
- Un navigateur n'ouvre la feuille de partage que juste après un appui. La première fois, sur
  une connexion lente, charger la bibliothèque peut durer plus longtemps : le bouton devient
  alors « Envoyer le PDF » et un second appui l'envoie tout de suite. Si le PDF ne peut pas
  être fabriqué, c'est l'adresse de la page qui part.
- Seul `site/` est en clair sur le serveur : le PDF, lui, n'existe que sur l'appareil.

## Minuteurs

Chaque étape propose ses minuteurs, sur la fiche et en mode cuisine (`site/minuteurs.js`) :
la durée `attente` d'une étape minutée, sinon les durées lues dans son texte (« 10 min »,
« 5 à 10 min », « 1 h 30 »). Le minuteur porte le nom `minuteur` de l'étape, à défaut
« Titre · étape n ». Les minuteurs en cours s'affichent en bas de toutes les pages du carnet
et survivent à un changement de page.

Le mode cuisine retient où on en est (`sessionStorage`, clé `coches:<slug>`) : cases cochées,
onglet, étape, et s'il était ouvert. Si le téléphone recharge la page en pleine recette, il se
rouvre à la même étape. Tout est oublié à la fermeture de l'onglet ; « Terminer » remet à
l'étape 1.

Limite à connaître : un site ne peut pas sonner écran éteint. Le carnet garde donc l'écran
allumé tant qu'un minuteur tourne, et sonne tant qu'il est à l'écran. Créer le minuteur dans
l'Horloge Android depuis une page est très probablement refusé par Chrome ; `/test-minuteur`
(page provisoire, écrite par le build) permet à Franck de le vérifier sur son téléphone.
À retirer une fois le test fait.

## Page admin

`/admin` (Sveltia CMS) sert à Franck pour changer le classement d'une recette (catégorie,
accroche, origine, signature, de qui, difficulté, régime, testée, étiquettes) et sa photo.
Chaque enregistrement est un commit sur `main`, donc une mise en ligne.

- Le formulaire est décrit dans `adminConfig()` de `scripts/build.mjs`. Les listes de choix
  viennent des constantes du gabarit (`CATS`, `DIFFICULTES`) : rien à tenir à jour à la main.
- Les champs hors formulaire (ingrédients, étapes…) sont déclarés `hidden` : ils sont gardés
  tels quels et dans le même ordre. Un nouveau champ de recette doit y être ajouté aussi.
- Un fichier enregistré par l'admin est réécrit en YAML « long » (un champ par ligne, sans
  accolades). Les deux écritures sont valides, ne pas les reconvertir.
- La photo est réduite à 1600 px et convertie en WebP dans le navigateur, puis rangée dans
  `photos/`. Le champ vaut alors `/photos/nom.webp` ; le build accepte aussi `nom.jpg`.
- Pas de création ni de suppression de recette depuis l'admin : une nouvelle recette reste
  un fichier écrit avec Claude.
- Connexion : clé GitHub personnelle de Franck, limitée à ce dépôt (Contents : lecture et
  écriture), gardée dans son navigateur. Ne jamais la demander ni l'écrire où que ce soit.
- Sveltia vient de `node_modules` (version exacte dans `package.json`) et est copié dans
  `assets/admin/` au build. Changer de version = changer ce numéro, puis retester un
  enregistrement en local.

## Identité : Laulau Kikitchen

Le site porte la marque « Laulau Kikitchen » (kit graphique fourni par Franck, décembre 2026 ;
le carnet s'est d'abord appelé « Laulau Kikikuisine », nom abandonné : ne plus l'écrire nulle part).
Proposition retenue : **le carnet chaleureux** — la mise en page et la typographie du carnet
(Fraunces, Figtree) ne changent pas, seules les couleurs sont celles de la marque.

- Fichiers du kit : `site/branding/` (logo horizontal, logo principal, symbole, favicon) et
  `site/icons/` (icônes d'écran d'accueil). Ne pas les redessiner ni les déformer.
  Les navigateurs gardent ces fichiers un jour et plus : quand un logo change, augmenter le
  `?v=` de son adresse (`site/fiche.js`, `site/animations.js`, les `preload` du build), sinon
  l'ancien reste affiché chez ceux qui sont déjà venus (arrivé au changement de nom).
- Palette, en tête de `site/style.css` : fond crème `#FFF6E7`, texte chocolat `#652705`,
  filets en orange signature `#DA4608`. Sous du texte blanc (boutons, pastilles), toujours
  l'orange profond `#B73508` : le signature est trop clair pour rester lisible.
- Champs, boutons et encadrés sont blancs (`--card`) pour ressortir sur la crème.
- Une couleur par catégorie est gardée (titres de section, tampons, numéros d'étape).
- Bande du haut et onglets : voir « Les pages ». Piège : dans un lien en `flex`, un texte nu
  perd ses espaces. Toujours l'entourer d'un `<span>`.
- Sous l'icône de l'écran d'accueil, le nom est « Kikitchen » (`short_name` du manifeste) :
  Android coupe le nom complet. Un téléphone qui a déjà l'icône garde l'ancien nom jusqu'à ce
  qu'on la retire et qu'on la remette.
- Une recette qui n'aurait pas d'image (cas de secours, voir « Images ») : la mascotte crème
  sur la couleur de la catégorie (cartes), la mascotte animée sur la fiche.
- Tout le carnet est en formes arrondies : cartes et encadrés (rayon 16 à 26 px, ombre douce
  au lieu d'un cadre), boutons et champs en pilule, contour clair `--edge`. Pas d'angle droit
  ni de cadre chocolat sur un bouton ou un encadré, page de mot de passe comprise. Le tampon
  d'origine et les filets de section restent ceux du carnet. À l'impression, les encadrés
  retrouvent un filet fin (une ombre ne s'imprime pas).
- À l'impression, le papier reste blanc.

### Animations de la marque

Kit d'animations fourni par Franck (décembre 2026). `site/animations.css` est sa feuille de
styles, non modifiée ; `site/animations.js` reprend ses dessins (le symbole en ligne, le nom
dessiné en fichier : `branding/logo-typographique.svg`). Franck aime les voir : en mettre là
où il se passe quelque chose, sans faire attendre.

- **Les amoureux** (la fourchette et la cuillère se penchent, le cœur bat) : écran d'ouverture
  du carnet, une fois par visite (1,5 s, par-dessus la page qui se prépare), mais pas dans
  l'appli installée sur l'écran d'accueil : Android y affiche déjà le logo en grand, et les
  deux à la suite « font bizarre » (Franck) ; avant un menu de plusieurs plats ; listes vides,
  page introuvable ; trois fois au chargement d'une fiche sans photo.
- **Le tour de cuisine** (un anneau autour des deux) : sur chaque minuteur. L'anneau n'y
  tourne pas, il se vide avec le temps qui reste ; à la fin, les deux sautent jusqu'au « OK ».
- **Bon appétit !** (le symbole apparaît, puis le nom) : page de mot de passe, et après la
  dernière étape du mode cuisine (se ferme seul au bout de 3 s).
- **Un coup de cœur** (rebond et quatre étincelles) : tous les + (cartes et fiche). Le même rebond sur
  le compteur de « ma liste » et sur un bouton de minuteur qu'on lance.

Petites animations du carnet (fin de `site/style.css`, « Small motion »), ajoutées à la demande
de Franck : « un peu plus, sans trop charger ». Courtes (moins d'une demi-seconde), jamais
bloquantes, une seule fois :

- les cartes arrivent l'une après l'autre (`--i`), après l'écran d'ouverture s'il est là ;
  une carte qu'un filtre fait revenir arrive de nouveau ;
- l'idée du jour sans photo : les deux du logo se penchent trois fois ; avec photo, elle se pose ;
- tout ce qui se touche s'enfonce un peu (boutons, cartes, onglets) ; le logo penche au survol ;
- l'onglet de la page, une pastille qu'on choisit, le nombre de portions : un rebond ;
- sur une fiche, le tampon se pose ; une ligne cochée d'« Avant de commencer » rebondit et se grise ;
- en mode cuisine, l'étape glisse du côté d'où elle vient (classes `step-next`, `step-back`,
  posées seulement quand on change d'étape : la fenêtre est redessinée à chaque geste).

Piège : une animation d'entrée se déclare avec `backwards`, pas `both`, sinon elle garde la
main sur `transform` et l'enfoncement au toucher ne marche plus. Rien de tout ça à l'impression.

Non utilisées : On mijote et On prépare… (indicateurs d'attente, le carnet n'en a pas).
Toutes s'arrêtent si l'appareil demande moins de mouvement. Une ligne de minuteur n'est
redessinée que quand un minuteur démarre, finit ou part : la redessiner chaque seconde
relancerait son animation.

## Images

Chaque recette a son image : un **dessin** du plat, fait pour elle. Franck a vu un essai sur la
pkaïla (décembre 2026) et a tranché : un dessin pour toutes les recettes, « automatiquement
pour les suivantes », et « pas de photo du tout pour le moment ». Sans image, « ça tient pas ».

- Les dessins sont écrits dans `illustrations/dessins.py` : formes à plat, couleurs du carnet,
  toujours la même construction (le plat vu de dessus sur un torchon rayé, deux ou trois
  choses à côté : un ingrédient, une cuillère, un ramequin). Une fonction par recette, des
  outils communs (`Art` : bol, assiette, grains, morceaux, feuilles, baguettes…).
- **Une nouvelle recette n'est pas finie sans son dessin.** Lire ses ingrédients, écrire sa
  fonction (ce qu'on voit doit être dans la recette : pas d'herbe ni de garniture inventée),
  l'ajouter à `DESSINS`, puis :
  `python3 illustrations/dessins.py && python3 illustrations/rendre.py <slug>`
  → `illustrations/<slug>.svg` et `photos/dessin-<slug>.webp` (1600 × 1200). Regarder l'image
  avant de la garder, puis `photo: dessin-<slug>.webp` dans la recette. Le build prévient
  (« ⚠ … n'a pas d'image ») si une recette en manque.
- `rendre.py` a besoin de Playwright, de Chrome et de Pillow : ils ne sont pas dans
  `package.json`, le site ne s'en sert pas.
- Pas de photo de banque d'images pour l'instant (les quatre d'Unsplash ont été retirées) et
  ne pas en chercher. Le champ `photo_source` et le préfixe `stock-` existent encore dans le
  build, au cas où Franck y revienne.
- Si Franck envoie sa propre photo par `/admin`, elle remplace le dessin : c'est son choix.
- Une image de `photos/` est servie en clair, comme le reste de `site/`.

## Règles de contenu

- Fidélité à la source : ne jamais compléter une quantité floue. « Un peu de harissa » reste
  `texte: un peu`. Ce que la source ne dit pas se signale dans `notes`, il ne s'invente pas.
- Les étapes restent complètes. La mise en place est une liste en plus, déduite des étapes
  et validée par Franck ; elle ne remplace rien.
- Une rubrique vide ne s'écrit pas : elle ne s'affichera pas.
- Dans une valeur entre accolades, mets des guillemets dès qu'elle contient une virgule
  ou « : » (`note: "ou potimarron, ou giraumon"`).
- Recette tirée d'un livre ou d'un site : réécrire les étapes avec ses propres mots et citer la source.

## Chargement des pages

Chaque page est chiffrée : le navigateur lit d'abord la page de mot de passe, la déchiffre
(mot de passe retenu), puis la remplace par la vraie page. Pour que ça ne se voie pas :

- Styles et scripts sont servis depuis `/assets/v/<empreinte>/` (l'empreinte de leur contenu,
  calculée par le build) et gardés pour de bon par le navigateur (`vercel.json`), comme les
  polices. Une page s'ouvre en une requête. Ne jamais écrire `/assets/style.css` en dur :
  passer par `A` dans le build, `%A%` dans la page de mot de passe.
- La page reste invisible (fond crème) tant qu'elle n'est pas stylée et construite, puis
  apparaît d'un coup : `FIRST_PAINT` dans le build, classe `ready` posée par `app.js`
  (3 s au plus si un script casse). Plus de page blanche aux liens bleus ni de texte qui
  change de police.
- Pendant le déchiffrement : rien pendant une demi-seconde, puis la fourchette et la cuillère
  si c'est plus long. Sans mot de passe retenu, le formulaire s'affiche tout de suite.
- Piège : la vraie page remplace l'autre par `document.write`. Fait avant l'évènement `load`,
  ses scripts ne tournent jamais (essayé, retiré).
- Vérifier un changement ici en filmant les chargements sur la version chiffrée, réseau lent.

## Build

- `npm run build` : génère les pages puis chiffre tout dans `dist/`. Échoue volontairement si
  `STATICRYPT_PASSWORD` est absent, pour ne jamais publier en clair. Le mot de passe n'existe
  que dans les variables d'environnement Vercel ; ne jamais l'écrire dans le dépôt.
- `npm run apercu` : aperçu local en clair dans `apercu/` (ignoré par git, à ne jamais publier).
- Seules les pages HTML sont chiffrées. `site/` (styles, scripts) et `photos/` sont servis en
  clair : ne rien y mettre de privé. Une photo reste accessible à qui connaît son adresse.
- Aucun appel extérieur sur les pages du carnet : les polices (Fraunces, Figtree) sont dans
  `site/fonts/`. Ne pas remettre de lien vers Google Fonts ni vers un autre service.
  Seule exception, la page admin : elle parle à GitHub et charge les polices et la
  traduction de son interface depuis jsDelivr et unpkg.
- `404.html` et `admin.html` ne sont pas chiffrées : elles ne contiennent aucune recette.
- `.staticrypt.json` contient le sel (non secret) qui fait marcher « Se souvenir de moi ».

## Fichiers

- `scripts/build.mjs` : lecture des recettes, accueil, liste de courses, admin, chiffrement.
- `site/fiche.js` : le gabarit de la fiche, commun au build (recettes) et au navigateur (menus).
  Toute retouche de la fiche se fait ici, une seule fois.
- `site/style.css`, `site/app.js`, `site/quantites.js` : design Carnet, portions, filtres,
  mode cuisine, mode courses, cuisiner ensemble. `quantites.js` sert au build et au navigateur.
- `site/planning.js` : calcul du déroulé à plusieurs plats. `site/minuteurs.js` : minuteurs.
- `site/animations.css`, `site/animations.js` : animations de la marque (voir « Identité »).
- `site/fonts/`, `site/fonts.css` : polices ; `site/icons/`, `site/manifest.webmanifest` : icône
  d'écran d'accueil.
- `scripts/password_template.html` : la page de mot de passe.
