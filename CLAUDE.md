# Méninges

Jeu quotidien, en français, pour entraîner la mémoire, le calcul mental et la logique. HTML, CSS et JavaScript sans dépendance ni compilation, hors ligne : on ouvre `index.html` directement (`file://`).

Ce dossier est la version de référence, publiée sur GitHub Pages : https://lanlanndn.github.io/meninges/

- Publier : tester, puis commit et `git push` sur `main`. GitHub Pages met une à deux minutes. Vérifier avec `gh api repos/lanlanndn/meninges/pages/builds/latest` que `status` vaut `built` sur le bon commit, puis comparer un fichier en ligne avec la copie locale.
- `sw.js` lit le réseau d'abord : recharger la page suffit pour avoir la nouvelle version, sans changer le nom du cache.
- Le dépôt est public : aucune information personnelle. Les préférences vont dans `CLAUDE.local.md`, ignoré par git.
- Nouveau fichier du jeu : l'ajouter aussi à `FICHIERS` dans `sw.js`, sinon il manque hors ligne.

Le jeu tutoie le joueur.

## Fichiers

Scripts classiques, sans modules : les `const` et fonctions sont globales, l'ordre de chargement dans `index.html` compte.

| Fichier | Rôle |
|---|---|
| `moteur.js` | DOM (`h`, `vider`), hasard, dates, sauvegarde, niveaux (`noter`, `elan`, `rythme`), sons, gommettes, classe `Partie` (dont `inedit`) |
| `jeux.js` | Réponses écrites (`rappelLibre`, `citer`, `expliquer`), les jeux (sauf l'atelier de mémoire), `JEUX`, `programme()`, études (`REF`, `SCIENCE`), message du jour (`unMessage`) et ses listes, rappels espacés |
| `techniques.js` | Les 48 techniques (`TECH`, `TECH_JEU`), leur choix, l'ampoule, indices, corrections, page Techniques |
| `atelier.js` | L'atelier du jour : `BESOINS`, choix de la technique (`choisirAtelier`), énoncés réels du calcul (`SITUATIONS`, quatre par technique, deux tirés par partie), matière de la mémoire (`FAITS`, `EXPOSES`, `ORDRES`, `MOMENTS`…), atelier de mémoire (`MEMO`, `jeuMemo`) |
| `progres.js` | Courbes, tableau, export et import |
| `bilan.js` | Bilan du mois : trois épreuves absentes des jeux, sans correction affichée |
| `ecrans.js` | Accueil, plateau, séance, bilans, jeux libres, page Science ; lance `accueil()` |
| `installer.js`, `sw.js`, `manifest.webmanifest` | Installation en application et jeu hors ligne (en ligne seulement, sans effet en `file://`) |
| `style.css` | Tous les styles ; polices locales `titre.woff2` et `texte.woff2` |

## Les 15 jeux

- Mémoire : Le chemin, Aller-retour, Le palais, Les présentations, Déjà vu, Le carnet (mots d'espagnol, `MOTS`), L'atelier de mémoire (`memo`).
- Vitesse : Coup d'œil.
- Calcul : Le sprint, Le jongleur, L'atelier de calcul (`atelier`).
- Logique : Et ensuite ?, La matrice, Les voisins, Les chances (probabilités en nombres de cas).

## Règles du jeu

### Séance et message du jour

- Séance : `hier` (message précédent), `ancien` (message gardé, à 7 puis 30 jours), `mots` (trois mots du Carnet à revoir, si ni Le carnet ni `ancien` ne sont au programme), `message`, l'atelier du jour, deux jeux, `rappel`. Les trois premières étapes n'existent que s'il y a quelque chose à revoir.
- `programme(date)` : l'atelier du jour en premier, `memo` et `atelier` en alternance ; puis un jeu de l'autre domaine et un de logique. Le choix dépend seulement de la date. Retour au plus tard : logique 7 jours, vitesse et calcul 6, mémoire 12.
- Message du jour : sept modèles dans `unMessage`, un type différent chaque jour. Ajouter un modèle : 4 informations au départ, 6 au-dessus du niveau 3, 8 au-dessus du niveau 8, une question `cle` pour ce que `rep` révèle, et changer le modulo (premier avec 4, sinon les messages gardés seraient toujours du même type).
- Un message est gardé longtemps tous les quatre jours au plus (`aGarder`), puis revu à 7 et 30 jours (`REVOIR`). `rep` sert à le reconnaître : jamais deux fois le même en cours.

### Niveaux et difficulté

- Niveaux de 1 à 15 par jeu, à virgule (`niveauFin`), réglés pour viser 85 % de réussite (`CIBLE`) : `pasNiveau` = (score − 85) / 10, entre −2 et +1,2. Montée rapide (`elan`) : la 2e puis la 3e partie d'affilée à 90 points ou plus comptent ×2 puis ×2,5, au plus +3 niveaux par partie. `nuance(id)` tire le niveau de chaque énigme entre les deux entiers voisins. `S.hist` enregistre le niveau réellement joué, `durci` compris.
- Difficulté pendant la partie (`rythme`) dans Et ensuite ?, La matrice, Les chances et Les voisins (niveaux 1 à 3 seulement, une seule énigme ensuite) : à partir de deux réussites d'affilée, chaque réussite durcit la question suivante, une erreur l'allège. Appeler `ry.niveau()` une fois par question, `ry.noter(score)` après, et renvoyer `durci: ry.durci()` : `noter` en tient compte, pour ne pas punir des questions plus dures.
- Un indice plafonne la réponse à 60 points (`AVEC_INDICE`).
- `BUDGET` limite la durée de Et ensuite ?, de La matrice et des Chances ; Les voisins a sa propre limite de temps.
- Bilan du mois tous les 28 jours : ne pas en faire un jeu, ne pas afficher les corrections, garder la difficulté fixe, sinon les bilans ne se comparent plus.

### Énoncés et réponses

- Jamais de répétition dans une même partie : tout tirage passe par `p.inedit(fab, cles)`, où `cles` liste ce qui ne doit pas revenir (énoncé, réponse, puis règle). Exceptions voulues : les calculs ratés du Sprint et les mots ratés du Carnet. Un tirage direct avec `rnd` ou `pioche` dans une boucle de questions est presque toujours une erreur.
- Rappel écrit d'abord (`rappelLibre`), puis quatre choix pour la moitié des points : message, Le palais, prénoms, atelier de mémoire. `memeReponse` tolère accents, articles et une faute, mais reste strict sur les nombres : deux mots d'une même liste ne doivent pas se ressembler à une ou deux lettres près, ni partager un mot utile (« vers l'est » et « vers l'ouest » étaient confondus à cause de « vers »).
- La matrice : les réponses viennent de `GRILLES_REP`, où chaque valeur est aussi fréquente que les autres. Des leurres fabriqués en changeant un détail de la bonne case la rendaient devinable (98 % au niveau 15 sans lire la grille).
- Et ensuite ? : deux suites croisées demandent sept nombres montrés, sinon deux réponses se défendent. Les motifs de gommettes sont montrés deux fois en entier.
- `expliquer` : dans les jeux de logique, le joueur formule la règle avant de la lire. Jamais de points. Ne pas l'ajouter à L'atelier de calcul : la méta-analyse sur les exemples résolus y trouve un effet négatif.
- Un calcul raté au Sprint est gardé dans `S.rates` et revient jusqu'à trois réussites espacées.
- Le carnet : révisions à 1, 3, 7, 16, 35 et 90 jours (`PALIERS`) ; une erreur ramène à un jour. Seul le premier essai compte.

### Techniques et ateliers

- Écran d'avant-jeu : il doit rester léger. La technique est cachée derrière l'ampoule (`ampoule`) et prend la place de l'étude quand on l'ouvre ; elle s'ouvre seule si le joueur vient de la page Techniques. Hors atelier, une technique jamais ouverte n'est pas comptée (`noterTech`). `j.techVue` : ouverte avant le message du jour.
- Technique acquise après 3 parties à 80 points ou plus (`ACQUISE`).
- La technique du jour est fixée dans `j.atelier` dès l'ouverture de la journée, pour annoncer le besoin à l'accueil. `choisirAtelier` : technique ratée, puis nouvelle, puis la moins acquise. `S.ateliers` retient ce qui a été exercé à l'atelier ; voir la carte d'une technique dans un autre jeu ne compte pas.
- Atelier de mémoire : exemple, essai guidé, essai seul, deux choix de technique qui servent de détour, puis rappel. Score : 20 % guidé, 20 % choix, 60 % rappel seul. `fam` empêche deux techniques qui conviennent toutes les deux d'être proposées ensemble.
- L'atelier de calcul enseigne les techniques de `TOURS` : trois ouvertes au niveau 1, puis une par niveau (`TECH_JEU.atelier`). Dans la partie mélangée, une technique qui marche aussi ne doit jamais servir de leurre (`marche`). Si `gen` ne produit que des calculs où une autre technique convient aussi, `calculPour` n'en trouve aucun de valable : vérifier chaque ajout.
- L'atelier de calcul : les quatre questions de choix portent sur la technique du jour et trois autres, connues d'abord, puis ouvertes à ce niveau. Au tout début, celle du jour revient deux fois, jamais d'affilée.
- Ajouter une technique à l'atelier : `TECH`, `TECH_JEU.memo` ou `.atelier`, un seul besoin dans `BESOINS`, puis `MEMO` (mémoire) ou `TOURS` et `SITUATIONS` (calcul).
- `ACHATS` n'a aucun article commun avec `COURSES`, et les mots étrangers sont en italien, pour ne brouiller ni le message du jour ni Le carnet.

## À améliorer

Constats de l'audit du 27/12/2026, pas encore traités :

- Le jongleur : en répondant au hasard aux calculs, on garde environ 85 points si on retient les lettres.
- Les voisins : à partir du niveau 4, une seule énigme décide de toute la note, sans ajustement possible.
- Les chances : entre deux paliers (niveaux 4 à 7, 8 à 11, 12 à 15), la difficulté ne change presque pas.
- Durée réelle de la séance à remesurer, à partir de `j.duree`.

## Ajouter un jeu

1. Écrire `async jouer(p, niveau, technique)`, qui renvoie `{ score, detail, m, tech, durci }`. `m` est la mesure brute suivie dans Progrès, `tech` la technique qui aurait évité les erreurs ; `durci` l'écart de difficulté si le jeu s'ajuste en cours de partie (`rythme`) ; les trois sont facultatifs.
2. L'ajouter à `JEUX`, `SCIENCE`, `TECH_JEU` et `programme()`, et corriger le nombre de jeux sur la page Science.
3. Tirer chaque question avec `p.inedit`.
4. Passer par `p.attendre`, `p.joueur`, `p.choix`, etc. : ils s'arrêtent quand on quitte la partie.
5. Mettre la bonne réponse dans `p.solution`, pour les tests automatiques.
6. Vérifier que chaque énigme a une seule bonne réponse, aux 15 niveaux, et qu'elle ne se devine pas en comparant seulement les choix.

## Science : rester honnête

- Lire au moins le résumé de l'étude avant de la citer, avec son DOI. Ne jamais inventer ni gonfler un résultat.
- Une technique sans étude trouvée reste possible si elle le dit : `note` à la place de `ref` (cas de `formes`, les chiffres en dessins).
- L'enchaînement des étapes de l'atelier de mémoire n'a pas été testé par une étude : la page Science le précise, le garder.
- Garder les niveaux de preuve (3 solides, 2 correctes, 1 limitées) et les limites affichées.
- Ne pas promettre d'effet sur la vie quotidienne ni d'effet médical.
- Ne pas remettre sans preuve nouvelle : Les paires, La planche, La monnaie, La cible, Les balances, La grille.
- La ligne (placer un nombre sur un trait) a été retirée le 27/12/2026 : ne pas la remettre.
- Idées proposées, pas encore demandées : donner plus de place aux jeux les mieux prouvés, avec des semaines de rappel ; suggérer de bouger autour de la séance.

## Sauvegarde

- `localStorage`, clé `meninges.v1`, objet `S`, écrit par `sauver()`.
- La progression des joueurs est réelle : tout changement de format passe par une migration dans `adapter()`, sans perdre `jours` ni `hist`.
- Les champs ajoutés plus tard (`S.tech`, `S.conseil`) peuvent manquer : toujours prévoir leur absence.
- `S.archives` (messages gardés), `S.garde` (date du dernier), `S.rates` (calculs ratés), `S.bilans` : absents dans les anciennes sauvegardes.
- `j` (`S.jours[date]`) : `duree` est la durée réelle de la séance, pauses exclues ; `techVue` peut manquer.
- `S.ateliers` : `{ technique: { n, s, j } }`, absent dans les anciennes sauvegardes.
- `S.mots` : le vocabulaire du Carnet, `{ mot: { b: palier, j: date de révision } }`. Absent dans les anciennes sauvegardes.

## Style

- Univers de gommettes : aplats de couleurs vives, formes simples, titres en Poppins ExtraBold, textes en Figtree.
- Une couleur par domaine : mémoire bleu, vitesse violet, calcul rouge, logique vert.
- Pas d'emoji comme icône, pas de dégradé dans le texte, pas de petit surtitre au-dessus des titres.
- Contraste d'au moins 4,5, focus visible, clavier utilisable, `prefers-reduced-motion` respecté.
- Les polices sont réduites à certains caractères : `→` n'y est pas, utiliser `icone('fleche')`.
- `h`, `vider` et `consigne` posent les espaces insécables ; avec `textContent`, passer par `fr()`.

## Tester

Il n'y a pas de tests dans ce dossier. Après une modification :

- `node --check` sur chaque fichier `.js`, et aucun nom global déclaré dans deux fichiers : `node --check` ne le voit pas, mais le jeu ne démarre plus ;
- jouer les jeux touchés dans un navigateur, aux niveaux 1, 8 et 15, sans erreur dans la console ;
- aucun débordement en 1366 × 768, ni horizontal en 375 px de large ;
- si une liste de mots change, vérifier avec `memeReponse` qu'aucun mot n'est pris pour un autre ;
- si `unMessage` change, contrôler les modèles à tous les niveaux : quatre choix distincts, chaque réponse présente dans le texte ;
- si `MEMO` change, vérifier que chaque question a au moins trois réponses distinctes, dont la bonne ;
- si `TOURS` change, tirer quelques milliers de calculs par technique et contrôler résultat, étapes et leurres ;
- si un jeu change, simuler plusieurs centaines de parties en remplaçant les méthodes de `Partie` (réponses lues dans `p.solution`) et vérifier : aucune répétition, bonne réponse toujours proposée, une seule réponse défendable, bonne réponse non devinable à partir des seuls choix ;
- refaire le compte de la durée si un jeu ou un écran s'allonge. Avant l'atelier du jour : 6 à 8 minutes en moyenne avec un joueur simulé, environ 10 au pire (vieux message à revoir, Le palais ou Le carnet, Coup d'œil, Et ensuite ?, beaucoup d'erreurs). L'atelier seul : environ 1 min 45 en moyenne et 3 min 25 au plus, lecture lente non comptée. La séance complète n'a pas été remesurée depuis : à faire, il n'y a plus de marge.

**Toujours tester dans un profil de navigateur séparé.** Un onglet de test accéléré, resté ouvert, a déjà fait croire que Le chemin et Aller-retour étaient cassés.
