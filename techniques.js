'use strict';
/* Les techniques : proposées avant de jouer derrière l'ampoule, choisies selon le niveau et les erreurs,
   puis appliquées à l'exercice en cours dans les indices et les corrections. */

Object.assign(REF, {
  an: ['An et al., 2026', '10.3390/bs16122359'], debeni: ['De Beni et al., 1997', '10.1080/713752565'], roediger80: ['Roediger, 1980', '10.1037/0278-7393.6.5.558'], wood: ['Wood et al., 1993', '10.1086/461764'], kliegl: ['Kliegl et al., 1987', '10.1207/s1532690xci0404_1'],
  verhaeghen: ['Verhaeghen et al., 1992', '10.1037/0882-7974.7.2.242'], tullis: ['Tullis et al., 2022', '10.1037/xap0000350'],
  thalmann: ['Thalmann et al., 2019', '10.1037/xlm0000578'], bor: ['Bor et al., 2003', '10.1016/s0896-6273(02)01171-6'], twomey: ['Twomey et Kroneisen, 2021', '10.1177/1747021821993457'],
  wollen: ['Wollen et al., 1972', '10.1016/0010-0285(72)90020-5'], mccarty: ['McCarty, 1980', '10.1037/0278-7393.6.2.145'], morris: ['Morris et al., 2005', '10.1002/acp.1115'],
  forsberg: ['Forsberg et al., 2020', '10.1177/1747021820915107'], bower: ['Bower et Clark, 1969', '10.3758/bf03332778'], mcnamara: ['McNamara et Scott, 2001', '10.3758/bf03195736'],
  willis: ['Willis et Schaie, 1986', '10.1037//0882-7974.1.3.239'], carpenter: ['Carpenter et al., 1990', '10.1037/0033-295X.97.3.404'], wang: ['Wang et Zhan, 2025', '10.3758/s13428-025-02678-3'], johnson: ['Johnson-Laird, 2010', '10.1073/pnas.1012933107'],
  miyatsu: ['Miyatsu et McDaniel, 2019', '10.3758/s13421-019-00936-2'],
});

/* geste : quoi faire, en une ou deux phrases. ex : [avant, après]. vie : où s'en servir hors du jeu.
   ref : l'étude ; sans étude, note dit d'où vient la technique. */
const TECH = {
  /* mémoire */
  regrouper: { d: 'memoire', nom: 'Regrouper', geste: 'Colle les chiffres par deux ou trois pour en faire des nombres. Tu retiens trois blocs au lieu de six chiffres.', ex: ['4 7 1 9 8 2', '47, 19, 82'], vie: 'un numéro de téléphone, un code, une plaque.', ref: 'thalmann' },
  envers: { d: 'memoire', nom: 'Retourner par blocs', geste: 'Garde tes blocs dans l’ordre. Au moment de répondre, pars du dernier bloc et lis chacun à l’envers.', ex: ['47, 19', '9 1, puis 7 4'], vie: 'épeler un mot à l’envers, un bon échauffement.', ref: 'thalmann' },
  dessin: { d: 'memoire', nom: 'Voir un dessin', geste: 'Ne retiens pas des cases, retiens un tracé : une lettre, un éclair, un escalier.', ex: ['bas, bas, droite', 'un grand L'], vie: 'un trajet : retiens la forme de la route, pas chaque rue.', ref: 'bor' },
  morceaux: { d: 'memoire', nom: 'Couper le trajet', geste: 'Coupe le chemin en morceaux de trois ou quatre cases, et donne une forme à chacun.', ex: ['8 cases', 'un L, puis un crochet'], vie: 'une chorégraphie, un itinéraire long.', ref: 'bor' },
  lieux: { d: 'memoire', nom: 'La méthode des lieux', geste: 'Pose chaque chose à un endroit que tu connais. Pour t’en souvenir, refais le trajet dans ta tête.', ex: ['penser au pain', 'du pain sur le canapé'], vie: 'tes courses ou un exposé : une idée par pièce, chez toi.', ref: 'twomey' },
  interaction: { d: 'memoire', nom: 'Faire agir l’image', geste: 'Fais agir l’objet sur le lieu : il le casse, le mouille, le chevauche. C’est le contact qui aide, plus que l’absurde.', ex: ['un homard près du four', 'un homard ouvre le four'], vie: 'penser à prendre tes clés : imagine-les coincer la porte.', ref: 'wollen' },
  detail: { d: 'memoire', nom: 'Accrocher le prénom', geste: 'Repère un détail du visage, puis relie-le au prénom par une image.', ex: ['Oscar, lunettes', 'un Oscar du cinéma à lunettes'], vie: 'la prochaine personne qu’on te présente.', ref: 'mccarty' },
  reciter: { d: 'memoire', nom: 'Se tester tout de suite', geste: 'Détourne les yeux et récite sans regarder. Vérifie, attends un peu plus longtemps, puis recommence.', ex: ['relire trois fois', 'lire, cacher, réciter'], vie: 'un cours, un discours, le nom d’un collègue.', ref: 'morris' },
  film: { d: 'memoire', nom: 'La file d’images', geste: 'Vois les dernières gommettes alignées dans ta tête. À chaque tour, ajoute la nouvelle à droite et efface celle de gauche.', ex: ['lune, rond + cœur', 'rond, cœur'], vie: 'suivre une recette sans relire chaque étape.', ref: 'forsberg' },
  histoire: { d: 'memoire', nom: 'L’histoire en chaîne', geste: 'Relie les éléments dans une petite histoire où chacun entraîne le suivant.', ex: ['Inès, midi, parapluie', 'Inès ouvre son parapluie quand midi sonne'], vie: 'une liste de courses, les choses à faire demain.', ref: 'bower' },
  initiales: { d: 'memoire', nom: 'La phrase à initiales', geste: 'Donne un mot à chaque lettre et construis la phrase au fil du jeu. Redis-la après chaque calcul.', ex: ['F, L, T', 'Félix Lave le Tapis'], vie: 'une suite à savoir par cœur, comme l’ordre des planètes.', ref: 'mcnamara' },
  image: { d: 'memoire', nom: 'Le mot qui sonne pareil', geste: 'Cherche un mot français qui ressemble au son du mot étranger, puis relie-le au sens par une image.', ex: ['cama, le lit', 'un camarade saute sur le lit'], vie: 'une langue étrangère, un terme technique.', ref: 'miyatsu' },
  quand: { d: 'memoire', nom: 'Quand ceci, alors cela', geste: 'Relie ce que tu dois faire à un moment précis qui arrivera forcément : « quand je fais ceci, alors je fais cela ».', ex: ['penser à arroser', 'quand je rentre, j’arrose'], vie: 'une promesse, un médicament, un appel à passer.', ref: 'an' },
  formes: { d: 'memoire', nom: 'Les chiffres en dessins', geste: 'Chaque chiffre ressemble à un objet : 2, un cygne, 4, un voilier. Relie les objets dans une petite scène, dans l’ordre.', ex: ['4 2', 'un voilier tiré par un cygne'], vie: 'un digicode, un cadenas.', note: 'Technique traditionnelle, sans étude trouvée' },
  idees: { d: 'memoire', nom: 'Une image par idée', geste: 'Réduis chaque idée à une image et pose-la sur un trajet que tu connais. En parlant, refais le trajet.', ex: ['le budget, les délais', 'une tirelire sur la porte, un sablier dans l’évier'], vie: 'un exposé, un discours, un entretien.', ref: 'debeni' },
  crochets: { d: 'memoire', nom: 'La liste à crochets', geste: 'Apprends une image par nombre, qui sonne comme lui : un, un nain ; six, une saucisse. Accroche ensuite chaque élément à son numéro.', ex: ['numéro 6 : un tapis', 'une saucisse roulée dans le tapis'], vie: 'une liste numérotée, dix points à présenter.', ref: 'roediger80' },
  pourquoi: { d: 'memoire', nom: 'Demander pourquoi', geste: 'Devant un fait, demande-toi pourquoi il est vrai et réponds avec ce que tu sais déjà. La raison retient le fait.', ex: ['le miel se conserve', 'pourquoi ? trop peu d’eau pour les microbes'], vie: 'un article, un documentaire, un cours.', ref: 'wood' },
  consonnes: { d: 'memoire', nom: 'Les chiffres en consonnes', geste: 'Donne un son à chaque chiffre, puis ajoute des voyelles pour former un mot. Un mot se voit, un nombre non.', ex: ['34 : M, R', 'un mur'], vie: 'une date, un numéro de chambre, un code à garder longtemps.', ref: 'kliegl' },
  maniere: { d: 'memoire', nom: 'La manière avant le sujet', geste: 'Avant le sujet, regarde comment c’est peint : la touche, la lumière, les couleurs. Le même sujet existe chez plusieurs peintres.', ex: ['« un pont, donc lui »', '« petite touche, grand ciel : lui »'], vie: 'devant un tableau au musée.', note: 'Conseil de bon sens, non testé par une étude' },
  /* vitesse */
  regard: { d: 'vitesse', nom: 'Le regard large', geste: 'Fixe le centre et ne pars pas chercher l’étoile. Laisse-la venir sur le côté.', ex: ['les yeux courent', 'les yeux restent, l’attention s’ouvre'], vie: 'en marchant ou à vélo, remarquer ce qui bouge sur les côtés.', note: 'C’est la consigne de l’exercice' },
  /* calcul */
  dizaine: { d: 'calcul', nom: 'Passer par la dizaine', geste: 'Prends à un nombre de quoi arrondir l’autre. Le total ne change pas.', ex: ['48 + 27', '50 + 25'], vie: 'additionner deux prix à la caisse.', note: 'Règle de calcul' },
  decaler: { d: 'calcul', nom: 'Décaler la soustraction', geste: 'Ajoute la même chose aux deux nombres pour que le second soit rond. L’écart ne change pas.', ex: ['63 − 28', '65 − 30'], vie: 'calculer une durée ou la monnaie à rendre.', note: 'Règle de calcul' },
  decouper: { d: 'calcul', nom: 'Couper la multiplication', geste: 'Coupe le grand nombre en dizaines et unités, multiplie chaque part, puis additionne.', ex: ['7 × 24', '7 × 20 + 7 × 4'], vie: 'le prix de sept places à 24 €.', note: 'Règle de calcul' },
  inverse: { d: 'calcul', nom: 'Diviser à l’envers', geste: 'Transforme la division en multiplication à trou.', ex: ['56 ÷ 7', '7 × ? = 56'], vie: 'partager une addition.', note: 'Règle de calcul' },
  dix: { d: 'calcul', nom: 'Partir de 10 %', geste: 'Trouve 10 % en divisant par dix, ou 50 % en prenant la moitié. Construis le reste avec.', ex: ['20 % de 60', '6 + 6'], vie: 'une remise en magasin.', note: 'Règle de calcul' },
  terminaison: { d: 'calcul', nom: 'Vérifier le dernier chiffre', geste: 'Calcule d’abord le dernier chiffre. S’il ne colle pas, c’est faux, et ton attention reste sur les lettres.', ex: ['7 × 8 + 5 = 63 ?', '6 + 5 finit par 1 : faux'], vie: 'repérer une erreur dans un total.', note: 'Règle de calcul' },
  fois5: { d: 'calcul', nom: 'Multiplier par 5', geste: 'Multiplie par 10, puis prends la moitié.', ex: ['34 × 5', '340 ÷ 2 = 170'], vie: 'cinq articles au même prix.', note: 'Règle de calcul' },
  fois9: { d: 'calcul', nom: 'Multiplier par 9', geste: 'Multiplie par 10, puis retire une fois le nombre.', ex: ['23 × 9', '230 − 23 = 207'], vie: 'neuf mensualités.', note: 'Règle de calcul' },
  doubler: { d: 'calcul', nom: 'Doubler plusieurs fois', geste: 'Pour multiplier par 4, double deux fois. Pour 8, double trois fois.', ex: ['27 × 4', '54, puis 108'], vie: 'quatre places, huit portions.', note: 'Règle de calcul' },
  onze: { d: 'calcul', nom: 'Multiplier par 11', geste: 'Multiplie par 10, puis ajoute une fois le nombre.', ex: ['43 × 11', '430 + 43 = 473'], vie: 'onze mois de loyer.', note: 'Règle de calcul' },
  div5: { d: 'calcul', nom: 'Diviser par 5', geste: 'Double le nombre, puis divise par 10.', ex: ['135 ÷ 5', '270 ÷ 10 = 27'], vie: 'partager à cinq.', note: 'Règle de calcul' },
  rond: { d: 'calcul', nom: 'Viser le nombre rond', geste: 'Remplace 19 par 20 ou 31 par 30, multiplie, puis corrige une fois.', ex: ['19 × 6', '20 × 6 − 6 = 114'], vie: 'six articles à 19 €.', note: 'Règle de calcul' },
  vingtcinq: { d: 'calcul', nom: 'Multiplier par 25', geste: 'Divise par 4, puis multiplie par 100 : quatre fois 25 font 100.', ex: ['36 × 25', '9 × 100 = 900'], vie: 'des billets, des quarts d’heure.', note: 'Règle de calcul' },
  moitie: { d: 'calcul', nom: 'Moitié et double', geste: 'Prends la moitié d’un nombre et le double de l’autre. Le produit ne change pas.', ex: ['16 × 35', '8 × 70 = 560'], vie: 'une surface, un prix au mètre.', note: 'Règle de calcul' },
  carre5: { d: 'calcul', nom: 'Le carré d’un nombre en 5', geste: 'Multiplie la dizaine par la suivante, puis écris 25 à la suite.', ex: ['35 × 35', '3 × 4 = 12, donc 1225'], vie: 'l’aire d’une pièce carrée.', note: 'Règle de calcul' },
  echange: { d: 'calcul', nom: 'Échanger les pourcentages', geste: '16 % de 25, c’est pareil que 25 % de 16. Choisis le sens le plus facile.', ex: ['16 % de 25', '25 % de 16 = 4'], vie: 'une remise sur un prix rond.', note: 'Règle de calcul' },
  autour: { d: 'calcul', nom: 'Autour d’un nombre rond', geste: 'Deux nombres à égale distance d’un nombre rond : prends son carré, puis retire le carré de la distance.', ex: ['18 × 22', '20 × 20 − 2 × 2 = 396'], vie: 'une surface en mètres carrés.', note: 'Règle de calcul' },
  /* logique */
  ecarts: { d: 'logique', nom: 'Écrire les écarts', geste: 'Calcule l’écart entre deux voisins. S’il change, regarde comment les écarts évoluent à leur tour.', ex: ['2, 5, 10, 17', '+3, +5, +7'], vie: 'voir si une dépense monte de plus en plus vite.', ref: 'willis' },
  rangs: { d: 'logique', nom: 'Changer les lettres en nombres', geste: 'Remplace chaque lettre par son rang dans l’alphabet, puis cherche les écarts.', ex: ['C, F, I', '3, 6, 9'], vie: 'traduire un problème flou en chiffres.', ref: 'willis' },
  une: { d: 'logique', nom: 'Une chose à la fois', geste: 'Suis une seule caractéristique, par exemple la forme, jusqu’à trouver sa règle. Passe ensuite à la suivante.', ex: ['forme + couleur + nombre', 'la forme d’abord'], vie: 'une panne : teste une seule cause à la fois.', ref: 'carpenter' },
  facteur: { d: 'logique', nom: 'Tester le double', geste: 'Quand les nombres grimpent vite, compare chacun au double du précédent, puis regarde ce qui reste.', ex: ['3, 7, 15, 31', 'le double, plus 1'], vie: 'reconnaître ce qui grandit de plus en plus vite.', ref: 'willis' },
  croise: { d: 'logique', nom: 'Lire un sur deux', geste: 'Si la suite monte et descend sans arrêt, sépare-la en deux : un élément sur deux.', ex: ['3, 30, 5, 28, 7', '3, 5, 7 et 30, 28'], vie: 'séparer deux causes mélangées dans un même problème.', ref: 'willis' },
  famille: { d: 'logique', nom: 'Reconnaître une famille', geste: 'Compare avec les suites connues : carrés, cubes, ou chaque nombre égal à la somme des précédents.', ex: ['5, 10, 17, 26', 'les carrés, plus 1'], vie: 'chercher si tu as déjà résolu un problème semblable.', ref: 'willis' },
  predire: { d: 'logique', nom: 'Prédire avant de regarder', geste: 'Construis la case manquante dans ta tête. Regarde les réponses seulement après.', ex: ['comparer les 6 réponses', '« deux ronds bleus », puis chercher'], vie: 'te faire ton avis avant de lire celui des autres.', ref: 'wang' },
  eliminer: { d: 'logique', nom: 'Éliminer', geste: 'Dès que tu tiens une règle, barre toutes les réponses qui la cassent. Il en reste peu à comparer.', ex: ['8 réponses', 'forme fixée : plus que 3'], vie: 'choisir un produit : tes critères obligatoires d’abord.', ref: 'wang' },
  lesdeux: { d: 'logique', nom: 'Chercher aussi les Med', geste: 'Cherche la règle des Med autant que celle des Dax : essaie aussi une suite qui devrait échouer.', ex: ['8, 10, 12 (devrait réussir)', '12, 4, 4 (devrait échouer)'], vie: 'avant de croire une idée, chercher le cas qui la ferait tomber.', ref: 'tweney' },
  ancre: { d: 'logique', nom: 'Le plus contraignant d’abord', geste: 'Commence par l’indice qui laisse le moins de possibilités, puis cherche ceux qui parlent des mêmes habitants.', ex: ['« Paul n’est pas en 2 »', '« Paul est juste à gauche de Maud »'], vie: 'un planning : place d’abord le rendez-vous qui ne peut pas bouger.', ref: 'johnson' },
  cas: { d: 'logique', nom: 'Supposer et contredire', geste: 'Bloqué ? Suppose qu’une case est vraie et déroule. Si un indice casse, l’inverse est prouvé.', ex: ['si Maud est en 1…', 'Paul n’a plus de place : Maud n’est pas en 1'], vie: 'vérifier une idée en cherchant ce qui la rendrait fausse.', ref: 'johnson' },
  compter: { d: 'logique', nom: 'Imaginer cent cas', geste: 'Transforme les pourcentages en nombres : imagine 100 ou 1 000 cas et compte-les, groupe par groupe.', ex: ['2 % de 1 000 mails', '20 mails'], vie: 'comprendre un résultat de test ou un sondage.', ref: 'sedlmeier' },
  parmi: { d: 'logique', nom: 'Compter les fausses alertes', geste: 'Garde seulement les cas où l’alarme sonne. Additionne les vraies et les fausses alertes, puis regarde la part des vraies.', ex: ['8 vraies, 24 fausses', '8 sur 32'], vie: 'ne pas paniquer à la première alarme.', ref: 'mcdowell' },
  raison: { d: 'logique', nom: 'Chercher la raison', geste: 'Mets le ton de côté. Demande-toi ce qui est affirmé et quelle raison on te donne ; si la raison manque, regarde ce qui la remplace.', ex: ['Achète, ou la mascotte pleure', 'de la pitié, aucune raison'], vie: 'juger une annonce avant d’y répondre.', note: 'Geste de bon sens, pas testé tel quel par une étude.' },
};
/* Pour chaque jeu, les techniques et le niveau où elles deviennent utiles. */
const TECH_JEU = {
  chemin: [['dessin', 1], ['morceaux', 5]], chiffres: [['regrouper', 1], ['envers', 2]], palais: [['lieux', 1], ['interaction', 1]],
  carnet: [['image', 1], ['reciter', 2]], peintre: [['maniere', 1]], chances: [['parmi', 1], ['compter', 4]],
  visages: [['detail', 1], ['reciter', 2]], deja: [['film', 1]], coup: [['regard', 1]],
  /* Trois techniques ouvertes dès le départ, puis une par niveau : le besoin du jour change même si le niveau stagne. */
  atelier: [['dizaine', 1], ['dix', 1], ['decaler', 1], ['fois5', 2], ['div5', 3], ['rond', 4], ['doubler', 5], ['moitie', 6], ['fois9', 7], ['vingtcinq', 8], ['decouper', 9], ['echange', 10], ['onze', 11], ['carre5', 12], ['autour', 13]],
  memo: [['regrouper', 1], ['histoire', 1], ['detail', 1], ['quand', 1], ['image', 2], ['initiales', 3], ['lieux', 4], ['formes', 5], ['idees', 6], ['crochets', 7], ['pourquoi', 8], ['consonnes', 9]],
  sprint: [['dizaine', 1], ['decaler', 1], ['decouper', 3], ['inverse', 3], ['dix', 6]], jongleur: [['initiales', 1], ['terminaison', 2]],
  suite: [['ecarts', 1], ['rangs', 1], ['une', 1], ['facteur', 2], ['croise', 4], ['famille', 4]],
  matrice: [['une', 1], ['predire', 2], ['eliminer', 5]], pliage: [['une', 1], ['predire', 2], ['eliminer', 5]], voisins: [['ancre', 1], ['cas', 3]], regle: [['lesdeux', 1]], baratin: [['raison', 1]], rappel: [['histoire', 1], ['reciter', 2]],
};
const ACQUISE = 3;
const suivi = t => (S.tech ||= {})[t] ||= { n: 0, ok: 0 };
const etatTech = t => { const s = S.tech?.[t]; return !s?.n ? 'À découvrir' : s.ok >= ACQUISE ? 'Acquise' : `Réussie ${s.ok} fois sur ${ACQUISE}`; };

/* Quelle technique montrer : celle que réclament les dernières erreurs, sinon une nouvelle,
   sinon la moins bien acquise. */
function choisirTech(id) {
  const l = TECH_JEU[id].filter(([, n]) => n <= niveau(id)).map(([t]) => t), vise = S.conseil?.[id];
  if (vise && l.includes(vise)) return vise;
  return l.find(t => !S.tech?.[t]?.n) || [...l].sort((a, b) => Math.min(ACQUISE, suivi(a).ok) - Math.min(ACQUISE, suivi(b).ok) || suivi(a).n - suivi(b).n)[0];
}
/* r.tech : la technique qui aurait évité le plus d'erreurs, quand le jeu sait le dire.
   vue : une technique jamais ouverte ne compte pas, sinon elle serait acquise sans avoir été lue. */
const connueTech = t => !!S.tech?.[t]?.n;
function noterTech(id, t, r, vue) {
  if (vue || connueTech(t)) { const s = suivi(t); s.n++; if (r.score >= 80) s.ok++; }
  const c = S.conseil ||= {}; delete c[id];
  if (r.tech && r.score < 95 && TECH_JEU[id].some(([x]) => x === r.tech)) c[id] = r.tech;
  sauver();
}
const plusFrequent = t => { const n = {}; t.forEach(x => { if (x) n[x] = (n[x] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a])[0]; };

const exempleTech = T => h('p', { class: 'ex-tech' }, h('span', {}, T.ex[0]), icone('fleche'), h('b', {}, T.ex[1]));
const sourceTech = T => T.ref ? h('span', { class: 'refs' }, liensRef([T.ref])) : h('span', { class: 'refs' }, T.note);
const carteTech = (t, id) => {
  const T = TECH[t], titre = S.conseil?.[id] === t ? 'Pour corriger tes erreurs' : S.tech?.[t]?.n ? 'Ta technique' : 'Nouvelle technique';
  return h('section', { class: 'carte-tech', 'aria-label': titre }, h('h2', {}, `${titre} : ${T.nom[0].toLowerCase()}${T.nom.slice(1)}`), h('p', {}, T.geste), exempleTech(T), sourceTech(T));
};
/* L'ampoule : la technique reste cachée tant qu'on ne la demande pas, puis prend la place de `sinon` (l'étude). */
function ampoule(t, id, ouverte, surVue, sinon) {
  const carte = carteTech(t, id), b = h('button', { class: 'ampoule', 'aria-label': 'Voir une technique', title: 'Voir une technique', onclick: () => { son.clic(); montrer(carte.hidden); } }, icone('ampoule'));
  const montrer = v => { carte.hidden = !v; if (sinon) sinon.hidden = v; b.setAttribute('aria-expanded', String(v)); if (v) surVue(); };
  montrer(!!ouverte);
  return h('div', { class: 'aide-tech' }, b, carte, sinon);
}
/* Après la partie : ce qu'il faut retravailler, ou comment réutiliser la technique dans la vie. */
function conseilTech(id, t) {
  const v = S.conseil?.[id];
  if (v && v !== t) return h('p', { class: 'astuce' }, h('b', {}, `La prochaine fois : ${TECH[v].nom.toLowerCase()}. `), TECH[v].geste);
  if (!v && !connueTech(t)) return null;
  return h('p', { class: 'astuce' }, h('b', {}, `${TECH[t].nom}${S.tech?.[t]?.ok >= ACQUISE ? ', technique acquise' : ''}. `), v ? TECH[t].geste : `À réutiliser aujourd’hui : ${TECH[t].vie}`);
}

/* ---------- indices des jeux de logique ----------
   L'indice montre la technique sur l'énigme en cours. Il plafonne la réponse à 60 points :
   le niveau ne monte que sur ce qu'on trouve seul. */
const AVEC_INDICE = 60;
function proposerIndice(p, texte, action) {
  const boite = h('div', { class: 'indice', 'aria-live': 'polite' }), e = { vu: false, boite };
  const b = h('button', { class: 'btn doux', onclick: () => { e.vu = true; son.clic(); vider(boite, h('p', {}, texte)); action?.(texte); } }, `Un indice (${AVEC_INDICE} points au lieu de 100)`);
  boite.append(b); p.zone.append(boite);
  e.fermer = () => boite.remove();
  return e;
}
const signe = x => (x < 0 ? '−' : '+') + Math.abs(x);
const INDICE_SUITE = {
  ecarts: s => { const e = s.slice(1).map((x, i) => x - s[i]), fixe = e.every(x => x === e[0]); return `Les écarts : ${e.map(signe).join(', ')}.${fixe ? '' : ' Comment évoluent-ils ?'}`; },
  facteur: s => { const k = s.at(-1) > s.at(-2) * 2.5 ? 3 : 2; return `Compare au ${k === 3 ? 'triple' : 'double'} du précédent : ${s.slice(1, 4).map((x, i) => `${k} × ${s[i]} = ${k * s[i]}, et tu lis ${x}`).join(' ; ')}.`; },
  croise: s => `Lis un élément sur deux : ${s.filter((_, i) => i % 2 === 0).join(', ')} d’un côté, ${s.filter((_, i) => i % 2).join(', ')} de l’autre.`,
  somme: s => `Additionne les deux premiers : ${s[0]} + ${s[1]} = ${s[0] + s[1]}. Regarde le troisième.`,
  somme3: s => `Additionne les trois premiers : ${s[0]} + ${s[1]} + ${s[2]} = ${s[0] + s[1] + s[2]}. Regarde le quatrième.`,
  cubes: () => 'Compare avec les cubes : 1, 8, 27, 64, 125, 216, 343, 512.',
  rangs: s => `Rangs dans l’alphabet : ${s.map(x => x.charCodeAt(0) - 64).join(', ')}.`,
  une: () => 'Oublie les couleurs et suis seulement les formes. Fais ensuite l’inverse.',
};
const techDeSuite = k => ({ somme: 'famille', somme3: 'famille', cubes: 'famille' })[k] || k;

/* ---------- corrections ---------- */
const enBlocs = s => { const b = []; for (let i = 0; i < s.length;) { const k = s.length - i === 3 ? 3 : 2; b.push(s.slice(i, i + k)); i += k; } return b.join(', '); };
/* Le chemin le plus simple pour un calcul raté, avec ses propres nombres. */
function detour(texte) {
  const x = texte.match(/^(\d+) (\S+) (?:de )?(\d+)$/); if (!x) return '';
  const a = +x[1], b = +x[3];
  if (x[2] === '+') { const [g, q] = a % 10 >= b % 10 ? [a, b] : [b, a], k = (10 - g % 10) % 10; return !k ? '' : k <= q && g % 10 >= 6 ? `, soit ${g + k} + ${q - k}` : q > 10 && q % 10 ? `, soit ${g} + ${q - q % 10} + ${q % 10}` : ''; }
  if (x[2] === '−') { const k = (10 - b % 10) % 10; return k && b > 5 ? `, soit ${a + k} − ${b + k}` : ''; }
  if (x[2] === '×') { const [q, g] = a < b ? [a, b] : [b, a]; return g > 10 && g % 10 ? `, soit ${q} × ${g - g % 10} + ${q} × ${g % 10}` : g === 9 ? `, soit ${q} × 10 − ${q}` : ''; }
  if (x[2] === '÷') return `, car ${b} × ${a / b} = ${a}`;
  if (x[2] === '%') return { 10: `, soit ${b} ÷ 10`, 20: `, soit ${b / 10} + ${b / 10}`, 25: `, soit la moitié de ${b / 2}`, 50: `, la moitié de ${b}`, 75: `, soit ${b / 2} + ${b / 4}` }[a];
  return '';
}
const TECH_CALCUL = t => /%/.test(t) ? 'dix' : /÷/.test(t) ? 'inverse' : /×/.test(t) ? 'decouper' : /−/.test(t) ? 'decaler' : 'dizaine';

/* ---------- page Techniques ---------- */
function techniques() {
  const jeuDe = t => ['memo', 'atelier', ...Object.keys(TECH_JEU)].find(id => id !== 'rappel' && TECH_JEU[id].some(([x]) => x === t));
  const acquises = Object.keys(TECH).filter(t => S.tech?.[t]?.ok >= ACQUISE).length;
  ecran('p-tech', entete('tech'), h('main', { class: 'science' }, h('h1', {}, 'Tes techniques'),
    h('p', { class: 'chapo' }, 'L’atelier du jour t’en apprend une à fond. Avant les autres jeux, l’ampoule t’en montre une, choisie selon ton niveau et tes erreurs. Une fois lue, trois parties à 80 points ou plus, et elle est acquise.'),
    h('p', { class: 'chapo' }, h('b', {}, `${acquises} acquise${acquises > 1 ? 's' : ''} sur ${Object.keys(TECH).length}`)),
    Object.entries(DOMAINES).map(([d, [nom, coul, forme]]) => h('section', {}, h('h2', {}, nom), h('div', { class: 'etudes' }, Object.keys(TECH).filter(t => TECH[t].d === d).map(t => {
      const T = TECH[t], id = jeuDe(t), ok = S.tech?.[t]?.ok >= ACQUISE;
      return h('article', { class: 'etude' }, ok ? gommette(forme, coul) : empreinte(forme), h('div', {}, h('h3', {}, T.nom), h('p', { class: 'methode' }, etatTech(t)), h('p', {}, T.geste), exempleTech(T),
        h('p', {}, h('b', {}, 'Dans la vie : '), T.vie), h('p', { class: 'pied-tech' }, sourceTech(T), id ? h('button', { class: 'souligne', onclick: () => libre(id, t) }, estAtelier(id) ? 'S’entraîner à l’atelier' : `S’entraîner : ${JEUX[id].nom}`) : h('span', {}, 'Avec le message du jour'))));
    })))),
    h('section', { class: 'ecartes' }, h('h2', {}, 'Ce qu’on peut en attendre'), h('ul', {},
      h('li', {}, 'Une technique aide surtout là où on l’applique. Dans l’étude sur la file d’images, le gain ne s’étendait pas aux exercices très différents (', liensRef(['forsberg']), ').'),
      h('li', {}, 'La méthode des lieux est la mieux étayée ici : effet moyen dans 13 essais, dont beaucoup décrivent mal leurs précautions (', liensRef(['twomey']), ').'),
      h('li', {}, 'Dans une étude de 1980 sur des listes de 20 mots, les crochets et les lieux aidaient surtout à garder l’ordre (', liensRef(['roediger80']), '). Les chiffres en consonnes ont été suivis chez deux personnes seulement, avec des dizaines de séances (', liensRef(['kliegl']), ').'),
      h('li', {}, 'Les techniques de calcul sont des règles exactes : elles se démontrent, sans avoir besoin d’étude.')))));
}
