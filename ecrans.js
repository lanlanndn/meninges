'use strict';
/* Écrans : aujourd'hui, séance du jour, jeux libres, science. La page Progrès est dans progres.js. */
const app = document.getElementById('app');
let partie = null;
const FORME_JOUR = c => NOMS_FORMES[numeroJour(c) % 8];

function jourCourant() {
  const c = cleJour(); let j = S.jours[c];
  if (!j) {
    j = S.jours[c] = { etape: 0, scores: {}, fini: false, prog: programme(c) };
    const loin = messageDu(c); if (loin) j.ancien = loin.j;
    /* Après une longue pause, le dernier message peut être aussi celui à revoir : on ne le demande qu'une fois. */
    if (S.precedent && S.precedent.j < c && S.precedent.j !== j.ancien) j.hier = S.precedent.message;
    /* Les mots du Carnet reviennent même les jours d'ancien message, mais moins nombreux (reviserMots), pour rester sous les dix minutes. */
    if (!j.prog.includes('carnet') && motsDus(c).length) j.mots = true;
  } else if (!j.prog) {
    /* Journée commencée avec l'ancienne liste de jeux : terminée, on la garde ; en cours, on la relance. */
    if (j.fini) j.prog = Object.keys(j.scores).filter(id => JEUX[id]);
    else { Object.assign(j, { etape: 0, scores: {}, prog: programme(c) }); delete j.message; }
  } else if (!j.fini && j.prog.length > 3) {
    /* Journée commencée quand il y avait cinq jeux : on garde ceux déjà faits et on s'arrête à trois. */
    const faits = Object.keys(j.scores).length;
    j.prog = faits ? j.prog.slice(0, Math.max(3, faits)) : programme(c);
  }
  /* Séance pas encore commencée quand l'atelier du jour est arrivé : on lui fait sa place. */
  if (!j.fini && !j.etape && !j.atelier && !Object.keys(j.scores).length) {
    j.prog = programme(c); delete j.mots; if (!j.prog.includes('carnet') && motsDus(c).length) j.mots = true;
  }
  const a = j.prog.find(estAtelier); if (a && !j.fini && !j.atelier) j.atelier = choisirAtelier(a);
  return [c, j];
}
const etapes = j => [...(j.hier ? ['hier'] : []), ...(j.ancien ? ['ancien'] : []), ...(j.mots ? ['mots'] : []), 'message', ...j.prog, 'rappel'];
/* Les étapes qui entourent les jeux : [nom, forme, couleur, méthode, étude]. */
const HORS_JEU = {
  hier: ['Le souvenir', 'lune', C.violet, 'Rappel espacé', 'cepeda'],
  ancien: ['La trace', 'goutte', C.cyan, 'Rappel à long terme', 'cepeda2'],
  mots: ['Les mots', 'etoile', C.vert, 'Rappel actif espacé', 'karpicke'],
  message: ['Le message', 'etoile', C.jaune, 'Apprentissage', 'roediger'],
  rappel: ['Le rappel', 'etoile', C.jaune, 'Test différé', 'roediger'],
};
const fiche = id => HORS_JEU[id] || [JEUX[id].nom, JEUX[id].f, JEUX[id].c, SCIENCE[id].nom, SCIENCE[id].refs[0]];
/* Dans la séance, l'atelier s'affiche avec le besoin du jour. */
const ficheJour = (id, j) => { const f = [...fiche(id)]; if (estAtelier(id) && j.atelier) { f[0] = 'L’atelier du jour'; f[3] = besoinDe(j.atelier).nom; } return f; };

function entete(actif) {
  const lien = (id, t, f) => h('button', { class: 'lien', 'aria-current': actif === id ? 'page' : null, onclick: f }, t);
  const bSon = h('button', { class: 'rond-btn', onclick: () => { S.son = !S.son; sauver(); maj(); son.clic(); } });
  const maj = () => { vider(bSon, icone(S.son ? 'son' : 'muet')); bSon.setAttribute('aria-label', S.son ? 'Couper le son' : 'Activer le son'); };
  maj();
  return h('header', { class: 'entete' }, h('nav', { 'aria-label': 'Navigation' }, lien('jour', 'Aujourd’hui', accueil), lien('jeux', [h('span', { class: 'long' }, 'Tous les '), h('span', { class: 'mot-jeux' }, 'jeux')], tousLesJeux), lien('tech', 'Techniques', techniques), lien('progres', 'Progrès', progres), lien('science', 'Science', science)), bSon);
}
/* Le bouton Retour du téléphone ramène à l'accueil au lieu de quitter le jeu : tout autre écran pose un repère dans l'historique. */
const poserRepere = () => { try { if (!history.state?.meninges) history.pushState({ meninges: 1 }, ''); } catch (e) { /* sans historique : le jeu marche quand même */ } };
function ecran(cls, ...c) {
  partie?.tuer(); fermerPause(); partie = null;
  if (cls !== 'p-jour') poserRepere();
  document.body.className = cls; document.body.style.removeProperty('--fond');
  vider(app, ...c); scrollTo(0, 0);
}

/* ---------- pause, retour et autres onglets ---------- */
let boitePause = null, autreOnglet = false, repriseProche = false, jourAffiche = '';
function fermerPause() { if (!boitePause) return; const b = boitePause; boitePause = null; document.body.classList.remove('en-pause'); b.close(); b.remove(); partie?.relancer(); }
/* Arrête le temps et cache le jeu : pas question de profiter d'une pause pour mémoriser.
   toujours : pause voulue par le joueur, possible aussi entre deux jeux, quand il n'y a rien à perdre. */
function mettreEnPause(titre, texte, toujours) {
  const p = partie; if (!p || !(p.engagee || toujours) || boitePause) return;
  p.pauser(); document.body.classList.add('en-pause');
  boitePause = h('dialog', { class: 'pause', 'aria-labelledby': 'titre-pause', oncancel: e => { e.preventDefault(); fermerPause(); } }, h('h2', { id: 'titre-pause' }, titre), h('p', {}, texte),
    h('div', { class: 'barre' }, h('button', { class: 'btn', onclick: fermerPause }, p.engagee ? 'Continuer la partie' : 'Continuer'), h('button', { class: 'btn doux', onclick: () => p.quitter() }, 'Quitter')));
  document.body.append(boitePause); boitePause.showModal();
}
const pauseVoulue = () => mettreEnPause('En pause', `Le temps est arrêté. Reprends quand tu veux.${partie?.engagee ? ' Si tu quittes, cette partie ne comptera pas.' : ''}`, true);
const demanderQuitter = () => mettreEnPause('Quitter la partie ?', 'Elle ne comptera pas, et tu pourras la recommencer.');
/* Un autre onglet a enregistré : on prend sa progression, puis on redessine. */
function reprendre() {
  if (repriseProche) return; repriseProche = true;
  setTimeout(() => {
    repriseProche = false; autreOnglet = !!partie?.engagee; charger();
    (partie ? accueil : { 'p-jeux': tousLesJeux, 'p-tech': techniques, 'p-progres': progres, 'p-science': science }[document.body.className] || accueil)();
  });
}
const nouveauJour = () => { if (document.body.className === 'p-jour' && jourAffiche !== cleJour()) accueil(); };
addEventListener('storage', e => { if (e.key === CLE && autreOngletAEcrit()) reprendre(); });
addEventListener('popstate', () => { if (partie?.engagee) { poserRepere(); demanderQuitter(); } else if (document.body.className !== 'p-jour') accueil(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) mettreEnPause('En pause', 'Le temps est arrêté. Reprends quand tu veux.');
  else if (autreOngletAEcrit()) reprendre(); else nouveauJour();
});
setInterval(nouveauJour, 60000);

/* ---------- accueil ---------- */
function calendrier() {
  const auj = cleJour(), d = depuisCle(auj), a = d.getFullYear(), m = d.getMonth();
  const nb = new Date(a, m + 1, 0).getDate(), dec = (new Date(a, m, 1).getDay() + 6) % 7;
  const cases = Array(dec).fill(0).map(() => h('span'));
  for (let i = 1; i <= nb; i++) {
    const c = cleJour(new Date(a, m, i, 12)), j = S.jours[c], f = FORME_JOUR(c);
    cases.push(h('span', { class: 'jour' + (c === auj ? ' auj' : '') + (j?.fini ? ' fait' : ''), title: j?.fini ? `${i} : ${j.total} points` : null, 'aria-label': `${i}${j?.fini ? `, séance faite, ${j.total} points` : ''}` }, j?.fini ? gommette(f) : null, h('b', {}, String(i))));
  }
  return h('section', { class: 'calendrier', 'aria-label': 'Calendrier' }, h('h2', {}, maj1(d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))),
    h('div', { class: 'mois' }, ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => h('span', { class: 'js', 'aria-hidden': 'true' }, x)), cases));
}
function accueil() {
  const coupee = autreOnglet; autreOnglet = false; jourAffiche = cleJour();
  const [, j] = jourCourant(), n = serie(), et = etapes(j), reste = et.length - j.etape;
  const etat = j.fini ? `Séance terminée${j.duree ? ` en ${minutes(j.duree)}` : ''} : ${j.total} points sur 100. Reviens demain pour la prochaine gommette.`
    : j.etape ? `Il te reste ${reste} étape${reste > 1 ? 's' : ''} pour coller la gommette du jour.`
    : `Ton atelier du jour : ${besoinDe(j.atelier).nom.toLowerCase()}. Puis deux jeux et un message à retenir, en dix minutes environ.`;
  ecran('p-jour', entete('jour'), h('main', { class: 'accueil' },
    h('section', { class: 'une' },
      h('h1', {}, 'Méninges'), h('p', { class: 'chapo' }, 'Un entraînement quotidien de la mémoire, du calcul et de la logique, construit sur des études scientifiques.'),
      h('button', { class: 'btn grand', onclick: () => j.fini ? tousLesJeux() : seance() }, j.fini ? 'Jouer encore' : j.etape ? 'Reprendre la séance' : 'Commencer la séance', icone('fleche')),
      h('p', { class: 'etat' }, etat),
      n > 0 && h('p', { class: 'serie' }, h('b', {}, String(n)), n > 1 ? ' jours d’affilée' : ' jour d’affilée'),
      bilanDans() === 0 && h('button', { class: 'souligne', onclick: passerBilan }, S.bilans?.length ? 'Passer le bilan du mois, 7 minutes' : 'Mesurer ton point de départ, 7 minutes'),
      bilanDans() > 0 && exportUtile() && h('button', { class: 'souligne', onclick: () => { exporter(); accueil(); } }, 'Garder une copie de ta progression'),
      coupee && h('p', { class: 'alerte' }, 'Méninges a servi dans un autre onglet : la partie en cours ici a été arrêtée.'),
      !stockageOK && h('p', { class: 'alerte' }, 'Ton navigateur bloque la sauvegarde : la progression sera perdue à la fermeture.')),
    calendrier(),
    h('section', { class: 'programme', 'aria-labelledby': 'protocole' },
      h('div', {}, h('h2', { id: 'protocole' }, 'Le protocole du jour'), h('p', {}, 'Des méthodes étudiées par des chercheurs.'), h('button', { class: 'souligne', onclick: science }, 'Voir les études')),
      h('ol', {}, et.map((id, i) => {
        const fait = i < j.etape || j.fini, [nom, forme, coul, methode, ref] = ficheJour(id, j);
        return h('li', { class: fait ? 'fait' : i === j.etape ? 'suivant' : '' }, fait ? gommette(forme, coul) : empreinte(forme), h('b', {}, nom), h('span', {}, methode), liensRef([ref]));
      })))));
}

/* ---------- plateau de jeu ---------- */
function plateau(couleur, quitter, etapeTxt) {
  ecran('p-jeu'); document.body.style.setProperty('--fond', couleur);
  const consigne = h('h1', { class: 'consigne' }), pions = h('div', { class: 'pions', 'aria-hidden': 'true' }), jauge = h('div', { class: 'jauge', 'aria-hidden': 'true' }), zone = h('div', { class: 'zone' });
  vider(app, h('header', { class: 'barre-jeu' }, h('div', { class: 'commandes' }, h('button', { class: 'rond-btn', 'aria-label': 'Quitter', onclick: () => partie.engagee ? demanderQuitter() : quitter() }, icone('fermer')),
    /* mousedown : le champ de réponse garde le curseur, et le retrouve après la pause. */
    h('button', { class: 'rond-btn', 'aria-label': 'Mettre en pause', title: 'Mettre en pause', onmousedown: e => e.preventDefault(), onclick: pauseVoulue }, icone('pause'))), pions, h('span', { class: 'etape' }, etapeTxt || '')),
    h('main', { class: 'feuille' }, jauge, consigne, zone));
  partie = new Partie(zone, consigne, pions, jauge); partie.quitter = quitter;
  return partie;
}
const etiquetteNiveau = id => `Niveau ${niveau(id)} sur ${NIVEAU_MAX}`;
const crans = id => h('span', { class: 'cran', role: 'img', 'aria-label': etiquetteNiveau(id) }, Array.from({ length: NIVEAU_MAX }, (_, i) => { const x = niveauFin(id) - i; return h('i', { class: x >= 1 ? 'on' : '', style: x > 0 && x < 1 ? `background:linear-gradient(90deg,var(--d) ${x * 100}%,transparent 0) var(--creux,#dfe2f0)` : null }); }));
const niveauJeu = id => h('div', { class: 'niveau-jeu' }, h('b', {}, `Niveau ${niveau(id)}`), crans(id));

const liensRef = refs => refs.map((k, i) => [i ? ', ' : '', h('a', { href: 'https://doi.org/' + REF[k][1], target: '_blank', rel: 'noopener noreferrer' }, REF[k][0])]);
const jaugePreuve = n => h('span', { class: 'preuve' }, h('span', { class: 'crans-preuve', 'aria-hidden': 'true' }, [1, 2, 3].map(i => h('i', { class: i <= n ? 'on' : '' }))), PREUVES[n]);
/* La science derrière le jeu, montrée avant chaque partie. */
const etudeJeu = id => h('aside', { class: 'etude-jeu', 'aria-label': 'La science derrière ce jeu' }, h('h2', {}, SCIENCE[id].nom), h('p', {}, SCIENCE[id].court), h('p', { class: 'refs' }, jaugePreuve(SCIENCE[id].n), h('span', {}, liensRef(SCIENCE[id].refs.slice(0, 1)))));
async function lancer(id, quitter, etapeTxt, voulue) {
  const J = JEUX[id], coul = DOMAINES[J.d][1];
  const p = plateau(coul, quitter, etapeTxt); p.engagee = false;
  const t = voulue || (estAtelier(id) ? choisirAtelier(id) : choisirTech(id)), b = estAtelier(id) && besoinDe(t);
  let vue = !!b;
  p.consigne(b ? b.nom : J.nom);
  vider(p.zone, h('div', { class: 'intro avant', style: `--d:${coul}` }, gommette(J.f, J.c, 'geante'), h('p', { class: 'regle' }, b ? b.cas : J.regle), J.points && h('p', { class: 'info points-jeu' }, typeof J.points === 'function' ? J.points(niveau(id)) : J.points), niveauJeu(id), ampoule(t, id, voulue && !b, () => { vue = true; }, etudeJeu(id))));
  await p.continuer(b ? 'Apprendre la technique' : 'Jouer');
  vider(p.zone); p.engagee = true;
  const r = await J.jouer(p, niveau(id), t);
  const delta = noter(id, r.score, r.m, r.durci, r.poids), pas = dernierPas; noterTech(id, t, r, vue); if (b) noterAtelier(t, r.score);
  return { ...r, delta, pas, p, t };
}
const mention = s => s >= 90 ? 'Magistral' : s >= 70 ? 'Bien joué' : s >= 45 ? 'Pas mal' : 'Ça va venir';
/* Dit clairement ce que le résultat change à la difficulté. */
function motNiveau(id, r) {
  if (r.delta == null) return null;
  const n = niveau(id), message = id === 'rappel';
  const t = r.delta > 0 ? (message ? 'Bravo ! Le prochain message sera plus riche.' : r.delta > 1 ? `Excellent : tu montes de ${r.delta} niveaux, te voilà au ${n}.` : `Tu passes au niveau ${n} !`)
    : r.delta < 0 ? (message ? 'Le prochain message sera plus court.' : `On redescend au niveau ${n} pour consolider.`)
    : n === NIVEAU_MAX && r.score >= 80 ? 'Niveau maximum. Chapeau !' : message ? null : n === 1 && r.score < CIBLE ? 'On reste au niveau 1, le temps de prendre le coup.' : r.pas > .15 ? `Tu approches du niveau ${n + 1}.` : r.pas < -.15 ? `Tu restes au niveau ${n}, avec des énigmes un peu plus faciles.` : `Tu restes au niveau ${n} : la bonne dose d’effort.`;
  return t && h('p', { class: 'monte' }, t);
}
function bilanJeu(p, id, r) {
  const J = JEUX[id] || { f: 'etoile', c: C.jaune };
  p.engagee = false; p.manches(0); p.consigne(mention(r.score)); son.colle();
  vider(p.zone, h('div', { class: 'intro' }, h('div', { class: 'collage' }, empreinte(J.f, 'geante'), gommette(J.f, J.c, 'geante colle')),
    h('p', { class: 'points' }, h('b', {}, String(r.score)), ' points sur 100'), h('p', { class: 'info' }, r.detail),
    motNiveau(id, r),
    conseilTech(id, r.t)));
}

/* ---------- séance du jour ---------- */
async function seance() {
  const [c, j] = jourCourant(), et = etapes(j);
  if (!j.message) { j.message = creerMessage(c, niveau('rappel')); j.message.garde = aGarder(c); sauver(); }
  while (j.etape < et.length) {
    const id = et[j.etape], txt = `Étape ${j.etape + 1} sur ${et.length}`;
    /* Temps passé, pauses oubliées exclues : une étape compte quatre minutes au plus. */
    let t0 = horloge(); const compter = () => { const t = horloge(); j.duree = (j.duree || 0) + Math.min(t - t0, 240000); t0 = t; };
    if (id === 'hier') {
      const p = plateau(C.violet, accueil, txt), r = await rappelerAncien(p, j.hier, j.ancien ? 2 : 3); p.tuer();
      S.hist.push({ j: c, id: 'hier', s: r.score, n: 1 });
    } else if (id === 'ancien') {
      const a = ARCHIVES().find(x => x.j === j.ancien);
      if (a) { const p = plateau(C.violet, accueil, txt), r = await rappelerLoin(p, a, c); p.tuer(); S.hist.push({ j: c, id, s: r.score, n: 1 }); }
    } else if (id === 'mots') {
      const p = plateau(DOMAINES.memoire[1], accueil, txt), r = await reviserMots(p, c, j.ancien ? 2 : 4); p.tuer(); if (r) S.hist.push({ j: c, id, s: r.score, n: 1 });
    } else if (id === 'message') {
      const p = plateau(C.violet, accueil, txt); j.tech ||= choisirTech('rappel'); await memoriserMessage(p, j.message, j.tech, () => { j.techVue = true; sauver(); }); p.tuer();
    } else if (id === 'rappel') {
      const p = plateau(C.violet, accueil, txt), r = await rappelerMessage(p, j.message); compter();
      j.rappel = r.score; r.delta = noter('rappel', r.score); r.pas = dernierPas; r.t = j.tech || choisirTech('rappel'); noterTech('rappel', r.t, r, j.techVue);
      j.etape++; j.fini = true; j.total = moyenne([...Object.values(j.scores), r.score]);
      S.precedent = { j: c, message: j.message }; if (j.message.garde) archiver(c, j.message); delete j.message; if (j.hier) j.hier = true; sauver();
      bilanJeu(p, 'rappel', r); await p.continuer('Voir le bilan'); return bilanJour(c, j);
    } else {
      const r = await lancer(id, accueil, txt, estAtelier(id) ? j.atelier : undefined); compter();
      j.scores[id] = r.score; j.etape++; sauver();
      bilanJeu(r.p, id, r); await r.p.continuer(j.etape === et.length - 1 ? 'Place au rappel' : 'Jeu suivant'); r.p.tuer(); compter();
      continue;
    }
    compter(); j.etape++; sauver();
  }
}
function bilanJour(c, j) {
  const f = FORME_JOUR(c), n = serie(); son.fin();
  /* Demande au navigateur de ne pas effacer la progression quand il manque de place. */
  try { navigator.storage?.persist?.().catch(() => {}); } catch (e) { /* refusé ou absent */ }
  ecran('p-bilan', h('main', { class: 'bilan' },
    h('div', { class: 'collage' }, empreinte(f, 'enorme'), gommette(f, null, 'enorme colle')),
    h('div', {}, h('h1', {}, `${j.total} points`), h('p', { class: 'chapo' }, `Gommette collée${j.duree ? ` en ${minutes(j.duree)}` : ''}. ${n > 1 ? `${n} jours d’affilée, continue !` : 'Première d’une longue série ?'}`),
      h('ul', { class: 'lignes' }, [...Object.entries(j.scores).filter(([id]) => JEUX[id]), ['rappel', j.rappel]].map(([id, s]) => { const [nom, forme, coul, methode] = ficheJour(id, j); return h('li', {}, gommette(forme, coul), h('span', {}, nom, h('small', {}, methode)), h('b', {}, String(s))); })),
      h('button', { class: 'btn grand', onclick: accueil }, 'Voir mon calendrier'))));
}

/* ---------- jeux libres ---------- */
async function libre(id, voulue) {
  const r = await lancer(id, tousLesJeux, estAtelier(id) ? 'Atelier libre' : 'Jeu libre', voulue), p = r.p;
  bilanJeu(p, id, r);
  p.zone.append(h('div', { class: 'barre' }, h('button', { class: 'btn', onclick: () => libre(id, estAtelier(id) ? r.t : undefined) }, 'Rejouer'), h('button', { class: 'btn doux', onclick: tousLesJeux }, 'Tous les jeux')));
}
function tousLesJeux() {
  ecran('p-jeux', entete('jeux'), h('main', { class: 'jeux' }, h('h1', {}, 'Tous les jeux'), h('p', { class: 'chapo' }, 'Joue autant que tu veux. Chaque jeu part du niveau 1, puis suit tes résultats.'),
    h('section', { class: 'besoins', style: '--d:#17163b' }, h('h2', {}, 'Atelier'), h('div', {}, h('p', {}, 'De quoi as-tu besoin ?'), ['memo', 'atelier'].map(d => h('div', { class: 'groupe', style: `--g:${DOMAINES[JEUX[d].d][1]}` }, h('h3', {}, DOMAINES[JEUX[d].d][0]), h('div', {}, BESOINS.filter(b => b.d === d).map(b => h('button', { class: 'etiq', onclick: () => libre(d, choisirAtelier(d, b)) }, b.nom))))))),
    Object.entries(DOMAINES).map(([d, [nom, coul]]) => h('section', { style: `--d:${coul}` }, h('h2', {}, nom), h('div', { class: 'rangee' }, parDomaine(d).filter(id => !estAtelier(id)).map(id => h('button', { class: 'jeu', onclick: () => libre(id) }, gommette(JEUX[id].f, JEUX[id].c), h('b', {}, JEUX[id].nom), h('span', {}, SCIENCE[id].nom), h('small', {}, `Niveau ${niveau(id)}`))))))));
}

/* ---------- science ---------- */
function science() {
  const principe = (forme, coul, titre, texte, refs) => h('li', { class: 'etude' }, gommette(forme, coul), h('div', {}, h('h3', {}, titre), h('p', {}, texte), h('p', { class: 'refs' }, liensRef(refs))));
  const ligne = id => { const J = JEUX[id] || { nom: 'Le message, le rappel et le souvenir', f: 'etoile', c: C.jaune }, x = SCIENCE[id]; return h('article', { class: 'etude' }, gommette(J.f, J.c), h('div', {}, h('h3', {}, J.nom), h('p', { class: 'methode' }, x.nom), h('p', {}, x.texte), h('p', { class: 'refs' }, liensRef(x.refs)))); };
  ecran('p-science', entete('science'), h('main', { class: 'science' }, h('h1', {}, 'La science derrière Méninges'),
    h('p', { class: 'chapo' }, 'Les étapes de la séance, le réglage de la difficulté et les jeux s’appuient sur des études publiées, que tu peux ouvrir ici.'),
    h('section', { class: 'methode-seance' }, h('h2', {}, 'Comment ta séance est construite'), h('ul', { class: 'etudes' },
      principe('lune', C.violet, 'Se souvenir après un délai', 'La séance s’ouvre sur le message de la fois d’avant. Un message tous les quatre jours environ revient aussi après une semaine, puis un mois, et tes mots du Carnet reviennent à leur date. Une étude sur plus de 1 350 personnes montre que plus on veut retenir longtemps, plus il faut espacer.', ['cepeda', 'cepeda2']),
      principe('etoile', C.jaune, 'Se tester plutôt que relire', 'À la fin, tu réponds de mémoire. Dans une étude de 2006, les étudiants qui s’étaient testés retenaient nettement plus de choses une semaine après que ceux qui avaient relu. Tu écris tes réponses avant de voir des choix : retrouver seul aide plus que reconnaître.', ['roediger', 'rowland']),
      principe('rond', C.orange, 'Revoir ses erreurs', 'Un calcul raté au Sprint revient un peu plus tard, puis les jours suivants. S’entraîner sur des multiplications précises change la façon dont le cerveau les traite : on se souvient plus, on recalcule moins.', ['delazer']),
      principe('fleur', C.bleu, 'Expliquer avec ses mots', 'Après certaines énigmes, tu formules la règle avant de la lire. Une méta-analyse trouve un effet moyen de cette habitude sur l’apprentissage.', ['bisra']),
      principe('triangle', C.rouge, 'Rester à la bonne difficulté', 'Le niveau se règle après chaque partie pour que tu réussisses environ 85 % du temps. Il monte plus vite quand tu enchaînes les réussites, et les jeux de logique s’ajustent aussi d’une question à l’autre. Pour la vitesse visuelle, les entraînements qui s’adaptent donnent de meilleurs résultats. Un modèle théorique de 2019 situe l’apprentissage le plus rapide vers 85 % de réussite.', ['edwards', 'wilson']),
      principe('carre', C.vert, 'S’exercer sur des tâches étudiées', 'Les dix-neuf jeux adaptent des exercices de laboratoire ou des tests cliniques. L’étude ACTIVE a suivi 2 832 personnes : dix ans après, l’entraînement au raisonnement et à la vitesse laissait encore une trace.', ['rebok']))),
    [3, 2, 1].map(n => h('section', {}, h('h2', {}, PREUVES[n]), h('div', { class: 'etudes' }, Object.keys(SCIENCE).filter(id => SCIENCE[id].n === n).map(ligne)))),
    h('section', { class: 'ecartes' }, h('h2', {}, 'Les limites, en clair'), h('ul', {},
      h('li', {}, 'On progresse nettement sur ce qu’on entraîne, moins sur ce qui y ressemble. Que ces jeux améliorent la vie de tous les jours, les preuves sont minces : c’est la conclusion d’une grande revue de 2016 (', liensRef(['simons']), ').'),
      h('li', {}, 'Le bilan du mois mesure des exercices absents des jeux. C’est un repère personnel, pas un test validé : sans groupe de comparaison, il ne prouve rien à lui seul.'),
      h('li', {}, 'Les principales études sur la vitesse et le raisonnement portent sur des personnes de 65 ans et plus.'),
      h('li', {}, 'Méninges adapte ces exercices, ce ne sont pas les logiciels testés dans les études. Ce n’est pas un traitement médical.'))),
    h('section', { class: 'ecartes' }, h('h2', {}, 'Les tableaux de L’œil du peintre'), h('details', { class: 'credits' }, h('summary', {}, 'Crédits des 120 tableaux'),
      h('p', {}, 'Reproductions de Wikimedia Commons, recadrées pour retirer cadres et signatures, puis réduites.'),
      h('ul', {}, Object.values(PEINTRES).flatMap(P => P.toiles.map(([, , titre, lieu, page, licence]) => h('li', {}, h('i', {}, titre), `, ${P.nom}${lieu ? `. ${lieu}` : ''}. `, h('a', { href: SOURCE_TABLEAUX + page, target: '_blank', rel: 'noopener' }, 'Wikimedia Commons'), `, ${licence}.`)))))),
    h('section', { class: 'ecartes' }, h('h2', {}, 'Les jeux retirés'), h('ul', {},
      h('li', {}, h('b', {}, 'Les paires, La monnaie, La cible, Les balances, La grille. '), 'Aucun essai solide trouvé pour montrer que s’y entraîner sert à quelque chose.'),
      h('li', {}, h('b', {}, 'La planche. '), 'S’entraîner à mémoriser des images améliore l’exercice, avec peu d’effet ailleurs (', liensRef(['cai']), ').'),
      h('li', {}, h('b', {}, 'La ligne. '), 'Placer des nombres sur un trait. Preuves chez des enfants, et le jeu plaisait peu : L’atelier de calcul l’a remplacé.'),
      h('li', {}, h('b', {}, 'Estimer des quantités de points. '), 'Envisagé puis écarté : un premier résultat positif n’a pas été confirmé (', liensRef(['szk']), ').')))));
}
accueil();
