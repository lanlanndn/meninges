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
| `baratin.js` | Textes du Baratin : procédés, messages trompeurs et honnêtes (le jeu est dans `jeux.js`, `jeuBaratin`) |
| `peintre.js` | Données de L’œil du peintre : huit peintres, 120 tableaux (images dans `tableaux/`), phrases « quoi regarder » (le jeu est dans `jeux.js`, `jeuPeintre`) |
| `jeux.js` | Réponses écrites (`rappelLibre`, `citer`, `expliquer`), les jeux (sauf l'atelier de mémoire), `JEUX`, `programme()`, études (`REF`, `SCIENCE`), message du jour (`unMessage`) et ses listes, rappels espacés |
| `techniques.js` | Les 51 techniques (`TECH`, `TECH_JEU`), leur choix, l'ampoule, indices, corrections, page Techniques |
| `atelier.js` | L'atelier du jour : `BESOINS`, choix de la technique (`choisirAtelier`), énoncés réels du calcul (`SITUATIONS`, quatre par technique, deux tirés par partie), matière de la mémoire (`FAITS`, `EXPOSES`, `ORDRES`, `MOMENTS`…), atelier de mémoire (`MEMO`, `jeuMemo`) |
| `progres.js` | Courbes, tableau, export et import |
| `bilan.js` | Bilan du mois : trois épreuves absentes des jeux, sans correction affichée |
| `ecrans.js` | Accueil, plateau, séance, bilans, jeux libres, page Science ; lance `accueil()` |
| `installer.js`, `sw.js`, `manifest.webmanifest` | Installation en application et jeu hors ligne (en ligne seulement, sans effet en `file://`) |
| `tests/` | Tests automatiques et joueur simulé ; jamais chargés par le jeu |
| `style.css` | Tous les styles ; polices locales `titre.woff2` et `texte.woff2` |

## Les 19 jeux

- Mémoire : Le chemin, Aller-retour, Le palais, Les présentations, Déjà vu, Le carnet (mots d'espagnol, `MOTS`), L'atelier de mémoire (`memo`), L'œil du peintre (`peintre`, reconnaître la manière d'un peintre).
- Vitesse : Coup d'œil.
- Calcul : Le sprint, Le jongleur, L'atelier de calcul (`atelier`).
- Logique : Et ensuite ?, La matrice, Les voisins, Les chances (probabilités en nombres de cas), Le pliage (feuille pliée et percée, figure tournée), La règle secrète (trouver la règle qui sépare des suites de trois nombres en « Dax » et « Med »), Le baratin (message honnête ou procédé de manipulation).

## Règles du jeu

### Pause et navigation

- Quand le jeu passe en arrière-plan pendant une partie, `mettreEnPause` arrête le temps et cache l'écran, pour qu'une pause n'aide pas à mémoriser. Dans Le chemin, Aller-retour et Déjà vu, `p.montrer(ms)` remplace `p.attendre` pour ce qu'il faut retenir : il renvoie vrai si une pause l'a coupé, et le jeu tire alors une autre suite (Déjà vu redonne les premières gommettes et garde le compte).
- Le bouton pause, à côté de la croix (`pauseVoulue`), fait la même chose à la demande, et marche aussi entre deux jeux (`engagee` faux).
- La croix et le bouton Retour demandent confirmation si `p.engagee`. Hors partie, Retour ramène à l'accueil.
- Les mots du bilan (`MOTS_BILAN`) ne servent nulle part ailleurs dans le jeu.

### Séance et message du jour

- Séance : `hier` (message précédent), `ancien` (message gardé, à 7 puis 30 jours), `mots` (quatre mots du Carnet à revoir, deux les jours `ancien`, si Le carnet n'est pas au programme), `message`, l'atelier du jour, deux jeux, `rappel`. Les trois premières étapes n'existent que s'il y a quelque chose à revoir.
- `programme(date)` : l'atelier du jour en premier, `memo` et `atelier` en alternance ; puis un jeu de l'autre domaine et un de logique. Le choix dépend seulement de la date. Retour au plus tard : vitesse et calcul 6 jours, logique 8 (6 à 8), mémoire 14. La logique suit `ORDRE_LOGIQUE` : sans lui, chaque jeu de vitesse, de calcul ou de mémoire tombait toujours avec le même jeu de logique ; il en rencontre au moins trois (cinq avant le septième jeu de mémoire : quatorze jours, deux semaines exactes, fixent le jour de la semaine de chacun). Les voisins ne tombent jamais avec Le jongleur, Le chemin ni L’œil du peintre (séances de plus de dix minutes).
- Message du jour : sept modèles dans `unMessage`, un type différent chaque jour. Ajouter un modèle : 4 informations au départ, 6 au-dessus du niveau 3, 8 au-dessus du niveau 8, une question `cle` pour ce que `rep` révèle, et changer le modulo (premier avec 4, sinon les messages gardés seraient toujours du même type).
- Un message est gardé longtemps tous les quatre jours au plus (`aGarder`), puis revu à 7 et 30 jours (`REVOIR`). `rep` sert à le reconnaître : jamais deux fois le même en cours.

### Niveaux et difficulté

- Niveaux de 1 à 15 par jeu, à virgule (`niveauFin`), réglés pour viser 85 % de réussite (`CIBLE`) : `pasNiveau` = (score − 85) / 10, entre −2 et +1,2. Montée rapide (`elan`) : la 2e puis la 3e partie d'affilée à 90 points ou plus comptent ×2 puis ×2,5, au plus +3 niveaux par partie. `nuance(id)` tire le niveau de chaque énigme entre les deux entiers voisins. `S.hist` enregistre le niveau réellement joué, `durci` compris.
- Difficulté pendant la partie (`rythme`) dans Et ensuite ?, La matrice, Les chances et Les voisins (niveaux 1 à 3 seulement, une seule énigme ensuite) : à partir de deux réussites d'affilée, chaque réussite durcit la question suivante, une erreur l'allège. Appeler `ry.niveau()` une fois par question, `ry.noter(score)` après, et renvoyer `durci: ry.durci()` : `noter` en tient compte, pour ne pas punir des questions plus dures.
- Un indice plafonne la réponse à 60 points (`AVEC_INDICE`).
- Les voisins : deux énigmes jusqu'au niveau 6 (du niveau 4 au niveau 6, la seconde seulement après moins de 60 secondes de réflexion, `SECONDE`). Le temps nuance la note : 100 points jusqu'à la moitié du temps, puis jusqu'à 80 (`pointsVoisins`). Avec une seule énigme, le jeu renvoie `poids: .6` : le niveau bouge moins et sans `elan`.
- Le jongleur : la part de calculs justes multiplie la note (40 % des points au niveau du hasard, plein tarif dès 90 %). Une lettre de plus aux niveaux impairs, des calculs plus durs aux niveaux pairs (`jongle`). Chaque série réussie ajoute une lettre ; `durci` compte deux niveaux par lettre, sinon dépasser son niveau faisait redescendre.
- Le chemin et Aller-retour : `planChemin` et `planChiffres` donnent les longueurs, toutes différentes d'un niveau à l'autre. `durci` compte 0,6 case ou un demi-chiffre par niveau, et un raté plus long que prévu à ce niveau garde 45 points (`RATE`) : dépasser son niveau ne fait jamais redescendre.
- Les chances : `PLAN_CHANCES` donne, par niveau, les pourcentages possibles et l'écart minimal entre les réponses. Trois paliers : nombres donnés, à compter (le niveau 7 fait aussi compter l'autre groupe), de tête ; les nombres repartent plus simples à chaque palier. Les points dessinés aident jusqu'au niveau 5, puis viennent après la réponse. Une question ratée deux niveaux au-dessus du joueur garde 30 points.
- Déjà vu : le fond jaune signale un oubli ; un appui à partir de là ne compte plus, sinon l'attendre donnait 100 points.
- La règle secrète : `REGLES_SECRETES` va de la plus facile à la plus difficile, `PLAN_REGLE` donne la tranche et les essais. Six suites à ranger, 2 à 4 Dax ; chaque fausse piste courante s’y trompe deux fois, chaque moitié d’une règle double une fois (`suitesSecretes`). Barème `POINTS_REGLE` : au hasard, environ 16 points. Le texte d’une règle doit dire le cas des égaux et du zéro. Délais `TEMPS_CHERCHER`, `TEMPS_CLASSER`, `DEUXIEME_REGLE` : 3 minutes au plus, hors rédaction et corrections.
- Le pliage : les trous viennent des symétries (`deplier`), jamais écrits à la main. Les quatre feuilles sont la bonne, la bonne avec un trou déplacé, et ces deux-là vues sur un autre axe (`SYMETRIES`) ; les quatre figures croisent deux formes et leur reflet. Ainsi les choix seuls ne disent rien : ne pas revenir à des leurres tous dérivés de la bonne réponse. `PLAN_FEUILLE` et `PLAN_FIGURE` : quinze couples différents. 30 secondes par manche (`TEMPS_PLI`).
- `BUDGET` limite la durée de Et ensuite ?, de La matrice, des Chances et du Pliage ; Les voisins a sa propre limite de temps. Le temps passé dans `expliquer` ne compte pas (`tempsJoue`) : écrire sa règle ne doit jamais coûter une question.
- Et ensuite ? : `regles` va de la plus simple à la plus difficile, et chaque niveau y prend une tranche différente. Ajouter une règle à sa place, puis revoir les tranches : deux niveaux de suite ne doivent jamais proposer les mêmes règles.
- Les voisins : le nombre de possibilités ne baisse jamais d'un niveau au suivant. Aux niveaux 1 et 2, un indice donne directement une maison. Trois essais, annoncés ; revérifier la même réponse n'en coûte pas.
- Le baratin : `PLAN_BARATIN` donne les procédés possibles et le nombre de messages de chaque difficulté (quinze réglages différents). Au moins deux honnêtes et deux trompeurs dans les six premiers messages, proportion jamais annoncée. Note (`noteBaratin`) : tout croire et tout soupçonner valent 25. Quatre réponses tirées de la même façon que le message soit honnête ou non ; au niveau 1, la troisième (bouc émissaire) n’est jamais la bonne. Temps par message selon sa longueur, correction passée seule après 7 s : 2 min 30 au plus. Un message ne doit avoir qu’une lecture défendable ; longueur et ponctuation restent comparables entre les deux sortes (contrôlé par les tests). Pas de politique, religion, santé, personne, marque ni groupe réel.
- L’œil du peintre : par peintre, cinq tableaux d’apprentissage (rôle A) et dix réservés au test (T), jamais montrés avant. Quand ils sont épuisés, les tableaux revus sont signalés dans le détail et restent hors de la mesure. Jamais deux tableaux du même peintre à la suite à l’apprentissage. Le nom du fichier et le texte alternatif ne donnent pas le peintre avant la réponse. Un nouveau tableau : recadrer signature et cadre, WebP, 4 Mo au total au plus, l’ajouter à `peintre.js` et à `sw.js`.
- Bilan du mois tous les 28 jours : ne pas en faire un jeu, ne pas afficher les corrections, garder la difficulté fixe, sinon les bilans ne se comparent plus.

### Énoncés et réponses

- Jamais de répétition dans une même partie : tout tirage passe par `p.inedit(fab, cles)`, où `cles` liste ce qui ne doit pas revenir (énoncé, réponse, puis règle). Exceptions voulues : les calculs ratés du Sprint et les mots ratés du Carnet. Un tirage direct avec `rnd` ou `pioche` dans une boucle de questions est presque toujours une erreur.
- Rappel écrit d'abord (`rappelLibre`), puis quatre choix pour la moitié des points : message, Le palais, prénoms, atelier de mémoire. `memeReponse` tolère accents, articles, une faute de frappe (deux lettres inversées comptent pour une) et une réponse abrégée (« Eiffel »), mais reste strict sur les nombres et refuse tout autre mot du jeu, à la place ou en plus du bon (`motsConnus`), ainsi qu'un mot trop vague seul (`MOTS_FAIBLES`, `VERBE`) : une nouvelle liste de réponses doit être ajoutée à `motsConnus`. Dans `citer`, plusieurs éléments écrits d'un coup comptent chacun pour un essai. Et deux mots d'une même liste ne doivent pas se ressembler à une ou deux lettres près, ni partager un mot utile (« vers l'est » et « vers l'ouest » étaient confondus à cause de « vers »).
- La matrice : les réponses viennent de `GRILLES_REP`, où chaque valeur est aussi fréquente que les autres. Des leurres fabriqués en changeant un détail de la bonne case la rendaient devinable (98 % au niveau 15 sans lire la grille).
- Et ensuite ? : les leurres viennent de `autour`, qui tire au sort le rang de la bonne réponse parmi les quatre choix. Des leurres toujours plus grands la rendaient devinable (57 % au lieu de 25 %).
- Les chances : les quatre réponses forment un carré, deux numérateurs et deux totaux. Le bon numérateur est aussi souvent le plus petit que le plus grand (`petit`). Avant, la bonne était presque toujours la seule dont le total manquait dans l'énoncé (84 %).
- Et ensuite ? : deux suites croisées demandent sept nombres montrés, sinon deux réponses se défendent. Les motifs de gommettes sont montrés deux fois en entier, et les quatre choix croisent deux formes et deux couleurs déjà vues : une seule des deux ne suffit pas.
- `expliquer` : dans les jeux de logique, le joueur formule la règle avant de la lire. Jamais de points. Ne pas l'ajouter à L'atelier de calcul : la méta-analyse sur les exemples résolus y trouve un effet négatif.
- Un calcul raté au Sprint est gardé dans `S.rates` et revient jusqu'à trois réussites espacées.
- Le carnet : révisions à 1, 3, 7, 16, 35 et 90 jours (`PALIERS`) ; une erreur ramène à un jour. Seul le premier essai compte. `memeMot` pardonne une faute de frappe, sauf si elle donne un autre mot espagnol (`AUTRES_ES`, hijo et hija). `motsDus` donne les plus pressés d'abord (`urgence`). `PLAN_CARNET` : un mot de plus à chaque niveau ; plus de mots nouveaux ferait prendre du retard aux révisions.
- Les présentations : `PLAN_VISAGES` donne personnes, passions et temps ; deux niveaux ne sont jamais pareils.

### Techniques et ateliers

- Écran d'avant-jeu : il doit rester léger. La technique est cachée derrière l'ampoule (`ampoule`) et prend la place de l'étude quand on l'ouvre ; elle s'ouvre seule si le joueur vient de la page Techniques. Hors atelier, une technique jamais ouverte n'est pas comptée (`noterTech`). `j.techVue` : ouverte avant le message du jour.
- Technique acquise après 3 parties à 80 points ou plus (`ACQUISE`).
- La technique du jour est fixée dans `j.atelier` dès l'ouverture de la journée, pour annoncer le besoin à l'accueil. `choisirAtelier` : technique ratée, puis nouvelle, puis la moins acquise. `S.ateliers` retient ce qui a été exercé à l'atelier ; voir la carte d'une technique dans un autre jeu ne compte pas.
- Atelier de mémoire : exemple, essai guidé, essai seul, deux cas qui servent de détour, puis rappel. Score : 20 % guidé, 20 % détour, 60 % rappel seul. Le détour (`CAS`) fait appliquer la technique du jour, puis une autre déjà travaillée ; demander quelle technique convient se devinait à coup sûr. Les propositions d'un cas parlent du même sujet, sans objet d'`ACHATS`. `TAILLE` donne la quantité par niveau ; à quantité égale, `tempsSeul` raccourcit le temps.
- L'atelier de calcul enseigne les techniques de `TOURS` : trois ouvertes au niveau 1, puis une par niveau (`TECH_JEU.atelier`). Les nombres grandissent à chaque niveau (`au` dans `gen(n)`), avec au moins sept calculs différents par technique. L'exemple montre le geste puis la raison (`pq`). Si `gen` ne produit que des calculs où une autre technique convient aussi, `calculPour` n'en trouve aucun de valable : vérifier chaque ajout.
- L'atelier de calcul, partie mélangée : on choisit le calcul plus simple qui donne le même résultat, jamais un nom de technique (le signe du calcul le donnait : 100 % aux trois premiers niveaux). `PLUS_SIMPLE` donne, pour le début et la fin du calcul, le bon morceau puis des erreurs classiques, certaines plus grandes et d'autres plus petites ; `simplifier` les croise en quatre choix et écarte ceux qui tombent juste.
- L'atelier de calcul : les quatre questions de choix portent sur la technique du jour et trois autres, connues d'abord, puis ouvertes à ce niveau. Au tout début, celle du jour revient deux fois, jamais d'affilée.
- Ajouter une technique à l'atelier : `TECH`, `TECH_JEU.memo` ou `.atelier`, un seul besoin dans `BESOINS`, puis `MEMO`, `TAILLE` et `CAS` (mémoire) ou `TOURS`, `PLUS_SIMPLE` et `SITUATIONS` (calcul).
- `ACHATS` n'a aucun article commun avec `COURSES`, et les mots étrangers sont en italien, pour ne brouiller ni le message du jour ni Le carnet.

## À améliorer

- Les voisins : à partir du niveau 7, une seule énigme fait encore toute la note (environ 73 points en moyenne pour un joueur simulé stable, 66 avant les changements du 28/12/2026).
- Durée réelle de la séance à comparer aux durées simulées, à partir de `j.duree`.

## Ajouter un jeu

1. Écrire `async jouer(p, niveau, technique)`, qui renvoie `{ score, detail, m, tech, durci }`. `m` est la mesure brute suivie dans Progrès, `tech` la technique qui aurait évité les erreurs ; `durci` l'écart de difficulté si le jeu s'ajuste en cours de partie (`rythme`) ; les trois sont facultatifs.
2. L'ajouter à `JEUX`, `SCIENCE`, `TECH_JEU` et `programme()`, et corriger le nombre de jeux sur la page Science.
3. Tirer chaque question avec `p.inedit`.
4. Passer par `p.attendre`, `p.joueur`, `p.choix`, etc. : ils s'arrêtent quand on quitte la partie. Pour chronométrer, `p.minuteur(ms, f)` et `horloge()`, jamais `setTimeout` ni `Date.now()` : sinon la pause ne les arrête pas.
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
- Plusieurs onglets : `sauver()` n'écrase jamais ce qu'un autre onglet a écrit, il relit (`reprendre`), et la partie en cours ici s'arrête. `sauver(true)` force, pour l'import seulement.
- `S.exporte` : date de la dernière copie dans un fichier, rappelée à l'accueil après dix séances. Peut manquer.
- La progression des joueurs est réelle : tout changement de format passe par une migration dans `adapter()`, sans perdre `jours` ni `hist`.
- Les champs ajoutés plus tard (`S.tech`, `S.conseil`) peuvent manquer : toujours prévoir leur absence.
- `S.archives` (messages gardés), `S.garde` (date du dernier), `S.rates` (calculs ratés), `S.bilans` : absents dans les anciennes sauvegardes.
- `S.baratin` : repères des messages du Baratin déjà vus (`cleMessage`), absent dans les anciennes sauvegardes.
- `S.peintre` : `{ vus, p }`, tableaux de test déjà montrés et retour espacé de chaque peintre, absent dans les anciennes sauvegardes.
- `S.regles` : les douze dernières règles vues dans La règle secrète, absent dans les anciennes sauvegardes.
- `j` (`S.jours[date]`) : `duree` est la durée réelle de la séance, pauses exclues ; `techVue` peut manquer.
- `S.ateliers` : `{ technique: { n, s, j } }`, absent dans les anciennes sauvegardes.
- `S.mots` : le vocabulaire du Carnet, `{ mot: { b: palier, j: date de révision } }`. Absent dans les anciennes sauvegardes.

## Style

- Univers de gommettes : aplats de couleurs vives, formes simples, titres en Poppins ExtraBold, textes en Figtree.
- Une couleur par domaine : mémoire bleu, vitesse violet, calcul rouge, logique vert.
- Pas d'emoji comme icône, pas de dégradé dans le texte, pas de petit surtitre au-dessus des titres.
- Contraste d'au moins 4,5, focus visible, clavier utilisable, `prefers-reduced-motion` respecté.
- Lecteur d'écran : une gommette dit sa forme et sa couleur (`nomGommette`), une case de La matrice aussi son nombre et son fond (`FONDS`). Nouvelle couleur dans `C` : l'ajouter à `NOM_COULEUR`.
- Un chiffre tapé se lit avec `chiffre(e)`, jamais `e.key` : sur un clavier français, la rangée du haut donne « & é " » sans Maj.
- La façon de compter les points est annoncée : `points` dans `JEUX` (une ligne courte avant la partie, ou une fonction du niveau) ou sur l'écran de règle du jeu.
- Au clavier : une touche qui répond appelle `e.preventDefault()`, sinon elle s'écrit dans le champ suivant. Un écran redessiné après un clic replace le focus (`viser`, dans Les voisins). Le chemin se joue avec les flèches et Entrée.
- Prénoms dans une phrase : `deNom` et `queNom`, jamais « de » ou « que » écrits à la main.
- Sur téléphone, « Jouer » et « Vérifier » restent fixés en bas de l'écran.
- Les voisins, à cinq maisons : six lettres au plus pour un prénom ou un animal (`BETES`), sinon le mot est coupé sur téléphone.
- Les polices sont réduites à certains caractères : `→` n'y est pas, utiliser `icone('fleche')`.
- `h`, `vider` et `consigne` posent les espaces insécables ; avec `textContent`, passer par `fr()`.

## Tester

Avant chaque publication : `node tests/tester.mjs` (Node 22 et un navigateur Chromium, rien à installer, moins d’une minute). Il contrôle la syntaxe, les noms globaux en double, `sw.js`, les réponses devinables, les listes de mots, les 19 jeux aux niveaux 1, 8 et 15 sur ordinateur et téléphone (erreurs, débordements, texte caché), des séances entières et leur durée, les onglets, le bouton Retour et la pause. `tests/joueur.js` est le joueur simulé : un jeu qui utilise `p.joueur` directement doit y être ajouté (`agir`).

Un seul navigateur à la fois : six lancés ensemble ont saturé la mémoire du PC.

À vérifier en plus, à la main :

- regarder les écrans touchés, en 1366 × 768 et en 375 px de large ;
- si `unMessage` change, contrôler les modèles à tous les niveaux : quatre choix distincts, chaque réponse présente dans le texte ;
- si `MEMO` change, vérifier que chaque question a au moins trois réponses distinctes, dont la bonne ;
- si `TOURS` change, tirer quelques milliers de calculs par technique et contrôler résultat, étapes et leurres ;
- si un jeu change, simuler plusieurs centaines de parties en remplaçant les méthodes de `Partie` (réponses lues dans `p.solution`) et vérifier : aucune répétition, bonne réponse toujours proposée, une seule réponse défendable, bonne réponse non devinable à partir des seuls choix ;
- la durée, si un jeu ou un écran s'allonge. Simulée le 28/12/2026 : 7 minutes en moyenne avec un joueur moyen, 8 avec un joueur lent, moins de 10 au plus.

**Toujours tester dans un profil de navigateur séparé.** Un onglet de test accéléré, resté ouvert, a déjà fait croire que Le chemin et Aller-retour étaient cassés.
