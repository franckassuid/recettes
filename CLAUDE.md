# recettes — carnet de recettes de Franck

Site : https://recettes.franckassuid.fr (Vercel, protégé par mot de passe via StatiCrypt).
Même mécanique que le dépôt `notions`, avec une différence : une recette n'est pas une
page écrite à la main, c'est un fichier de données. Un seul gabarit fabrique toutes les pages.

## Ajouter une recette

1. Crée `recettes/<slug>.yaml` (le slug devient l'adresse : `recettes/pkaila.yaml` → `/pkaila`).
2. Commit sur `main` puis push : Vercel reconstruit et publie en ~1 minute.
3. Dépose une copie dans Google Drive (60 Bibliothèque & médias › 66 Recettes) :
   `node scripts/build.mjs --drive` écrit une version simple de chaque recette dans `.drive/`.

L'accueil, les filtres, la liste de courses et le mode cuisine se mettent à jour tout seuls.
Ne jamais écrire de HTML à la main dans ce dépôt.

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
temps: { preparation: 30 min, cuisson: "≈ 1 h 45", repos: 2 h, total: 1 h 20 }
difficulte: Facile                     # Facile | Moyenne | Technique
testee: true                           # true → « Testée », false → « À essayer »
regime: vegan                          # vegan | vegetarien
etiquettes: [Recette de famille, Cocotte-minute]
materiel: [cocotte-minute, mixeur]
photo: pkaila.jpg                      # fichier dans photos/ ; sans photo : dessin de la catégorie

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
notes: ["…"]
variantes: ["…"]
```

Rayons : `fruits-legumes`, `boucherie`, `poissonnerie`, `cremerie`, `boulangerie`, `epicerie`,
`epices`, `surgeles`, `boissons`, `autre`. Deux ingrédients portant le même `nom` (ou la même
`cle`) sont regroupés sur une ligne dans la liste de courses.

## Règles de contenu

- Fidélité à la source : ne jamais compléter une quantité floue. « Un peu de harissa » reste
  `texte: un peu`. Ce que la source ne dit pas se signale dans `notes`, il ne s'invente pas.
- Les étapes restent complètes. La mise en place est une liste en plus, déduite des étapes
  et validée par Franck ; elle ne remplace rien.
- Une rubrique vide ne s'écrit pas : elle ne s'affichera pas.
- Dans une valeur entre accolades, mets des guillemets dès qu'elle contient une virgule
  ou « : » (`note: "ou potimarron, ou giraumon"`).
- Recette tirée d'un livre ou d'un site : réécrire les étapes avec ses propres mots et citer la source.

## Build

- `npm run build` : génère les pages puis chiffre tout dans `dist/`. Échoue volontairement si
  `STATICRYPT_PASSWORD` est absent, pour ne jamais publier en clair. Le mot de passe n'existe
  que dans les variables d'environnement Vercel ; ne jamais l'écrire dans le dépôt.
- `npm run apercu` : aperçu local en clair dans `apercu/` (ignoré par git, à ne jamais publier).
- Seules les pages HTML sont chiffrées. `site/` (styles, scripts) et `photos/` sont servis en
  clair : ne rien y mettre de privé. Une photo reste accessible à qui connaît son adresse.
- `.staticrypt.json` contient le sel (non secret) qui fait marcher « Se souvenir de moi ».

## Fichiers

- `scripts/build.mjs` : le gabarit (accueil, fiche, liste de courses) et le chiffrement.
- `site/style.css`, `site/app.js`, `site/quantites.js` : design Carnet, portions, filtres,
  mode cuisine, mode courses. `quantites.js` sert au build et au navigateur.
- `scripts/password_template.html` : la page de mot de passe.
