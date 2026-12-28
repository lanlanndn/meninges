'use strict';
/* Page Progrès. L'indice combine le niveau joué et la réussite : comme la difficulté
   s'adapte, le score seul resterait plat alors que le joueur progresse. */
const SVGNS = 'http://www.w3.org/2000/svg';
const sv = (t, a = {}, ...c) => { const e = document.createElementNS(SVGNS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...c); return e; };
const indice = x => x.n * x.s / NIVEAU_MAX;
const jourCourt = c => depuisCle(c).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const jourLong = c => depuisCle(c).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const ecartJours = (a, b) => numeroJour(b) - numeroJour(a);
const PERIODES = { 7: '7 jours', 30: '30 jours', 90: '3 mois', 0: 'Tout' };
let periode = 30, jeuSuivi = null;

const moyenneDe = t => t.reduce((a, b) => a + b, 0) / t.length;
/* Pour chaque jour joué : la forme récente (2 dernières parties) de chaque jeu, moyennée par domaine puis au total.
   Un jeu jamais essayé compte zéro : l'indice monte quand on progresse et quand on découvre un jeu,
   et la première partie au niveau 1 d'un nouveau jeu ne crée pas de fausse baisse. */
function historique() {
  const forme = {}, jours = [];
  const parties = S.hist.filter(x => JEUX[x.id]).sort((a, b) => a.j < b.j ? -1 : a.j > b.j ? 1 : 0);
  for (let i = 0; i < parties.length; i++) {
    const x = parties[i]; (forme[x.id] ||= []).push(indice(x)); if (forme[x.id].length > 2) forme[x.id].shift();
    if (parties[i + 1]?.j === x.j) continue;
    const dom = {}; for (const d in DOMAINES) dom[d] = moyenneDe(parDomaine(d).map(id => forme[id] ? moyenneDe(forme[id]) : 0));
    jours.push({ j: x.j, dom, tout: moyenneDe(Object.values(dom)), joues: new Set(parties.filter(y => y.j === x.j).map(y => JEUX[y.id].d)) });
  }
  return jours;
}

/* Graduations rondes couvrant [0, max]. */
function graduations(max) {
  const brut = max / 3 || 1, p = 10 ** Math.floor(Math.log10(brut)), pas = Math.max(1, [1, 2, 5, 10].map(k => k * p).find(k => k >= brut));
  return Array.from({ length: Math.ceil(max / pas) + 1 }, (_, i) => i * pas);
}

/* Courbe interactive : repère vertical, info-bulle, flèches du clavier. series = [{ nom, coul, pts: [{ j, v }] }] */
function graphe({ titre, series, debut, fin, max, reperes, ref, unite = '', haut = 240, aire }) {
  const boite = h('div', { class: 'graphe', tabindex: '0', role: 'group', 'aria-label': `${titre}. Flèches gauche et droite pour parcourir les dates.` });
  const bulle = h('div', { class: 'bulle', 'aria-live': 'polite' }), dates = [...new Set(series.flatMap(s => s.pts.map(p => p.j)))].sort();
  const sommet = max || Math.max(1, ref?.v || 0, ...series.flatMap(s => s.pts.map(p => p.v))), grad = reperes || (max ? [0, max / 2, max] : graduations(sommet)), Y = grad.at(-1);
  const fmt = v => `${nf.format(Math.round(v * 10) / 10)}${unite ? ' ' + unite : ''}`;
  let actif = -1, X = () => 0, y = () => 0, repere, W = 0;
  const G = 40, D = 26, H = 14, B = 30;
  const dessine = () => {
    W = boite.clientWidth; if (!W) return;
    const duree = Math.max(1, ecartJours(debut, fin)); X = c => G + ecartJours(debut, c) / duree * (W - G - D); y = v => H + (1 - v / Y) * (haut - H - B);
    const g = sv('svg', { width: W, height: haut, 'aria-hidden': 'true' });
    for (const v of grad) { g.append(sv('path', { d: `M${G} ${y(v)}H${W - D}`, class: 'grad' }), sv('text', { x: G - 9, y: y(v) + 4, 'text-anchor': 'end' }, nf.format(v))); }
    /* Dates à intervalle régulier, en remontant depuis aujourd'hui. */
    const saut = Math.max(1, Math.ceil(duree / Math.max(1, Math.floor((W - G - D) / 105))));
    for (let k = 0; k <= duree; k += saut) { const c = decale(fin, -k), x = X(c); g.append(sv('text', { x, y: haut - 8, 'text-anchor': !k ? 'end' : x < G + 24 ? 'start' : 'middle' }, c === cleJour() ? 'aujourd’hui' : jourCourt(c))); }
    if (ref) { g.append(sv('path', { d: `M${G} ${y(ref.v)}H${W - D}`, class: 'refl' }), sv('text', { x: W - D, y: y(ref.v) - 7, 'text-anchor': 'end', class: 'fort' }, `${ref.nom} : ${fmt(ref.v)}`)); }
    repere = sv('path', { class: 'repere', d: '' }); g.append(repere);
    for (const s of series) {
      if (!s.pts.length) continue;
      const d = s.pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.j)} ${y(p.v)}`).join('');
      if (aire && s.pts.length > 1) g.append(sv('path', { d: `${d}L${X(s.pts.at(-1).j)} ${y(0)}L${X(s.pts[0].j)} ${y(0)}Z`, fill: s.coul, opacity: '.1' }));
      g.append(sv('path', { d, class: 'trace', stroke: s.coul }));
      /* Peu de points : on les montre tous. Sinon, seulement le dernier. */
      const montre = s.pts.length <= 14 ? s.pts : [s.pts.at(-1)];
      for (const p of montre) g.append(sv('circle', { cx: X(p.j), cy: y(p.v), r: p === s.pts.at(-1) ? 5.5 : 4, fill: s.coul, class: 'pt-g' }));
    }
    boite.querySelector('svg')?.remove(); boite.prepend(g); if (actif >= 0) montrer(actif);
  };
  const montrer = i => {
    actif = borne(i, 0, dates.length - 1); const c = dates[actif]; if (!c) return;
    repere.setAttribute('d', `M${X(c)} ${H}V${haut - B}`);
    vider(bulle, h('span', {}, maj1(jourLong(c))), series.map(s => { const p = s.pts.find(q => q.j === c); return p && h('p', {}, h('i', { style: `background:${s.coul}` }), h('b', {}, fmt(p.v)), series.length > 1 ? ` ${s.nom}` : ''); }));
    bulle.classList.add('vue'); const l = bulle.offsetWidth; bulle.style.left = borne(X(c) + 12 + l > W ? X(c) - l - 12 : X(c) + 12, 0, Math.max(0, W - l)) + 'px';
  };
  const cacher = () => { actif = -1; bulle.classList.remove('vue'); repere?.setAttribute('d', ''); };
  boite.append(bulle);
  boite.addEventListener('pointermove', e => { const x = e.clientX - boite.getBoundingClientRect().left; if (dates.length) montrer(dates.reduce((m, c, i) => Math.abs(X(c) - x) < Math.abs(X(dates[m]) - x) ? i : m, 0)); });
  boite.addEventListener('pointerleave', cacher); boite.addEventListener('blur', cacher);
  boite.addEventListener('focus', () => { if (actif < 0 && boite.matches(':focus-visible')) montrer(dates.length - 1); });
  boite.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); montrer((actif < 0 ? dates.length : actif) + d); } });
  new ResizeObserver(() => requestAnimationFrame(dessine)).observe(boite);
  return boite;
}

const attente = t => h('p', { class: 'creux-graph' }, t);
function tendance(pts, unite = 'points') {
  if (pts.length < 2) return 'Joue un autre jour pour voir la courbe se dessiner.';
  const d = Math.round(pts.at(-1).v - pts[0].v);
  return d > 0 ? `En hausse de ${d} ${unite} sur la période.` : d < 0 ? `En baisse de ${-d} ${unite} sur la période. Ça arrive, surtout en montant de niveau.` : 'Stable sur la période.';
}

/* Copie de la progression dans un fichier, rappelée à l'accueil après dix séances sans copie. */
function exporter() {
  S.exporte = cleJour(); sauver();
  const u = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); h('a', { href: u, download: `meninges-${cleJour()}.json` }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}
const exportUtile = () => Object.entries(S.jours).filter(([c, j]) => j.fini && c > (S.exporte || '')).length >= 10;

function progres() {
  const auj = cleJour(), H = historique(), premiers = [...S.hist.map(x => x.j), ...Object.keys(S.jours).filter(c => S.jours[c].fini)].sort();
  const debut = periode ? decale(auj, 1 - periode) : [premiers[0] || auj, decale(auj, -6)].sort()[0], dans = c => c >= debut && c <= auj;
  const V = H.filter(x => dans(x.j)), finis = Object.entries(S.jours).filter(([, j]) => j.fini), nbS = finis.length, commun = { debut, fin: auj };
  const tout = V.map(x => ({ j: x.j, v: x.tout }));
  /* Même échelle pour l'indice et les domaines ; elle s'élargit avec les progrès. */
  const plusHaut = Math.max(0, ...V.flatMap(x => [x.tout, ...Object.values(x.dom)])), echelle = [20, 50].find(k => plusHaut <= k) || 100;

  /* Un point par jour : la moyenne quand il y a eu plusieurs parties. */
  const parJour = (l, val, reduit) => { const m = new Map(); for (const x of l) if (dans(x.j) && val(x) != null) m.set(x.j, [...(m.get(x.j) || []), val(x)]); return [...m].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([j, t]) => ({ j, v: reduit(t) })); };
  const moy = moyenneDe;
  const serieRappel = [{ nom: 'Après une semaine ou un mois', coul: '#7443c9', pts: parJour(S.hist.filter(x => x.id === 'ancien'), x => x.s, moy) }, { nom: 'En fin de séance', coul: '#2f55e0', pts: parJour(S.hist.filter(x => x.id === 'rappel'), x => x.s, moy) }, { nom: 'À la séance suivante', coul: '#d9660a', pts: parJour(S.hist.filter(x => x.id === 'hier'), x => x.s, moy) }];

  /* Suivi d'un jeu : sa mesure réelle quand il en a une, et le niveau atteint. */
  const joues = Object.keys(JEUX).filter(id => S.hist.some(x => x.id === id));
  if (!joues.includes(jeuSuivi)) jeuSuivi = joues[0] || null;
  const detailJeu = h('div', {});
  const dessineJeu = () => {
    if (!jeuSuivi) return vider(detailJeu, attente('Joue une première partie pour suivre un jeu en détail.'));
    const J = JEUX[jeuSuivi], coul = DOMAINES[J.d][1], l = S.hist.filter(x => x.id === jeuSuivi), niv = parJour(l, x => x.n, t => t.at(-1)), cartes = [];
    if (!niv.length) return vider(detailJeu, attente('Pas de partie sur cette période.'));
    const carte = (titre, note, g) => h('div', { class: 'carte-g' }, h('h3', {}, h('i', { style: `background:${coul}` }), titre), h('p', { class: 'note-g' }, note), g);
    if (J.unite) {
      const [mesure, sens, unite] = J.unite, mieux = t => sens > 0 ? Math.max(...t) : Math.min(...t), pts = parJour(l, x => x.m, mieux);
      if (pts.length) cartes.push(carte(mesure, sens < 0 ? 'Meilleur résultat du jour. Plus la courbe descend, plus tu es rapide.' : 'Meilleur résultat du jour.', graphe({ titre: `${J.nom}, ${mesure}`, series: [{ nom: J.nom, coul, pts }], unite, ref: { nom: 'Record', v: mieux(l.filter(x => x.m != null).map(x => x.m)) }, ...commun })));
    }
    cartes.push(carte('Niveau joué', 'De 1 à 15. Il se règle pour que tu réussisses environ 85 % du temps.', graphe({ titre: `${J.nom}, niveau joué`, series: [{ nom: 'Niveau', coul, pts: niv }], max: NIVEAU_MAX, reperes: [0, 5, 10, 15], ...commun })));
    vider(detailJeu, h('div', { class: cartes.length > 1 ? 'multiples' : '' }, cartes));
  };
  const choixJeu = h('select', { class: 'choix-jeu', 'aria-label': 'Jeu à suivre', onchange: e => { jeuSuivi = e.target.value; dessineJeu(); } }, joues.map(id => h('option', { value: id, selected: id === jeuSuivi }, JEUX[id].nom)));
  dessineJeu();

  /* Sauvegarde */
  const msg = h('p', { class: 'info', 'aria-live': 'polite' });
  const fichier = h('input', { type: 'file', accept: '.json,application/json', class: 'sr', tabindex: '-1', 'aria-hidden': 'true', onchange: async e => {
    try {
      const b = JSON.parse(await e.target.files[0].text());
      if (b.version !== 1 || typeof b.jours !== 'object' || typeof b.niveaux !== 'object' || !Array.isArray(b.hist)) throw 0;
      if (S.hist.length && !confirm('Remplacer la progression actuelle par celle du fichier ?')) return;
      S = adapter(b); sauver(true); progres();
    } catch (x) { msg.textContent = 'Ce fichier n’est pas une sauvegarde de Méninges. Choisis un fichier « meninges-….json ».'; }
  } });

  const lignes = [...new Set([...V.map(x => x.j), ...finis.map(([c]) => c).filter(dans)])].sort().reverse(), a = (id, c) => { const l = S.hist.filter(x => x.id === id && x.j === c); return l.length ? Math.round(moy(l.map(x => x.s))) : '–'; };
  ecran('p-progres', entete('progres'), h('main', { class: 'progres' }, h('h1', {}, 'Progrès'),
    h('p', { class: 'chapo' }, nbS ? `${nbS} séance${nbS > 1 ? 's' : ''} terminée${nbS > 1 ? 's' : ''}.${serie() > 1 ? ` Série en cours : ${serie()} jours.` : ''}` : H.length ? 'Termine une séance du jour pour lancer ta série.' : 'Termine ta première séance pour voir tes courbes.'),
    h('div', { class: 'segments periodes', role: 'group', 'aria-label': 'Période' }, Object.entries(PERIODES).sort((x, z) => (+x[0] || 1e9) - (+z[0] || 1e9)).map(([k, t]) => h('button', { 'aria-pressed': String(+k === periode), onclick: () => { const y = scrollY; periode = +k; progres(); scrollTo(0, y); document.querySelector('.periodes [aria-pressed=true]').focus({ preventScroll: true }); } }, t))),

    h('section', {}, h('h2', {}, 'Ton indice de progression'),
      tout.length ? [h('div', { class: 'carte-g tete' }, h('div', { class: 'chiffre' }, h('b', {}, String(Math.round(tout.at(-1).v))), h('span', {}, 'sur 100'), h('p', {}, tendance(tout))), graphe({ titre: 'Indice de progression', series: [{ nom: 'Indice', coul: '#2f55e0', pts: tout }], max: echelle, haut: 280, aire: true, ...commun })),
        h('p', { class: 'sous' }, 'L’indice combine le niveau joué et ta réussite, sur l’ensemble des jeux. Comme chaque jeu commence au niveau 1, il part de tout en bas ; 100 demande de tout réussir au niveau 15.')] : attente(H.length ? 'Aucune partie sur cette période. Choisis une période plus longue.' : 'Ta courbe apparaîtra ici après ta première partie.')),

    h('section', {}, h('h2', {}, 'Domaine par domaine'), h('div', { class: 'multiples' }, Object.entries(DOMAINES).map(([d, [nom, coul]]) => {
      const pts = V.filter(x => x.joues.has(d)).map(x => ({ j: x.j, v: x.dom[d] }));
      return h('div', { class: 'carte-g' }, h('h3', {}, h('i', { style: `background:${coul}` }), nom, pts.length > 0 && h('b', {}, String(Math.round(pts.at(-1).v)))), pts.length ? graphe({ titre: `Indice ${nom}`, series: [{ nom, coul, pts }], max: echelle, haut: 170, aire: true, ...commun }) : h('p', { class: 'vide-g' }, 'Pas encore joué sur cette période.'));
    }))),

    h('section', {}, h('h2', {}, 'Ce que ta mémoire garde'), h('p', { class: 'sous' }, 'Part du message retrouvée, le jour même à la séance suivante, puis bien plus tard. Quand les courbes se rapprochent, tu oublies moins.'),
      serieRappel.some(s => s.pts.length) ? h('div', { class: 'carte-g' }, h('ul', { class: 'legende' }, serieRappel.map(s => h('li', {}, h('i', { style: `background:${s.coul}` }), s.nom))), graphe({ titre: 'Part du message retrouvée', series: serieRappel, max: 100, unite: '%', ...commun })) : attente('Va jusqu’au rappel d’une séance pour démarrer cette courbe.')),

    carteBilan(commun),

    h('section', {}, h('div', { class: 'titre-choix' }, h('h2', {}, 'Un jeu à la loupe'), joues.length > 0 && choixJeu), detailJeu),

    lignes.length > 0 && h('details', { class: 'tableau' }, h('summary', {}, 'Voir les chiffres en tableau'), h('div', { class: 'defile' }, h('table', {}, h('thead', {}, h('tr', {}, ['Jour', 'Points de la séance', 'Indice', ...Object.values(DOMAINES).map(x => x[0]), 'Rappel', 'Séance suivante'].map(t => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, lignes.map(c => { const x = V.find(v => v.j === c), j = S.jours[c]; return h('tr', {}, h('th', { scope: 'row' }, jourCourt(c)), h('td', {}, j?.fini ? String(j.total) : '–'), h('td', {}, x ? String(Math.round(x.tout)) : '–'), Object.keys(DOMAINES).map(d => h('td', {}, x?.dom[d] ? String(Math.round(x.dom[d])) : '–')), h('td', {}, String(a('rappel', c))), h('td', {}, String(a('hier', c)))); }))))),

    h('section', {}, h('h2', {}, 'Tes niveaux'), h('p', { class: 'sous' }, 'Tout commence au niveau 1. Au-dessus de 85 points, ça monte ; en dessous, ça redescend, un peu ou beaucoup selon l’écart.'),
      h('div', { class: 'niveaux' }, Object.entries(DOMAINES).map(([d, [nom, coul]]) => h('div', { style: `--d:${coul}` }, h('h3', {}, nom), [...parDomaine(d), ...(d === 'memoire' ? ['rappel'] : [])].map(id => {
        const nb = S.hist.filter(x => x.id === id).length;
        return h('div', { class: 'niv' }, h('b', {}, JEUX[id]?.nom || 'Le message du jour'), crans(id), h('small', {}, nb ? `Niveau ${niveau(id)}, ${nb} partie${nb > 1 ? 's' : ''}` : 'Pas encore joué'));
      }))))),
    h('section', { class: 'sauvegarde' }, h('h2', {}, 'Sauvegarde'), h('p', {}, 'Ta progression reste dans ce navigateur, sur cet ordinateur. Exporte-la avant de changer de navigateur ou de machine.'),
      h('div', { class: 'barre' }, h('button', { class: 'btn', onclick: exporter }, 'Exporter'), h('button', { class: 'btn doux', onclick: () => fichier.click() }, 'Importer'), fichier), msg)));
}
