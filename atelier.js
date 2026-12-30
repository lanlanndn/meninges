'use strict';
/* L'atelier du jour : un besoin concret, une technique pour y répondre, puis des exercices.
   Deux jeux derrière, un jour sur deux : memo (mémorisation, ici) et atelier (calcul mental, dans jeux.js). */
const estAtelier = id => id === 'memo' || id === 'atelier';

/* nom : le besoin. cas : la situation de départ. t : les techniques qui y répondent ; chacune n'a qu'un seul besoin. */
const BESOINS = [
  { d: 'memo', nom: 'Retenir un numéro de téléphone', cas: 'On te dicte un numéro et tu n’as rien pour le noter.', t: ['regrouper'] },
  { d: 'memo', nom: 'Retenir une liste d’achats', cas: 'Tu pars au magasin sans ta liste.', t: ['histoire', 'lieux', 'crochets'] },
  { d: 'memo', nom: 'Retenir des noms', cas: 'On te présente plusieurs personnes à la suite.', t: ['detail'] },
  { d: 'memo', nom: 'Penser à faire quelque chose', cas: 'Tu te dis « il faudra que j’y pense », puis tu oublies.', t: ['quand'] },
  { d: 'memo', nom: 'Apprendre un mot étranger', cas: 'Tu lis un mot nouveau et tu veux encore le savoir demain.', t: ['image'] },
  { d: 'memo', nom: 'Retenir une suite dans l’ordre', cas: 'Des étapes, des planètes, des dates : c’est l’ordre qui compte.', t: ['initiales'] },
  { d: 'memo', nom: 'Retenir un code', cas: 'Un digicode, un cadenas, un casier : des chiffres sans aucun sens.', t: ['formes', 'consonnes'] },
  { d: 'memo', nom: 'Parler sans tes notes', cas: 'Tu as un exposé à faire et tu veux regarder les gens, pas ta feuille.', t: ['idees'] },
  { d: 'memo', nom: 'Retenir ce que tu lis', cas: 'Tu lis un article intéressant. Demain, il n’en restera presque rien.', t: ['pourquoi'] },
  { d: 'atelier', nom: 'Additionner de tête', cas: 'Deux prix, deux durées : tu veux le total sans sortir ton téléphone.', t: ['dizaine'] },
  { d: 'atelier', nom: 'Calculer ce qui reste', cas: 'Un budget, une durée : combien reste-t-il ?', t: ['decaler'] },
  { d: 'atelier', nom: 'Calculer une remise', cas: 'L’étiquette annonce un pourcentage. Combien gagnes-tu vraiment ?', t: ['dix', 'echange'] },
  { d: 'atelier', nom: 'Multiplier de tête', cas: 'Plusieurs places, plusieurs parts : il faut multiplier, vite et juste.', t: ['fois5', 'fois9', 'doubler', 'decouper', 'onze'] },
  { d: 'atelier', nom: 'Partager une addition', cas: 'Le restaurant apporte une seule note pour toute la table.', t: ['div5'] },
  { d: 'atelier', nom: 'Payer plusieurs articles', cas: 'Plusieurs articles au même prix : combien vas-tu payer ?', t: ['rond', 'vingtcinq'] },
  { d: 'atelier', nom: 'Calculer une surface', cas: 'Une pièce, un jardin : combien de mètres carrés ?', t: ['moitie', 'carre5', 'autour'] },
];
const besoinDe = t => BESOINS.find(b => b.t.includes(t));

/* S.ateliers[technique] = { n: fois travaillée, s: dernier score, j: date }. Voir une technique sur la carte
   d'un autre jeu ne compte pas : ici, on veut l'avoir vraiment exercée.
   Ordre : une technique ratée récemment, puis une nouvelle, puis la moins acquise, la plus ancienne d'abord. */
function choisirAtelier(id, besoin) {
  const A = S.ateliers || {}, ok = t => Math.min(ACQUISE, S.tech?.[t]?.ok || 0);
  let l = TECH_JEU[id].filter(([, n]) => n <= niveau(id)).map(([t]) => t);
  if (besoin) { const x = l.filter(t => besoin.t.includes(t)); l = x.length ? x : besoin.t.slice(0, 1); }
  const v = S.conseil?.[id];
  if (v && l.includes(v) && (A[v]?.n || 0) < 3 && !(A[v]?.s >= 80)) return v;
  return l.find(t => !A[t]) || [...l].sort((a, b) => ok(a) - ok(b) || (A[a].j < A[b].j ? -1 : A[a].j > A[b].j ? 1 : A[a].n - A[b].n))[0];
}
function noterAtelier(t, score) { const a = (S.ateliers ||= {})[t] ||= { n: 0 }; a.n++; a.s = score; a.j = cleJour(); sauver(); }

/* ================= CALCUL : LA SITUATION RÉELLE =================
   Quatre énoncés par technique, dont deux tirés à chaque partie, à partir du calcul { a, b } fabriqué par TOURS. */
const SITUATIONS = {
  dizaine: [x => `Un livre à ${x.a} € et un jeu à ${x.b} €. Combien en tout ?`, x => `${x.a} minutes de marche ce matin, ${x.b} ce soir. Combien en tout ?`, x => `${x.a} pages lues hier et ${x.b} aujourd’hui. Combien de pages ?`, x => `${x.a} km le matin, ${x.b} km l’après-midi. Quelle distance ?`],
  decaler: [x => `Tu as ${x.a} € et tu en dépenses ${x.b}. Combien reste-t-il ?`, x => `Un film dure ${x.a} minutes et tu en as vu ${x.b}. Combien en reste-t-il ?`, x => `Le parking a ${x.a} places et ${x.b} sont prises. Combien de libres ?`, x => `Il y a ${x.a} km à faire et tu en as fait ${x.b}. Combien en reste-t-il ?`],
  fois5: [x => `Cinq places à ${x.a} € chacune. Quel est le total ?`, x => `Cinq cartons de ${x.a} livres. Combien de livres ?`, x => `Tu mets ${x.a} € de côté par mois. Combien en cinq mois ?`, x => `Cinq trajets de ${x.a} km. Combien de kilomètres ?`],
  fois9: [x => `Neuf mensualités de ${x.a} €. Combien en tout ?`, x => `Neuf rangées de ${x.a} chaises. Combien de chaises ?`, x => `Neuf boîtes de ${x.a} biscuits. Combien de biscuits ?`, x => `Tu cours ${x.a} minutes, neuf jours de suite. Combien de minutes ?`],
  doubler: [x => `${x.b} personnes paient ${x.a} € chacune. Combien en tout ?`, x => `${x.b} cartons de ${x.a} verres. Combien de verres ?`, x => `${x.b} étages de ${x.a} marches. Combien de marches ?`, x => `${x.b} semaines à ${x.a} € de courses. Combien en tout ?`],
  decouper: [x => `${x.a} nuits à ${x.b} € la nuit. Quel est le total ?`, x => `${x.a} boîtes de ${x.b} vis. Combien de vis ?`, x => `${x.a} jours à ${x.b} km par jour. Combien de kilomètres ?`, x => `${x.a} pots de peinture à ${x.b} €. Quel est le total ?`],
  onze: [x => `Onze joueurs paient ${x.a} € chacun. Combien en tout ?`, x => `Onze cars de ${x.a} places. Combien de places ?`, x => `Onze pages de ${x.a} lignes. Combien de lignes ?`, x => `Onze repas à ${x.a} €. Combien en tout ?`],
  div5: [x => `Une addition de ${x.a} € à partager à cinq. Combien chacun ?`, x => `${x.a} photos à répartir dans cinq albums. Combien par album ?`, x => `${x.a} km en cinq étapes égales. Combien par étape ?`, x => `${x.a} € gagnés en cinq jours, autant chaque jour. Combien par jour ?`],
  dix: [x => `Un article à ${x.b} €, remise de ${x.a} %. De combien baisse le prix ?`, x => `${x.a} % de tes ${x.b} photos sont floues. Combien de photos ?`, x => `Tu gagnes ${x.b} € et tu en épargnes ${x.a} %. Combien mets-tu de côté ?`, x => `${x.a} % des ${x.b} places du train sont vides. Combien de places ?`],
  echange: [x => `Un article à ${x.b} €, remise de ${x.a} %. De combien baisse le prix ?`, x => `${x.a} % des ${x.b} invités sont absents. Combien d’absents ?`, x => `${x.a} % des ${x.b} questions sont difficiles. Combien de questions ?`, x => `Tu as lu ${x.a} % d’un livre de ${x.b} pages. Combien de pages ?`],
  rond: [x => `${x.b} articles à ${x.a} €. Combien vas-tu payer ?`, x => `${x.b} boîtes de ${x.a} clous. Combien de clous ?`, x => `${x.b} tours de piste de ${x.a} secondes. Combien de secondes ?`, x => `${x.b} sacs de ${x.a} kilos. Combien de kilos ?`],
  vingtcinq: [x => `${x.a} entrées à 25 €. Combien vas-tu payer ?`, x => `${x.a} paquets de 25 feuilles. Combien de feuilles ?`, x => `${x.a} longueurs dans un bassin de 25 mètres. Combien de mètres ?`, x => `${x.a} séances de 25 minutes. Combien de minutes ?`],
  moitie: [x => `Une terrasse de ${x.a} mètres sur ${x.b}. Combien de mètres carrés ?`, x => `${x.a} mètres carrés de parquet à ${x.b} € le mètre carré. Quel prix ?`, x => `${x.a} heures de travail à ${x.b} € de l’heure. Quel prix ?`, x => `${x.a} plateaux de ${x.b} verres. Combien de verres ?`],
  carre5: [x => `Un terrain carré de ${x.a} mètres de côté. Combien de mètres carrés ?`, x => `${x.a} rangées de ${x.a} arbres. Combien d’arbres ?`, x => `Une place carrée de ${x.a} dalles de côté. Combien de dalles ?`, x => `${x.a} caisses de ${x.a} oranges. Combien d’oranges ?`],
  autour: [x => `Un jardin de ${x.a} mètres sur ${x.b}. Combien de mètres carrés ?`, x => `${x.a} rangées de ${x.b} sièges. Combien de sièges ?`, x => `${x.a} cartons de ${x.b} livres. Combien de livres ?`, x => `${x.a} jours à ${x.b} € par jour. Combien en tout ?`],
};

/* ================= MÉMOIRE : LA MATIÈRE ================= */
/* Aucun article commun avec COURSES : la liste de l'atelier ne doit pas brouiller le message du jour. */
const ACHATS = ['une éponge', 'un balai', 'une ampoule', 'un cadenas', 'une passoire', 'un arrosoir', 'un coussin', 'une casserole', 'un tournevis', 'un rideau', 'un cintre', 'une poubelle', 'un tapis', 'une agrafeuse', 'un parasol', 'un pinceau', 'une corde', 'un miroir', 'une louche', 'un réveil', 'un thermomètre', 'un hamac', 'un entonnoir', 'une nappe'];
const CROCHETS = ['un nain', 'un feu', 'un roi', 'du plâtre', 'un singe', 'une saucisse', 'une chaussette', 'une truite', 'un œuf', 'de la réglisse'];
const DESSINS = ['une bague', 'une bougie', 'un cygne', 'une mouette', 'un voilier', 'un hameçon', 'une cerise', 'un boomerang', 'un bonhomme de neige', 'un ballon et son fil'];
const CONSONNES = ['S ou Z', 'T ou D', 'N', 'M', 'R', 'L', 'CH ou J', 'K ou G dur', 'F ou V', 'P ou B'];
const EN_MOTS = { 10: 'tasse', 14: 'taureau', 19: 'tapis', 21: 'note', 25: 'Noël', 29: 'nappe', 30: 'mousse', 31: 'moto', 34: 'mur', 35: 'malle', 36: 'mouche', 40: 'rose', 41: 'radeau', 43: 'rame', 45: 'rouleau', 47: 'roc', 49: 'robe', 50: 'lasso', 52: 'lune', 57: 'lac', 58: 'lave', 59: 'loupe', 60: 'chaise', 62: 'chaîne', 64: 'char', 65: 'châle', 69: 'jupe', 70: 'caisse', 72: 'canne', 74: 'gare', 75: 'école', 78: 'café', 79: 'cape', 80: 'vase', 81: 'fête', 84: 'phare', 85: 'voile', 87: 'phoque', 91: 'botte', 92: 'panneau', 94: 'poire', 95: 'balle', 96: 'bûche', 97: 'bague' };
const ENDROITS = ['le casier', 'la chambre', 'le quai', 'le vestiaire', 'la table', 'la place de parking', 'le bureau', 'la boîte aux lettres'];
const PORTES = ['La porte de l’immeuble', 'Le cadenas du vélo', 'L’alarme de la maison', 'La valise', 'Le portail du jardin'];
/* repère, action, question : « quand [repère], je [action] ». */
const MOMENTS = [['je pose ma tasse du matin', 'appeler le dentiste'], ['je ferme la porte d’entrée', 'sortir la poubelle'], ['j’enlève mes chaussures', 'arroser les plantes'], ['je monte dans le bus', 'réserver le train'], ['je me brosse les dents', 'préparer mon sac'], ['je passe devant la mairie', 'poster la lettre'], ['j’allume l’ordinateur', 'payer la facture'], ['je m’assois à table', 'prendre mon médicament'], ['je croise ma voisine', 'rapporter le parapluie'], ['je range les courses', 'vérifier les piles du détecteur'], ['je branche mon téléphone', 'sauvegarder mes photos'], ['je sors de la douche', 'étendre le linge'], ['j’ouvre les volets', 'nourrir le poisson'], ['je remplis la bouilloire', 'écrire à ma cousine'], ['je mets mon manteau', 'emporter le colis'], ['je coupe la télévision', 'fermer le gaz']];
/* italien, français, ce que le son évoque. */
const ITALIEN = [['la scarpa', 'la chaussure', 'une écharpe'], ['il cane', 'le chien', 'une canne'], ['la gonna', 'la jupe', 'une gomme'], ['la farfalla', 'le papillon', 'farfelu'], ['il topo', 'la souris', 'une taupe'], ['la nonna', 'la grand-mère', 'une nonne'], ['il burro', 'le beurre', 'un bourricot'], ['la mela', 'la pomme', 'un melon'], ['il pesce', 'le poisson', 'une pêche'], ['il gufo', 'le hibou', 'un gouffre'], ['la cipolla', 'l’oignon', 'six poules'], ['la volpe', 'le renard', 'un vol de poules'], ['il letto', 'le lit', 'du lait'], ['il coltello', 'le couteau', 'de la colle'], ['il sasso', 'le caillou', 'un sac'], ['la strega', 'la sorcière', 'le stress'], ['la scala', 'l’escalier', 'une escalade'], ['la rana', 'la grenouille', 'une rainette']];
const ORDRES = [['Les phases de la mitose', 'Prophase', 'Métaphase', 'Anaphase', 'Télophase'], ['Les vertèbres, de haut en bas', 'Cervicales', 'Thoraciques', 'Lombaires', 'Sacrum', 'Coccyx'], ['Les dynasties des rois de France', 'Mérovingiens', 'Carolingiens', 'Capétiens directs', 'Valois', 'Bourbons'],
  ['Les préfixes, du plus petit au plus grand', 'Kilo', 'Méga', 'Giga', 'Téra', 'Péta', 'Exa'], ['Les périodes de l’ère primaire', 'Cambrien', 'Ordovicien', 'Silurien', 'Dévonien', 'Carbonifère', 'Permien'], ['Le classement des êtres vivants', 'Règne', 'Embranchement', 'Classe', 'Ordre', 'Famille', 'Genre', 'Espèce'],
  ['Les couleurs de l’arc-en-ciel', 'Rouge', 'Orange', 'Jaune', 'Vert', 'Bleu', 'Indigo', 'Violet'], ['Les planètes depuis le Soleil', 'Mercure', 'Vénus', 'Terre', 'Mars', 'Jupiter', 'Saturne', 'Uranus', 'Neptune'], ['Les présidents depuis 1959', 'De Gaulle', 'Pompidou', 'Giscard d’Estaing', 'Mitterrand', 'Chirac', 'Sarkozy', 'Hollande', 'Macron'],
  ['Les périodes de l’histoire', 'Préhistoire', 'Antiquité', 'Moyen Âge', 'Temps modernes', 'Époque contemporaine'], ['Les océans, du plus grand au plus petit', 'Pacifique', 'Atlantique', 'Indien', 'Austral', 'Arctique'], ['Le trajet d’un aliment', 'Bouche', 'Œsophage', 'Estomac', 'Intestin', 'Côlon'],
  ['Le cycle de l’eau', 'Évaporation', 'Condensation', 'Précipitations', 'Infiltration'], ['Les éons de la Terre, du plus ancien au plus récent', 'Hadéen', 'Archéen', 'Protérozoïque', 'Phanérozoïque']];
const EXPOSES = [['Présenter ton club de randonnée', 'Qui nous sommes', 'Les sorties du mois', 'Le matériel à prévoir', 'La sécurité en montagne', 'Le prix de l’inscription', 'Le pot de bienvenue'], ['Proposer un compost dans l’immeuble', 'Nos poubelles débordent', 'Ce qu’on peut composter', 'L’endroit choisi dans la cour', 'La question des odeurs', 'Le tour de rôle', 'Le terreau pour les balcons'],
  ['Raconter ton voyage en Écosse', 'Le ferry de nuit', 'Les châteaux dans la brume', 'La panne de voiture', 'Le concert au pub', 'La plage déserte', 'Les photos du retour'], ['Demander un jour de télétravail', 'Mon poste aujourd’hui', 'Deux heures de trajet', 'Les tâches faisables à distance', 'Rester joignable', 'Un essai de trois mois', 'Le bilan ensemble'],
  ['Présenter un livre que tu as aimé', 'Le héros et son secret', 'Le village sous la neige', 'La trahison du frère', 'Un style très simple', 'Le passage qui fait rire', 'À qui l’offrir'], ['Organiser la fête des voisins', 'La date et la cour', 'Chacun apporte un plat', 'Les tables à emprunter', 'La musique jusqu’à minuit', 'Les jeux pour les enfants', 'Le grand rangement'],
  ['Raconter tes débuts au potager', 'Un carré de deux mètres', 'Les limaces ont tout mangé', 'L’eau de pluie récupérée', 'La première tomate', 'Les conseils du voisin', 'Le plan de l’an prochain'], ['Défendre une piste cyclable', 'Trois accidents cette année', 'Le chemin de l’école', 'Les places de parking', 'Le coût des travaux', 'L’exemple de la ville voisine', 'Le vote du conseil'],
  ['Expliquer ton métier à des élèves', 'Mon réveil à cinq heures', 'Les outils que j’utilise', 'Une erreur qui m’a appris', 'Le travail en équipe', 'Les études à suivre', 'Vos questions'], ['Présenter une association de réparation', 'La montagne de déchets', 'L’atelier du samedi', 'Le grille-pain sauvé', 'Des bénévoles de tout âge', 'Ce qu’il nous manque', 'Comment nous rejoindre']];
/* fait, la question du rappel, réponse, leurres, raison. */
const FAITS = [
  ['Le miel se conserve pendant des années.', 'Quel aliment se garde des années dans son pot ?', 'le miel', ['le beurre', 'la confiture', 'le yaourt'], 'Il contient trop peu d’eau pour que les microbes s’y développent.'],
  ['Les flamants roses naissent gris.', 'De quelle couleur naissent les flamants roses ?', 'gris', ['roses', 'blancs', 'noirs'], 'Le rose vient de ce qu’ils mangent, petit à petit.'],
  ['La tour Eiffel est un peu plus haute en été.', 'Quel monument est un peu plus haut en été ?', 'la tour Eiffel', ['l’Arc de Triomphe', 'Notre-Dame', 'le Panthéon'], 'Le fer se dilate à la chaleur.'],
  ['Sur Vénus, un tour sur soi dure plus longtemps qu’une année.', 'Quelle planète met plus d’un an à tourner sur elle-même ?', 'Vénus', ['Mars', 'Jupiter', 'Saturne'], 'Elle tourne très lentement sur elle-même, mais fait le tour du Soleil en 225 jours.'],
  ['Au-dessus de l’Atlantique, l’avion va plus vite vers l’est.', 'Au-dessus de l’Atlantique, vers où l’avion va-t-il plus vite ?', 'l’est', ['l’ouest', 'le nord', 'le sud'], 'De forts vents d’altitude soufflent d’ouest en est et le poussent.'],
  ['L’hippopotame fabrique un liquide rouge sur sa peau.', 'Quel animal fabrique un liquide rouge sur sa peau ?', 'l’hippopotame', ['le rhinocéros', 'le crocodile', 'l’éléphant'], 'Ce liquide protège sa peau nue du soleil.'],
  ['En montagne, l’eau bout avant cent degrés.', 'Où l’eau bout-elle avant cent degrés ?', 'en montagne', ['au bord de la mer', 'dans une grotte', 'dans le désert'], 'L’air y appuie moins fort sur l’eau, qui devient vapeur plus facilement.'],
  ['Le jaune des feuilles d’automne est déjà là en été.', 'Quelle couleur d’automne est déjà dans la feuille en été ?', 'le jaune', ['le bleu', 'le violet', 'le noir'], 'Le vert la cache. Quand il disparaît, on la voit enfin.'],
  ['Le squelette du requin est en cartilage.', 'En quoi est le squelette du requin ?', 'en cartilage', ['en os', 'en corne', 'en ivoire'], 'Le cartilage est plus léger que l’os, ce qui l’aide à ne pas couler.'],
  ['Le sel empêche la route de geler à zéro degré.', 'Que répand-on pour que la route ne gèle pas à zéro degré ?', 'du sel', ['du sucre', 'de la craie', 'du plâtre'], 'L’eau salée gèle à une température plus basse que l’eau pure.'],
  ['La bosse du dromadaire contient de la graisse.', 'Que contient la bosse du dromadaire ?', 'de la graisse', ['de l’eau', 'du sang', 'de l’air'], 'C’est sa réserve d’énergie pour les longs trajets sans nourriture.'],
  ['Le koala dort une vingtaine d’heures par jour.', 'Quel animal dort une vingtaine d’heures par jour ?', 'le koala', ['le kangourou', 'le castor', 'le renard'], 'Ses feuilles d’eucalyptus nourrissent très peu : il économise ses forces.'],
  ['La pieuvre a trois cœurs.', 'Quel animal a trois cœurs ?', 'la pieuvre', ['la méduse', 'le homard', 'la baleine'], 'Deux envoient le sang vers les branchies, le troisième vers le reste du corps.'],
  ['Le chat ne sent pas le goût du sucre.', 'Quel goût le chat ne sent-il pas ?', 'le sucré', ['le salé', 'l’amer', 'l’acide'], 'Il lui manque une partie du capteur du sucre. Un pur carnivore n’en a pas besoin.'],
  ['Les pas des astronautes sont encore marqués sur la Lune.', 'Où les pas des astronautes sont-ils encore marqués ?', 'sur la Lune', ['au Groenland', 'en Antarctique', 'au Sahara'], 'Il n’y a là-bas ni vent ni pluie pour les effacer.'],
  ['Les trous de la mie de pain sont faits par la levure.', 'Qu’est-ce qui fait les trous dans la mie de pain ?', 'la levure', ['le sel', 'la croûte', 'le four'], 'Elle se nourrit des sucres de la farine et rejette un gaz qui gonfle la pâte.'],
  ['Un oignon froid fait moins pleurer.', 'Comment doit être un oignon pour faire moins pleurer ?', 'froid', ['chaud', 'mûr', 'mouillé'], 'Le froid freine la formation du gaz qui pique les yeux.'],
  ['Au pôle Nord, le soleil ne se couche pas de tout l’été.', 'Où le soleil ne se couche-t-il pas de tout l’été ?', 'au pôle Nord', ['à l’équateur', 'au Japon', 'en Égypte'], 'La Terre est penchée : en été, ce côté reste tourné vers le Soleil.'],
  ['La girafe a sept vertèbres dans le cou, comme nous.', 'Quel animal au long cou y a autant de vertèbres que nous ?', 'la girafe', ['le cygne', 'l’autruche', 'le héron'], 'Les siennes sont très longues, mais pas plus nombreuses.'],
  ['Pour un botaniste, la tomate est un fruit.', 'Quel légume est un fruit pour un botaniste ?', 'la tomate', ['la carotte', 'le poireau', 'le radis'], 'Elle vient de la fleur et contient les graines.'],
  ['Vu de l’espace, le Soleil est blanc.', 'De quelle couleur est le Soleil vu de l’espace ?', 'blanc', ['jaune', 'orange', 'rouge'], 'Notre air disperse une partie du bleu, ce qui le fait paraître jaune.'],
  ['Le sel de la mer vient surtout des roches.', 'D’où vient surtout le sel de la mer ?', 'des roches', ['des algues', 'des poissons', 'des nuages'], 'La pluie les use, et les rivières emportent leurs sels jusqu’à la mer.'],
  ['La chouette peut tourner la tête de trois quarts de tour.', 'Quel animal tourne la tête de trois quarts de tour ?', 'la chouette', ['le pigeon', 'le lézard', 'le singe'], 'Ses yeux ne bougent presque pas : c’est la tête qui doit tourner.'],
  ['Les pneus sont noirs à cause du carbone.', 'Que contiennent les pneus qui les rend noirs ?', 'du carbone', ['du goudron', 'de la peinture', 'de l’encre'], 'Il rend le caoutchouc bien plus résistant à l’usure.'],
  ['L’abeille indique les fleurs en dansant.', 'Comment l’abeille indique-t-elle où sont les fleurs ?', 'en dansant', ['en bourdonnant', 'en piquant', 'en se posant'], 'Dans la ruche, l’angle de sa danse donne la direction, et sa durée la distance.'],
  ['Le saumon retrouve sa rivière à l’odeur.', 'Grâce à quel sens le saumon retrouve-t-il sa rivière ?', 'l’odorat', ['la vue', 'l’ouïe', 'le toucher'], 'Jeune, il a mémorisé l’odeur de l’eau où il est né.'],
];

/* ================= MÉMOIRE : LES EXERCICES =================
   ex : l'exemple, [situation, étape, étape…].
   tour(n, guide, avant) fabrique un exercice : { dit, vue, aide, ms, verif, q, liste }.
     guide = premier essai, avec les coups de pouce ; image = le joueur peut décrire son image.
     q : [{ t, bon, o }] réponse écrite puis reconnue ; num = réponse en chiffres ; choix = seulement un choix. */
const gras = (a, b) => h('li', {}, h('b', {}, a), b && ` : ${b}`);
const enListe = l => h('ul', { class: 'faits' + (l.length > 4 ? ' colonnes' : '') }, l);
const horsDe = (t, avant) => t.filter(x => !(avant || []).includes(x));
const nChiffres = l => { const s = [String(rnd(1, 9))]; while (s.length < l) { const d = String(rnd(0, 9)); if (d !== s.at(-1)) s.push(d); } return s.join(''); };
const paires = s => s.match(/..?/g);
const achats = (k, avant) => tirer(horsDe(ACHATS, avant), k);
const aLaListe = (l, extra) => ({ liste: l, garde: l, ...extra });
/* Quantité à retenir par niveau. Entre deux hausses, et une fois le maximum atteint, c'est le temps qui raccourcit (tempsSeul) :
   deux niveaux ne sont jamais pareils. */
const parTrois = (a, min, max) => n => borne(a + Math.floor(n / 3), min, max), parQuatre = (a, min, max) => n => borne(a + Math.floor(n / 4), min, max);
const TAILLE = { regrouper: n => borne(6 + 2 * Math.floor((n + 1) / 3), 6, 12), histoire: parTrois(4, 4, 9), lieux: parTrois(4, 4, 9), crochets: n => borne(3 + Math.floor(n / 2), 4, 10), detail: parTrois(3, 3, 7), quand: parTrois(3, 3, 7), pourquoi: parTrois(3, 3, 7), image: parTrois(3, 3, 8), initiales: parTrois(5, 5, 8), formes: parQuatre(1, 1, 3), consonnes: parQuatre(3, 3, 6), idees: parQuatre(4, 4, 6) };
const tempsSeul = (t, n) => { let k = 0; while (n - k > 1 && TAILLE[t](n - k - 1) === TAILLE[t](n)) k++; return 1 - .06 * k; };
const MEMO = {
  regrouper: {
    ex: ['471982', 'Coupe en paires : 47, 19, 82.', 'Accroche ce que tu peux : 47, le Lot-et-Garonne. 82, une année.', 'Redis les trois nombres, avec le même rythme.'],
    tour: (n, g) => { const l = g ? 6 : TAILLE.regrouper(n), s = l === 10 ? '06' + nChiffres(8) : nChiffres(l);
      return { dit: g ? 'Lis-le par blocs. Un âge, une année, un département te vient-il ?' : 'Un nouveau numéro. À toi de le couper.', vue: h('div', { class: 'gros calcul' }, g ? paires(s).join('   ') : s), ms: 6000 + l * 1700, q: [{ t: 'Le numéro ?', bon: s, num: true, mem: `Par blocs : ${paires(s).join(', ')}.` }] }; } },
  histoire: { image: 'Raconte ton histoire en une phrase, ou garde-la en tête.',
    ex: ['un balai, un miroir, une corde', 'Le balai danse devant le miroir.', 'Le miroir se fâche et l’attache avec la corde.', 'Chaque objet amène le suivant. Tire le premier, tout vient.'],
    tour: (n, g, a) => { const l = achats(g ? 3 : TAILLE.histoire(n), a); return aLaListe(l, { dit: g ? 'Chaque objet doit agir sur le suivant.' : 'Une nouvelle liste. Invente ton histoire.', vue: enListe(l.map(x => gras(maj1(x)))), ms: 8000 + l.length * 6000 }); } },
  lieux: { image: 'Que se passe-t-il au premier endroit ? Décris-le, ou garde-le en tête.',
    ex: ['une éponge, un tapis, un réveil', 'Pars de ta porte d’entrée : l’éponge bouche la serrure.', 'Dans ton couloir : le tapis grimpe au mur.', 'Dans ta cuisine : le réveil sonne dans le four. Refais le trajet pour tout retrouver.'],
    tour: (n, g, a) => { const l = achats(g ? 3 : TAILLE.histoire(n), a); return aLaListe(l, { dit: g ? 'Chez toi : la porte, puis deux pièces. Un objet à chaque endroit.' : 'Continue chez toi, dans d’autres pièces.', vue: enListe(l.map(x => gras(maj1(x)))), ms: 8000 + l.length * 6500 }); } },
  crochets: { image: 'Décris une de tes images, ou garde-les en tête.',
    ex: ['Numéro 1 : une casserole', 'Chaque nombre a son image, qui sonne presque comme lui : un, un nain.', 'Le nain prend son bain dans la casserole.', 'Numéro 1 ? Un, nain… la casserole !'],
    tour: (n, g, a) => { const l = achats(g ? 3 : TAILLE.crochets(n), a); return { garde: l, dit: g ? 'Fais agir chaque objet avec l’image de son numéro.' : 'Une nouvelle liste numérotée.', vue: enListe(l.map((x, i) => h('li', {}, h('b', {}, `${i + 1}. ${maj1(x)}`), ` avec ${CROCHETS[i]}`))), ms: 8000 + l.length * 6500,
      q: tirer(l, 4).map(x => ({ t: `Le numéro ${l.indexOf(x) + 1} ?`, bon: x, o: melange([x, ...tirer(l.length > 3 ? l.filter(y => y !== x) : ACHATS.filter(y => y !== x), 3)]), mem: `${l.indexOf(x) + 1}, c’est ${CROCHETS[l.indexOf(x)]}.` })) }; } },
  detail: { image: 'Quel détail, quelle image ? Décris-en une, ou garde-la en tête.',
    ex: ['Marius, une barbe', 'Choisis un seul détail du visage : la barbe.', 'Cherche ce que le prénom évoque : Marius, le vieux port de Marseille.', 'Relie les deux : des sardines dorment dans sa barbe.'],
    tour: (n, g, a) => { const k = g ? 2 : TAILLE.detail(n); let l; do l = gens(k); while (a && l.some(x => a.includes(x.nom))); const noms = l.map(x => x.nom);
      return { garde: noms, dit: g ? 'Un détail, le prénom, une image qui les relie.' : 'De nouvelles personnes. Un détail pour chacune.', vue: h('div', { class: 'galerie' }, l.map(x => h('figure', {}, visage(x), h('figcaption', {}, h('b', {}, x.nom))))), ms: 6000 + k * 5500,
        q: tirer(l, 5).map(x => ({ vue: () => h('div', { class: 'portrait' }, visage(x)), t: 'Comment s’appelle cette personne ?', bon: x.nom, o: melange([x.nom, ...tirer(horsDe(PRENOMS.flat(), [x.nom]).filter(y => noms.includes(y) || k < 4), 3)]) })) }; } },
  quand: { image: 'Vois-toi en train de le faire. Décris la scène, ou garde-la en tête.',
    ex: ['« Il faut que j’arrose les plantes. »', 'Choisis un moment qui arrivera forcément : enlever tes chaussures.', 'Relie-le au geste : quand j’enlève mes chaussures, j’arrose les plantes.', 'Vois-toi le faire. C’est le moment qui te le rappellera.'],
    tour: (n, g, a) => { const l = tirer(MOMENTS.filter(x => !(a || []).includes(x[1])), g ? 2 : TAILLE.detail(n)); return { garde: l.map(x => x[1]), dit: g ? 'Vois la scène : le moment, puis le geste.' : 'Relie chaque moment à son geste.', vue: enListe(l.map(x => gras(`Quand ${x[0]}`, x[1]))), ms: 6000 + l.length * 6000,
      q: tirer(l, 5).map(x => ({ t: `Quand ${x[0]}…`, bon: x[1], o: melange([x[1], ...tirer(MOMENTS.map(y => y[1]).filter(y => y !== x[1]), 3)]) })) }; } },
  image: { image: 'Décris une de tes images, ou garde-les en tête.',
    ex: ['il topo : la souris', 'Écoute le son : « topo » fait penser à une taupe.', 'Relie la taupe au sens : une taupe et une souris se partagent un tunnel.', 'Tu lis « topo » ? Taupe, tunnel… la souris !'],
    tour: (n, g, a) => { const l = tirer(ITALIEN.filter(x => x[0] !== 'il topo' && !(a || []).includes(x[0])), g ? 2 : TAILLE.image(n)); return { garde: l.map(x => x[0]), dit: g ? 'De l’italien. Le son t’est donné, trouve l’image.' : 'À toi de trouver le son, puis l’image.', vue: enListe(l.map(x => h('li', {}, h('b', { lang: 'it' }, x[0]), ` : ${x[1]}`, g && ` (on entend « ${x[2]} »)`))), ms: 6000 + l.length * 7000,
      q: tirer(l, 5).map(x => ({ t: `Que veut dire « ${x[0]} » ?`, bon: x[1], o: melange([x[1], ...tirer(ITALIEN.map(y => y[1]).filter(y => y !== x[1]), 3)]), mem: `Le son fait penser à : ${x[2]}.` })) }; } },
  initiales: { image: 'Écris ta phrase, un mot par lettre, ou garde-la en tête.',
    ex: ['Nord, Est, Sud, Ouest', 'Prends les premières lettres : N, E, S, O.', 'Un mot par lettre : Nos Enfants Sont Ordonnés.', 'Déroule la phrase : chaque mot te rend le suivant.'],
    tour: (n, g, a) => { const max = g ? 5 : TAILLE.initiales(n), l = ORDRES.filter(x => x[0] !== a?.[0] && x.length - 1 <= max), [titre, ...s] = pioche(g ? l : l.filter(x => x.length - 1 >= max - 1).length ? l.filter(x => x.length - 1 >= max - 1) : l);
      return { garde: [titre], dit: g ? `${titre} : ${s.map(x => x === 'De Gaulle' ? 'G' : sansAccent(x)[0].toUpperCase()).join(', ')}.` : `${titre}.`, vue: enListe(s.map((x, i) => gras(`${i + 1}. ${x}`))), ms: 8000 + s.length * 5500,
        q: s.map((x, i) => ({ t: i ? `Après ${s[i - 1]} ?` : 'Le premier ?', bon: x, o: melange([x, ...tirer(s.filter(y => y !== x), 3)]) })) }; } },
  formes: { image: 'Décris ta scène, ou garde-la en tête.',
    ex: ['Le code 4 2 7 1', 'Chaque chiffre ressemble à un dessin : 4, un voilier. 2, un cygne. 7, un boomerang. 1, une bougie.', 'Fais-en une scène, dans l’ordre : sur le voilier, un cygne lance un boomerang qui souffle la bougie.', 'Rejoue la scène et lis les chiffres.'],
    tour: (n, g, a) => { const k = g ? 1 : TAILLE.formes(n), l = tirer(horsDe(PORTES, a), k).map(x => [x, nChiffres(4)]), dess = c => [...c].map(d => DESSINS[d]).join(', ');
      return { garde: l.map(x => x[0]), dit: g ? 'Relie les quatre dessins dans une petite scène.' : k > 1 ? 'De nouveaux codes, et une scène pour chacun.' : 'Un nouveau code. Trouve les dessins, puis la scène.', vue: h('div', { class: 'codes' }, l.map(x => h('div', {}, h('p', {}, x[0]), h('div', { class: 'gros calcul' }, x[1]), g && h('p', { class: 'info' }, dess(x[1]))))), aide: g || n < 6 ? DESSINS.map((x, i) => `${i} ${x}`.replace(/ /g, '\u00a0')).join(', ') + '.' : null, ms: 12000 + k * 12000,
        q: melange(l).map(x => ({ t: `${x[0]} ?`, bon: x[1], num: true, mem: `${maj1(dess(x[1]))}.` })) }; } },
  consonnes: { image: 'Décris une de tes images, ou garde-les en tête.',
    ex: ['Le casier 34', 'Chaque chiffre a son son : 3, c’est M. 4, c’est R.', 'Ajoute des voyelles pour faire un mot : M, R, un mur.', 'Un mur bouche ton casier. Mur : M, R, donc 34.'],
    verif: () => tirer(Object.entries(EN_MOTS), 2).map(([c, m]) => [`Quel nombre se cache dans « ${m} » ?`, c]),
    tour: (n, g, a) => { const k = g ? 2 : TAILLE.consonnes(n), e = tirer(horsDe(ENDROITS, a), k), m = tirer(Object.keys(EN_MOTS), k), l = e.map((x, i) => [x, m[i]]);
      return { garde: e, dit: g ? 'Relie le mot à l’endroit par une image.' : 'De nouveaux numéros, avec leur mot.', vue: enListe(l.map(x => gras(`${maj1(x[0])}, ${x[1]}`, EN_MOTS[x[1]]))), aide: g || n < 9 ? codeConsonnes : null, ms: 8000 + k * 7000,
        q: tirer(l, 5).map(x => ({ t: `${maj1(x[0])} ?`, bon: x[1], num: true, aide: n < 9 ? codeConsonnes : null, mem: `L’image : ${EN_MOTS[x[1]]}.` })) }; } },
  idees: { image: 'Quelle image, à quel endroit ? Décris-en une, ou garde-les en tête.',
    ex: ['Un exposé : le budget, puis les délais', 'Réduis chaque idée à une image : une tirelire, un sablier.', 'Pose-les sur ton trajet : la tirelire bloque la porte, le sablier coule dans l’évier.', 'En parlant, avance dans la maison : chaque endroit te donne l’idée suivante.'],
    tour: (n, g, a) => { const [titre, ...i] = pioche(EXPOSES.filter(x => x[0] !== a?.[0])), s = i.slice(0, g ? 3 : TAILLE.idees(n));
      return { garde: [titre], dit: `${titre}. Une image par idée, un endroit par image.`, vue: enListe(s.map((x, k) => gras(`${k + 1}. ${x}`))), ms: 8000 + s.length * 7000,
        q: s.slice(0, -1).map((x, k) => ({ t: k ? `Après « ${s[k - 1]} » ?` : 'Par quoi commences-tu ?', bon: x, choix: true, o: melange([x, ...tirer(i.filter(y => y !== x && y !== s[k - 1]), 3)]) })) }; } },
  pourquoi: {
    ex: ['Les chauves-souris crient en volant.', 'Demande-toi : pourquoi est-ce logique ?', 'Elles chassent la nuit. L’écho du cri leur dit où est l’insecte.', 'Le fait tient maintenant à une raison : tu peux le reconstruire.'],
    image: 'À ton avis, pourquoi ? Réponds en quelques mots, puis compare.',
    tour: (n, g, a) => { const l = tirer(FAITS.filter(x => !(a || []).includes(x[0])), g ? 1 : TAILLE.detail(n)); return { garde: l.map(x => x[0]), dit: g ? 'Pourquoi est-ce logique ?' : 'Pour chaque fait, cherche une raison dans ta tête.', vue: enListe(l.map(x => gras(x[0]))), ms: 8000 + l.length * 8000, compare: g && l[0][4],
      q: tirer(l, 5).map(x => ({ t: x[1], bon: x[2], o: melange([x[2], ...x[3]]), mem: x[4] })) }; } },
};
const codeConsonnes = CONSONNES.map((x, i) => `${i} : ${x}`.replace(/ /g, '\u00a0')).join(', ') + '.';

/* Le détour : appliquer une technique à un cas. [le cas, la proposition qui suit la méthode, deux erreurs classiques].
   Les trois propositions parlent du même sujet : le nom de la technique ou le thème ne donne pas la réponse.
   Aucun objet commun avec ACHATS, pour ne pas brouiller la liste à retenir. */
const CAS = {
  regrouper: [['Un numéro de dix chiffres.', 'Cinq nombres de deux chiffres, dits en rythme.', 'Dix chiffres, répétés lentement un par un.', 'Les trois derniers d’abord, le reste une autre fois.'], ['Un code de six chiffres.', 'Trois nombres, reliés à un âge ou une année.', 'Six chiffres, lus très vite et d’affilée.', 'La somme des six chiffres, puis le premier.'], ['Une référence de huit chiffres.', 'Quatre petits blocs, toujours les mêmes.', 'Huit chiffres, dans un ordre chaque fois différent.', 'Le premier et le dernier chiffre.'], ['Un numéro de douze chiffres.', 'Des blocs de deux ou trois, redits dans l’ordre.', 'Un seul grand bloc de douze chiffres.', 'Tous les chiffres pairs, puis tous les impairs.']],
  histoire: [['Dans l’ordre : un vélo, une tarte, un chapeau.', 'Le vélo écrase la tarte, qui gicle sur le chapeau.', 'Le chapeau tombe sur la tarte, qui fait glisser le vélo.', 'Le vélo, la tarte et le chapeau attendent dans l’entrée.'], ['Dans l’ordre : une clé, un pull, un livre.', 'La clé déchire le pull, qui étouffe le livre.', 'Le livre se ferme sur le pull, qui cache la clé.', 'Il y a une clé, puis un pull, et enfin un livre.'], ['Dans l’ordre : une moto, une fourchette, un seau.', 'La moto roule sur la fourchette, qui perce le seau.', 'Le seau renverse la fourchette, qui raye la moto.', 'La moto est rouge, la fourchette brille, le seau est vide.'], ['Dans l’ordre : un stylo, une assiette, un gant.', 'Le stylo gribouille l’assiette, que le gant essuie.', 'Le gant lance l’assiette, qui casse le stylo.', 'Le stylo est à gauche, l’assiette au milieu, le gant à droite.']],
  lieux: [['Trajet : la porte, le couloir, la cuisine. À poser : un vélo, une tarte, un chapeau.', 'Le vélo bloque la porte, la tarte glisse dans le couloir, le chapeau cuit dans la cuisine.', 'Le vélo bloque la cuisine, la tarte glisse sur la porte, le chapeau cuit dans le couloir.', 'Le vélo, la tarte et le chapeau s’entassent dans la cuisine.'], ['Trajet : l’entrée, le salon, la chambre. À poser : un seau, un livre, un gant.', 'Le seau inonde l’entrée, le livre ronfle au salon, le gant saute dans la chambre.', 'Le seau inonde la chambre, le livre ronfle dans l’entrée, le gant saute au salon.', 'Le seau, le livre et le gant sont tous rangés au salon.'], ['Trajet : le portail, l’allée, le garage. À poser : une assiette, un pull, une moto.', 'L’assiette casse sur le portail, le pull rampe dans l’allée, la moto hurle au garage.', 'L’assiette casse au garage, le pull rampe sur le portail, la moto hurle dans l’allée.', 'L’assiette, le pull et la moto dorment ensemble au garage.']],
  crochets: [['Le numéro 6 : un vélo.', 'Une saucisse pédale sur le vélo.', 'Une chaussette pédale sur le vélo.', 'Six vélos roulent en file.'], ['Le numéro 2 : un livre.', 'Un feu dévore le livre.', 'Un roi dévore le livre.', 'Deux livres sont posés côte à côte.'], ['Le numéro 8 : un pull.', 'Une truite enfile le pull.', 'Un singe enfile le pull.', 'Huit pulls sèchent au soleil.'], ['Le numéro 3 : une tarte.', 'Un roi s’assoit sur la tarte.', 'Un nain s’assoit sur la tarte.', 'Trois tartes refroidissent.']],
  detail: [['Pierre, des sourcils épais.', 'Des pierres roulent de ses sourcils.', 'Des pierres roulent de ses poches.', 'Ses sourcils sont noirs et très épais.'], ['Marguerite, des lunettes rondes.', 'Une marguerite pousse sur ses lunettes.', 'Une marguerite pousse dans son jardin.', 'Ses lunettes rondes brillent au soleil.'], ['Rosalie, une grande frange.', 'Des roses fleurissent dans sa frange.', 'Des roses fleurissent sur son balcon.', 'Sa grande frange lui cache les yeux.'], ['Bruno, une longue barbe.', 'Un ours brun dort dans sa barbe.', 'Un ours brun dort dans la forêt.', 'Sa barbe descend jusqu’au ventre.']],
  quand: [['Penser à rappeler ta sœur.', 'Quand je débarrasse la table, j’appelle ma sœur.', 'Quand j’aurai un moment, j’appelle ma sœur.', 'Cette semaine, j’appelle ma sœur sans faute.'], ['T’étirer chaque soir.', 'Quand j’éteins la lampe du salon, je m’étire.', 'Quand j’en aurai envie, je m’étire.', 'Tous les soirs, je m’étire le plus possible.'], ['Rendre un livre.', 'Quand je passe devant la bibliothèque, je le rends.', 'Quand j’y repenserai, je rends vite le livre.', 'Avant la fin du mois, je rends le livre.'], ['Boire plus d’eau.', 'Quand je m’assois au bureau, je bois un verre.', 'Quand ce sera possible, je bois un verre.', 'Dès demain, je bois beaucoup plus d’eau.']],
  image: [['En anglais : « pan », la poêle.', 'Une poêle tombe en panne sur la route.', 'Une poêle chauffe doucement sur le gaz.', 'Une voiture tombe en panne sur la route.'], ['En allemand : « Tor », le portail.', 'Une tortue fonce dans le portail.', 'Un voisin repeint le portail.', 'Une tortue fonce dans la voiture.'], ['En allemand : « Kuh », la vache.', 'Une vache porte une écharpe au cou.', 'Une vache broute au milieu du pré.', 'Un cheval porte une écharpe au cou.'], ['En anglais : « bell », la cloche.', 'Une belle dame sonne la cloche.', 'La cloche du village sonne midi.', 'Une belle dame ouvre la fenêtre.']],
  initiales: [['Dans l’ordre : Vert, Orange, Rouge.', 'Victor Oublie Rarement.', 'Rosalie Ouvre Vite.', 'Victor Range Tout.'], ['Dans l’ordre : Sol, Tige, Feuille, Fleur.', 'Ses Tantes Font Fortune.', 'Ses Filles Tiennent Ferme.', 'Trois Souris Fuient Fort.'], ['Dans l’ordre : Œuf, Chenille, Chrysalide, Papillon.', 'On Court Chaque Printemps.', 'On Part Chaque Carnaval.', 'Certains Oublient Ce Parc.'], ['Dans l’ordre : Janvier, Février, Mars, Avril.', 'Julie Fait Mille Achats.', 'Julie Aime Faire Moins.', 'Marc Fuit Julie Aussitôt.']],
  formes: [['Le code 3 5.', 'Une mouette avale un hameçon.', 'Un hameçon attrape une mouette.', 'Une mouette vole une cerise.'], ['Le code 6 1.', 'Une cerise éteint une bougie.', 'Une bougie fait fondre une cerise.', 'Une cerise brille sur une bague.'], ['Le code 2 0.', 'Un cygne avale une bague.', 'Une bague serre le cou d’un cygne.', 'Un cygne souffle une bougie.'], ['Le code 8 4.', 'Un bonhomme de neige pilote un voilier.', 'Un voilier percute un bonhomme de neige.', 'Un bonhomme de neige lance un boomerang.']],
  consonnes: [['Un mot pour 13 ?', 'dôme', 'mode', 'dune'], ['Un mot pour 42 ?', 'reine', 'noir', 'rime'], ['Un mot pour 86 ?', 'vache', 'chef', 'fève'], ['Un mot pour 73 ?', 'gomme', 'moka', 'dame']],
  idees: [['Trajet : la porte, puis l’évier. À dire : la pluie, puis les récoltes.', 'Un nuage bouche la porte, une gerbe de blé remplit l’évier.', 'Une gerbe de blé bouche la porte, un nuage remplit l’évier.', 'Le mot « pluie » est écrit sur la porte, « récoltes » sur l’évier.'], ['Trajet : l’entrée, puis le salon. À dire : le bruit, puis le sommeil.', 'Un tambour roule dans l’entrée, un oreiller ronfle au salon.', 'Un oreiller ronfle dans l’entrée, un tambour roule au salon.', 'Je lis « bruit » dans l’entrée, puis « sommeil » au salon.'], ['Trajet : le couloir, puis la cuisine. À dire : les économies, puis les vacances.', 'Une tirelire roule dans le couloir, une valise bronze dans la cuisine.', 'Une valise bronze dans le couloir, une tirelire roule dans la cuisine.', 'Je récite « économies » dans le couloir, « vacances » dans la cuisine.'], ['Trajet : le portail, puis le garage. À dire : la santé, puis les transports.', 'Un pansement géant colle au portail, un bus dort au garage.', 'Un bus dort devant le portail, un pansement géant colle au garage.', 'Le mot « santé » est au portail, « transports » au garage.']],
  pourquoi: [['Les nuits sans nuages sont plus froides.', 'Les nuages retiennent la chaleur du sol.', 'La nuit, il fait toujours plus froid.', 'Les nuits d’hiver sont les plus longues.'], ['Un glaçon flotte dans l’eau.', 'L’eau gonfle en gelant : la glace est moins dense.', 'La glace flotte toujours, c’est comme ça.', 'Un glaçon fond en quelques minutes au soleil.'], ['On voit l’éclair avant d’entendre le tonnerre.', 'La lumière va bien plus vite que le son.', 'Le tonnerre arrive toujours en second.', 'Un orage dure rarement plus d’une heure.'], ['Le chat voit bien la nuit.', 'Ses pupilles s’ouvrent en très grand.', 'C’est un animal doué pour voir la nuit.', 'Il dort une bonne partie de la journée.']],
};

/* ================= MÉMOIRE : LA PARTIE =================
   Même parcours que l'atelier de calcul : exemple, essai guidé, essai seul, choix de la bonne technique.
   Les questions de choix séparent l'apprentissage du rappel : on teste la mémoire après un détour. */
async function rappelMemo(p, x) {
  if (x.liste) {
    const N = x.liste.length; p.manches(0); p.consigne(citerTous(N, `Les ${N} articles ?`));
    const c = await citer(p, x.liste, N + 1), reste = x.liste.filter(y => !c.includes(y));
    vider(p.zone); await p.verdict(!reste.length, reste.length ? `${c.length} sur ${N}. Il manquait : ${reste.join(', ')}.` : 'Liste complète !', reste.length ? 0 : 1000);
    return [Math.round(c.length / N * 100)];
  }
  const scores = []; p.manches(x.q.length);
  for (const q of x.q) {
    let s; p.consigne(q.vue ? q.t : 'De mémoire.'); vider(p.zone, q.vue ? q.vue() : enonce(q.t), q.aide && h('p', { class: 'info code-aide' }, q.aide));
    if (q.num) {
      p.solution = q.bon; const r = await p.saisir(q.bon.length, q.bon.length), ok = r === q.bon; p.zone.lastChild.remove();
      s = ok ? 100 : Math.round([...q.bon].filter((c, i) => c === r[i]).length / q.bon.length * 45);
      await p.verdict(ok, ok ? 'Exact !' : `C’était ${q.bon}. ${q.mem || ''}`, ok ? 800 : 0);
    } else if (q.choix) {
      p.solution = q.bon; const ok = await p.choix(q.o, q.bon) === q.bon; s = ok ? 100 : 0;
      await p.verdict(ok, ok ? 'Oui !' : `C’était : ${q.bon}.`, ok ? 700 : 0);
    } else {
      s = await rappelLibre(p, q);
      if (s < 100 && q.mem) { vider(p.zone, h('p', { class: 'regle' }, q.mem)); await p.continuer(); }
    }
    scores.push(s); p.manche(s);
  }
  return scores;
}
async function jeuMemo(p, n, t) {
  const M = MEMO[t], pas = h('ul', { class: 'faits' }), bloc = x => [x.vue, x.aide && h('p', { class: 'info code-aide' }, x.aide)];
  /* 1. L'exemple, étape par étape. */
  p.manches(0); p.solution = null; p.consigne(`${TECH[t].nom} : regarde l’exemple.`); vider(p.zone, h('p', { class: 'probleme' }, M.ex[0]), pas);
  const et = M.ex.slice(1);
  for (const [i, e] of et.entries()) { pas.append(h('li', {}, fr(e))); await p.continuer(i < et.length - 1 ? 'Étape suivante' : 'À moi'); }
  /* 2. Un premier essai, guidé et sans chronomètre. */
  if (M.verif) for (const [q, bon] of M.verif()) {
    p.consigne('Entraîne-toi d’abord à lire le code.'); vider(p.zone, enonce(q), h('p', { class: 'info code-aide' }, codeConsonnes)); p.solution = bon;
    const ok = await p.saisir(2, 2) === bon; p.zone.lastChild.remove(); await p.verdict(ok, ok ? `Oui, ${bon}.` : `C’est ${bon} : ${CONSONNES[bon[0]]}, puis ${CONSONNES[bon[1]]}.`, ok ? 700 : 0);
  }
  const a = M.tour(n, true); p.solution = null; p.consigne(a.dit); vider(p.zone, bloc(a));
  if (M.image) {
    p.zone.append(h('p', { class: 'regle' }, M.image)); const dit = await p.ecrire(a.compare ? 'Voir la raison' : 'Je l’ai en tête');
    if (a.compare) { vider(p.zone, a.vue, dit && h('p', {}, h('b', {}, 'Toi : '), dit), h('p', { class: 'regle' }, a.compare)); await p.continuer('C’est retenu'); }
  } else await p.continuer('C’est retenu');
  vider(p.zone); p.consigne('Et maintenant, sans regarder…'); await p.attendre(900);
  const guide = await rappelMemo(p, a);
  /* 3. Seul, en temps limité. */
  const b = M.tour(n, false, a.garde); p.manches(0); p.solution = null; const ms = Math.round(b.ms * tempsSeul(t, n) / 1000) * 1000;
  p.consigne(`${b.dit} Tu as ${duree(ms / 1000)}.`); vider(p.zone, bloc(b)); await p.observer(ms, 'C’est retenu');
  /* 4. Le détour : appliquer la technique du jour, puis une autre déjà travaillée, à un cas nouveau. */
  const T = TECH_JEU.memo.map(([u]) => u), connues = T.filter(u => u !== t && S.ateliers?.[u]), rates = [], choix = []; p.manches(2);
  for (const u of melange([t, connues.length ? pioche(connues) : t])) {
    const [cas, bon, ...faux] = p.inedit(() => pioche(CAS[u]), x => [x[0]]);
    p.consigne(`Petit détour : ${TECH[u].nom[0].toLowerCase()}${TECH[u].nom.slice(1)}. Que choisis-tu ?`); vider(p.zone, h('p', { class: 'probleme' }, cas), u === 'consonnes' && h('p', { class: 'info code-aide' }, codeConsonnes)); p.solution = bon;
    const ok = await p.choix(melange([bon, ...faux]), bon, z => z, 'phrases') === bon;
    if (!ok) rates.push(u); choix.push(ok ? 100 : 0); p.manche(ok ? 100 : 0);
    await p.verdict(ok, ok ? 'Oui, c’est la méthode.' : `Plutôt : « ${bon} » ${TECH[u].geste}`, ok ? 700 : 0);
  }
  /* 5. Le rappel, après le détour. */
  p.consigne('On revient à ce que tu as retenu.'); vider(p.zone); await p.attendre(900);
  const seul = moyenne(await rappelMemo(p, b)), score = Math.round(moyenne(guide) * .2 + moyenne(choix) * .2 + seul * .6);
  const sues = T.filter(u => S.tech?.[u]?.ok || (u === t && score >= 80)).length;
  return { score, detail: `${seul} % retrouvé seul, après le détour`, m: sues || null, tech: seul < 80 ? t : rates[0] };
}
