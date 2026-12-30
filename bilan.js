'use strict';
/* Le bilan du mois : trois épreuves qu'aucun jeu n'entraîne, toujours de la même difficulté.
   Pas de correction affichée, pour ne pas transformer la mesure en entraînement. */
/* Aucun de ces mots ne sert dans les jeux ni les messages : tests/tester.mjs le vérifie. */
const MOTS_BILAN = 'wagon,plume,volcan,ruban,tunnel,moustache,perle,canard,tracteur,falaise,noisette,vague,grenier,cravate,peigne,ravin,flèche,mouton,cabane,guitare,barrière,bracelet,scooter,champignon,lavande,parfum,cerf,glacier,ficelle,pirate,tabouret,jumelles,prairie,bocal,camion,dentelle,orchestre,trottoir,chapiteau,tremplin,éventail,tulipe,barque,médaille,panier,abricot,tonneau,grelot,manège,écureuil,carafe,microscope,épouvantail,fougère,cornichon,mammouth,donjon,savane,sifflet,bretelle,lampadaire,toboggan,quille,banjo,comète,verger,cascade,harpe,écluse,truelle,obélisque'.split(',');
const BILAN = { memoire: ['Mémoire', '#2f55e0', 12, 'mots retrouvés'], calcul: ['Calcul', '#d23a26', 8, 'problèmes justes'], logique: ['Logique', '#0b7f48', 8, 'raisonnements justes'] };
const DELAI_BILAN = 28;
const bilanDans = () => { const d = S.bilans?.at(-1); return d ? Math.max(0, DELAI_BILAN - numeroJour(cleJour()) + numeroJour(d.j)) : 0; };
/* Huit problèmes de la vie courante : mêmes modèles chaque mois, nombres tirés au sort. */
const PROBLEMES = [
  () => { const h1 = rnd(9, 18), m1 = 5 * rnd(6, 10), d = 5 * rnd(14, 22), f = h1 * 60 + m1 + d; return [`Un train part à ${h1} h ${m1} et arrive à ${Math.floor(f / 60)} h ${String(f % 60).padStart(2, '0')}. Combien de minutes dure le trajet ?`, d]; },
  () => { const n = rnd(6, 8), x = rnd(13, 17); return [`Tu achètes ${n} places à ${x} € chacune. Combien paies-tu, en euros ?`, n * x]; },
  () => { const p = 10 * rnd(6, 14), q = pioche([20, 30, 40]); return [`Un manteau à ${p} € est soldé avec ${q} % de remise. Quel est son nouveau prix, en euros ?`, p - p * q / 100]; },
  () => { const n = rnd(4, 6), x = rnd(23, 34); return [`Vous êtes ${n} à partager une addition de ${n * x} €. Combien chacun paie-t-il, en euros ?`, x]; },
  () => { const g = 50 * rnd(3, 7); return [`Une recette pour 4 personnes demande ${2 * g}\u00a0g de farine. Combien de grammes pour 6 ?`, 3 * g]; },
  () => { const a = 50 * rnd(5, 8), b = rnd(66, 98), c = rnd(35, 58); return [`Tu as ${a} €. Tu dépenses ${b} €, puis ${c} €. Combien te reste-t-il, en euros ?`, a - b - c]; },
  () => { const v = pioche([60, 90, 120]), m = pioche([20, 40]); return [`Une voiture roule à ${v} km/h pendant ${m} minutes. Combien de kilomètres fait-elle ?`, v * m / 60]; },
  () => { const x = rnd(3, 6), n = rnd(7, 9); return [`3 cahiers coûtent ${3 * x} €. Combien coûtent ${n} cahiers, en euros ?`, n * x]; },
];
/* Huit raisonnements, quatre valables et quatre non. Mots inventés : seule la forme compte. */
const INVENTES = ['glims', 'tovas', 'brils', 'nupes', 'zaltes', 'morfins', 'pilgos', 'dravons', 'keltes', 'sifles', 'rondols', 'vimes', 'gratins bleus', 'frudes', 'plaxes'].filter(x => !x.includes(' '));
const SYLLOGISMES = [
  [1, (a, b, c) => [`Tous les ${a} sont des ${b}.`, `Tous les ${b} sont des ${c}.`, `Donc tous les ${a} sont des ${c}.`]],
  [1, (a, b, c) => [`Aucun des ${b} ne fait partie des ${c}.`, `Tous les ${a} sont des ${b}.`, `Donc aucun des ${a} ne fait partie des ${c}.`]],
  [1, (a, b, c, x) => [`Tous les ${a} sont des ${b}.`, `${x} ne fait pas partie des ${b}.`, `Donc ${x} ne fait pas partie des ${a}.`]],
  [1, (a, b, c) => [`Certains ${a} sont des ${b}.`, `Tous les ${b} sont des ${c}.`, `Donc certains ${a} sont des ${c}.`]],
  [0, (a, b, c) => [`Tous les ${a} sont des ${b}.`, `Tous les ${c} sont des ${b}.`, `Donc tous les ${a} sont des ${c}.`]],
  [0, (a, b, c, x) => [`Tous les ${a} sont des ${b}.`, `${x} fait partie des ${b}.`, `Donc ${x} fait partie des ${a}.`]],
  [0, (a, b, c) => [`Certains ${a} sont des ${b}.`, `Certains ${b} sont des ${c}.`, `Donc certains ${a} sont des ${c}.`]],
  [0, (a, b, c, x) => [`Tous les ${a} sont des ${b}.`, `${x} ne fait pas partie des ${a}.`, `Donc ${x} ne fait pas partie des ${b}.`]],
];
async function passerBilan() {
  const deja = new Set((S.bilans || []).slice(-3).flatMap(b => b.mots || [])), mots = tirer(MOTS_BILAN.filter(x => !deja.has(x)), 12), p = plateau(C.violet, accueil, 'Bilan');
  p.consigne('Le bilan du mois');
  vider(p.zone, h('p', { class: 'regle' }, 'Trois épreuves que tu n’entraînes dans aucun jeu, en sept minutes environ. Installe-toi au calme. Le jeu ne te dira pas si tu as juste : c’est une mesure, pas un exercice.')); await p.continuer('Commencer');
  /* Les mots d'abord, leur rappel à la fin : les deux autres épreuves servent de délai. */
  p.consigne('Retiens ces 12 mots. Tu les rediras à la fin.'); vider(p.zone); await p.attendre(1800);
  for (const m of mots) { vider(p.zone, h('div', { class: 'gros calcul' }, m)); p.solution = null; await p.attendre(2300); vider(p.zone); await p.attendre(300); }

  p.consigne('Huit petits problèmes, de tête.'); vider(p.zone, h('p', { class: 'regle' }, 'Tu as 40 secondes pour chacun.')); await p.continuer('Je suis prêt');
  let calcul = 0; p.manches(8);
  for (const f of melange(PROBLEMES)) {
    const [t, r] = f(); p.consigne('De tête, sans rien poser.'); vider(p.zone, h('p', { class: 'probleme' }, t)); p.solution = String(r); p.jauger(40000);
    let annuler; const fin = new Promise(ok => { annuler = p.minuteur(40000, () => ok(null)); });
    const v = await Promise.race([p.saisir(5), fin]); annuler(); p.touches = null; p.jaugeEl.className = 'jauge';
    if (v !== null && +v === r) calcul++; p.pionsEl.children[p.n++].className = 'vu';
  }

  p.consigne('Huit raisonnements.'); vider(p.zone, h('p', { class: 'regle' }, 'Les mots sont inventés. Tiens les deux premières phrases pour vraies : la conclusion est-elle certaine ?')); await p.continuer('Je suis prêt');
  let logique = 0; p.manches(8);
  for (const [vrai, f] of melange(SYLLOGISMES)) {
    const l = f(...tirer(INVENTES, 3), pioche(PRENOMS.flat())); p.consigne('La conclusion est-elle certaine ?'); p.solution = vrai ? 'Oui, certaine' : 'Non, pas forcément';
    vider(p.zone, h('ul', { class: 'faits' }, l.map((t, i) => h('li', { class: i === 2 ? 'donc' : '' }, t))));
    const r = await p.joueur(ok => { const o = ['Oui, certaine', 'Non, pas forcément']; p.touches = e => { const c = +chiffre(e) - 1; if (o[c]) ok(o[c]); }; p.zone.append(h('div', { class: 'choixs' }, o.map(x => h('button', { class: 'choix', onclick: () => ok(x) }, x)))); });
    son.clic(); if (r === p.solution) logique++; p.pionsEl.children[p.n++].className = 'vu';
  }

  p.manches(0); p.consigne('Quels étaient les 12 mots du début ? Dans l’ordre que tu veux.');
  const trouves = await citer(p, mots, 16);
  const b = { j: cleJour(), memoire: trouves.length, calcul, logique, mots }, avant = S.bilans?.at(-1);
  (S.bilans ||= []).push(b); sauver(); son.fin(); p.engagee = false;
  p.consigne(avant ? 'Bilan terminé' : 'Ton point de départ est posé');
  vider(p.zone, h('ul', { class: 'res-bilan' }, Object.entries(BILAN).map(([k, [nom, coul, max, quoi]]) => h('li', { style: `--d:${coul}` }, h('span', {}, nom), h('b', {}, `${b[k]} sur ${max}`), h('small', {}, avant ? `${quoi}, contre ${avant[k]} la dernière fois` : quoi)))),
    h('p', { class: 'regle' }, avant ? 'Un écart d’une ou deux réponses peut venir du hasard. Regarde plutôt la tendance sur trois ou quatre bilans.' : 'Reviens dans quatre semaines : tu verras si tes progrès dépassent les jeux.'));
  await p.continuer('Voir mes progrès'); progres();
}
function carteBilan(commun) {
  const l = S.bilans || [], d = bilanDans(), series = Object.entries(BILAN).map(([k, [nom, coul, max]]) => ({ nom, coul, pts: l.map(b => ({ j: b.j, v: Math.round(b[k] / max * 100) })) }));
  return h('section', {}, h('h2', {}, 'Le bilan du mois'), h('p', { class: 'sous' }, 'Trois épreuves absentes des jeux. Si elles montent, tes progrès ne viennent pas seulement de l’habitude des jeux. Refaire un même type de test aide aussi un peu : fie-toi à la tendance.'),
    l.length > 0 && h('div', { class: 'carte-g' }, h('ul', { class: 'legende' }, series.map(s => h('li', {}, h('i', { style: `background:${s.coul}` }), s.nom))), graphe({ titre: 'Bilans du mois', series, max: 100, unite: '%', debut: l[0].j < commun.fin ? l[0].j : decale(commun.fin, -6), fin: commun.fin })),
    h('div', { class: 'barre-bilan' }, d ? h('p', {}, `Prochain bilan dans ${d} jour${d > 1 ? 's' : ''}.`) : h('button', { class: 'btn', onclick: passerBilan }, l.length ? 'Passer le bilan du mois' : 'Passer mon premier bilan')));
}
