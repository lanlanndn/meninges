'use strict';
/* Les mini-jeux et le message du jour. Chaque jeu : async jouer(p, niveau) -> { score, detail, m }
   m = la performance brute (empan, millisecondes…), suivie dans la page Progrès. */

const enonce = (...t) => h('p', { class: 'enonce' }, ...t);

/* ================= RÉPONSES ÉCRITES ================= */
/* On cherche d'abord seul, puis, en cas d'échec, on reconnaît parmi quatre choix, pour la moitié des points. */
const sansAccent = t => t.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const MOTS_VIDES = new Set('le la les l un une des du de d au aux a c dans sous derriere devant pres sur chez fond rue avenue place quai deux vieux en et pour mon ma mes'.split(' '));
const motsUtiles = t => sansAccent(t).split(/[^a-z]+/).filter(x => x && !MOTS_VIDES.has(x));
/* Nombre de fautes entre deux mots : lettre oubliée, ajoutée, remplacée, ou deux voisines inversées. */
function distance(a, b) {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) m[i][j] = Math.min(m[i][j], m[i - 2][j - 2] + 1);
  }
  return m[a.length][b.length];
}
/* Ces mots ne suffisent pas à eux seuls : « tour » ne dit pas la tour Eiffel, « grand » ne dit pas la grand-mère.
   Le verbe d'un geste non plus : « fermer » ne dit pas quoi. */
const MOTS_FAIBLES = new Set('tour pole grand mere rose rouge bleu gauche petit secs pliantes poche laine sauter pied bord coin salle haut trois tire temps epoque moyen age directs'.split(' '));
const VERBE = /(er|ir|ire|dre)$/;
/* Tous les mots que le jeu fait retenir : en citer un à la place ou en plus du bon n'est ni une faute de frappe, ni une précision. */
const singulier = x => x.length > 3 ? x.replace(/[sx]$/, '') : x;
let connus = null;
const motsConnus = () => connus ||= new Set([PRENOMS, CHOSES, ACHATS, OBJETS, COURSES, MOTS.map(x => x.f), ITALIEN.map(x => x[1]), FAITS.map(x => [x[2], x[3]]), ORDRES.map(x => x.slice(1)), MOMENTS.map(x => x[1].split(' ').slice(1).join(' ')), RUES, VILLES, TABLES, RESTOS, GARER, ANIMAUX, GAMELLES, RELAIS, POINTS, VISITES.map(x => x[0])].flat(9).flatMap(motsUtiles).map(singulier));
/* Tolérant sur les accents, les articles et une faute de frappe ; strict sur les nombres, et une seule réponse à la fois. */
function memeReponse(r, bon) {
  bon = String(bon); r = String(r);
  if (/\d/.test(bon)) return (r.match(/\d+/g) || []).map(Number).join() === bon.match(/\d+/g).map(Number).join();
  const a = motsUtiles(r.replace(/^c.est /i, '')), b = motsUtiles(bon), connu = x => motsConnus().has(singulier(x));
  const pareil = (x, y) => singulier(x) === singulier(y) || !connu(x) && distance(x, y) <= (y.length >= 9 ? 2 : y.length >= 4 ? 1 : 0);
  if (a.join('') === b.join('')) return true;
  const trouves = b.filter(y => a.some(x => pareil(x, y))), enTrop = a.filter(x => !b.some(y => pareil(x, y)));
  if (enTrop.length > 2 || enTrop.some(connu)) return false;
  return trouves.length === b.length || trouves.some(y => !MOTS_FAIBLES.has(y) && !(y === b[0] && VERBE.test(y)));
}
async function rappelLibre(p, { bon, o, rendu, mieux = 'Oui !' }) {
  p.solution = bon; const r = await p.ecrire(), ok = memeReponse(r, bon);
  if (ok) { await p.verdict(true, `${mieux} ${maj1(String(bon))}.`, 800); return 100; }
  p.consigne(r ? 'Pas tout à fait. Le reconnais-tu ici ?' : 'Le reconnais-tu parmi ces réponses ?'); p.zone.lastChild.remove();
  const c = await p.choix(o, bon, rendu), vu = c === bon;
  await p.verdict(vu, vu ? 'C’est ça. La prochaine fois, sans aide !' : `C’était : ${bon}.`, vu ? 900 : 1900);
  return vu ? 50 : 0;
}
/* Citer de mémoire les éléments d'une liste, un par un. Renvoie les éléments trouvés. */
async function citer(p, liste, essais) {
  const trouves = [], cites = h('div', { class: 'sac large' }); let faits = 0;
  while (faits < essais && trouves.length < liste.length) {
    vider(p.zone, cites); p.solution = liste.find(x => !trouves.includes(x));
    const r = await p.ecrire(faits ? 'J’ai fini' : 'Je ne sais plus'); if (!r) break;
    /* Plusieurs éléments écrits d'un coup : chacun compte pour un essai. */
    for (const mot of r.split(/\s*[,;]\s*|\s+et\s+/).filter(Boolean)) {
      if (faits >= essais) break;
      if (trouves.some(y => memeReponse(mot, y))) continue;
      const x = liste.find(y => !trouves.includes(y) && memeReponse(mot, y));
      faits++; if (x) trouves.push(x); cites.append(h('span', { class: 'etiq' }, x || mot));
    }
    son.clic();
  }
  return trouves;
}
/* La consigne d'une liste à citer : le nombre d'essais est annoncé. */
const citerTous = (N, quoi) => `${quoi} Écris-les un par un, en ${N + 1} essais.`;

/* Temps passé à jouer depuis `debut` : formuler une règle prend le temps qu'il faut, sans raccourcir la partie. */
const tempsJoue = (p, debut) => horloge() - debut - (p.explique || 0);
/* --- expliquer la règle avec ses mots, puis comparer --- */
async function expliquer(p, question, regle) {
  const t0 = horloge();
  const zone = h('form', { class: 'explique', onsubmit: e => e.preventDefault() }), champ = h('textarea', { class: 'phrase', rows: '1', maxlength: '240', 'aria-label': question });
  p.zone.append(zone); p.solution = null;
  const dit = await p.joueur(ok => {
    vider(zone, h('p', { class: 'question' }, question), champ, h('div', { class: 'barre' }, h('button', { class: 'btn doux', type: 'button', onclick: () => ok('') }, 'Voir la règle'), h('button', { class: 'btn', type: 'button', onclick: () => champ.value.trim() ? ok(champ.value.trim()) : champ.focus() }, 'Comparer')));
    champ.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && champ.value.trim()) { e.preventDefault(); ok(champ.value.trim()); } };
    champ.focus({ preventScroll: true });
  });
  vider(zone, dit && h('p', {}, h('b', {}, 'Toi : '), dit), h('p', {}, h('b', {}, 'La règle : '), regle));
  await p.continuer(dit ? 'J’ai comparé' : 'Continuer'); zone.remove(); p.explique = (p.explique || 0) + horloge() - t0;
}

/* ================= MÉMOIRE ================= */

/* long : longueur aux manches 1 et 3, puis 2 et 4. Une demi-case de plus en moyenne suffit à distinguer deux niveaux voisins. */
const planChemin = n => { const x = n < 2 ? 3 : 3 + n * .6 + 1e-9; return { cote: n < 3 ? 3 : n < 7 ? 4 : 5, long: [Math.floor(x), Math.floor(x + .5)], ms: Math.max(330, 620 - n * 28) }; };
/* Au-dessus du niveau du joueur, un raté vaut toujours autant : tenter plus dur ne doit pas coûter un niveau. */
const RATE = 45;
async function jeuChemin(p, n) {
  const { cote, long: base, ms } = planChemin(n), scores = [];
  let plus = 0, ecart = 0, max = 0;
  p.manches(4);
  for (let m = 0; m < 4; m++) {
    const long = borne(base[m % 2] + plus, 3, cote * cote - 1); ecart += long - base[m % 2];
    const cases = Array.from({ length: cote * cote }, (_, i) => h('button', { class: 'dalle', disabled: true, tabindex: '-1', 'aria-label': `Case ${i + 1}` }));
    vider(p.zone, h('div', { class: 'dalles', style: `--c:${cote}` }, cases));
    /* Le chemin avance de case en case voisine, sans repasser. */
    const tirage = () => p.inedit(() => {
      let c = [];
      while (c.length < long) {
        if (!c.length) { c = [rnd(0, cote * cote - 1)]; continue; }
        const d = c.at(-1), x = d % cote, y = Math.floor(d / cote);
        const v = cases.map((_, i) => i).filter(i => !c.includes(i) && Math.max(Math.abs(i % cote - x), Math.abs(Math.floor(i / cote) - y)) === 1);
        if (v.length) c.push(pioche(v)); else c = [];
      }
      return c;
    }, c => [c.join(), 'départ' + c[0]]);
    let ch, coupe = false;
    do {
      ch = p.solution = tirage();
      p.consigne(coupe ? 'La pause a effacé ce chemin. En voici un autre…' : 'Regarde bien le chemin…');
      await p.attendre(coupe ? 2200 : m ? 900 : 1300); coupe = false;
      for (let i = 0; i < long && !coupe; i++) {
        cases[ch[i]].classList.add('lit'); son.ton(i);
        coupe = await p.montrer(ms);
        cases[ch[i]].classList.remove('lit');
        coupe ||= await p.montrer(110);
      }
    } while (coupe);
    p.consigne('À toi : refais le chemin dans l’ordre.');
    let bons = 0, ici = cote * Math.floor(cote / 2) + Math.floor(cote / 2);
    const reussi = await p.joueur(ok => {
      cases.forEach((b, i) => {
        b.disabled = false;
        b.onfocus = () => { cases[ici].tabIndex = -1; ici = i; b.tabIndex = 0; };
        b.onclick = () => {
          if (b.classList.contains('ok') || bons >= long) return;
          if (i !== ch[bons]) { b.classList.add('non'); cases.forEach(x => { x.disabled = true; }); ok(false); return; }
          b.classList.add('ok'); b.textContent = bons + 1; son.ton(bons);
          if (++bons === long) ok(true);
        };
      });
      /* Au clavier : les flèches déplacent, Entrée ou espace choisit. */
      cases[ici].tabIndex = 0; cases[ici].focus({ preventScroll: true });
      p.touches = e => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
        e.preventDefault(); const x = borne(ici % cote + d[0], 0, cote - 1), y = borne(Math.floor(ici / cote) + d[1], 0, cote - 1); cases[y * cote + x].focus({ preventScroll: true });
      };
    });
    const s = reussi ? 100 : long > base[m % 2] ? RATE : Math.round(bons / long * RATE);
    scores.push(s); p.manche(s);
    if (reussi) { max = Math.max(max, long); await p.verdict(true, 'Parfait !', 800); if (m % 2) plus++; }
    else {
      ch.forEach((c, i) => { cases[c].textContent = i + 1; if (i >= bons) cases[c].classList.add('manque'); });
      await p.verdict(false, `Raté à l’étape ${bons + 1}. Voici le bon chemin.`);
      plus--;
    }
  }
  /* Un niveau vaut 0,6 case. */
  return { durci: ecart / 4 / .6, score: moyenne(scores), detail: max ? `Plus long chemin réussi : ${max} cases` : 'Chemins à retravailler', m: max || null };
}

/* Un chiffre de plus à l'endroit aux niveaux pairs, à l'envers aux niveaux impairs. */
const planChiffres = n => ({ endroit: n < 3 ? 3 : 3 + Math.floor(n / 2), envers: n < 2 ? 2 : Math.max(3, 2 + Math.floor((n - 1) / 2)), ms: Math.max(520, 880 - n * 30) });
async function jeuChiffres(p, n) {
  const plan = planChiffres(n), scores = [], rates = []; let plus = 0, ecart = 0, max = 0;
  p.manches(5);
  for (let m = 0; m < 5; m++) {
    const envers = m % 2 === 1, prevu = envers ? plan.envers : plan.endroit, l = Math.max(envers ? 2 : 3, prevu + plus); ecart += l - prevu;
    /* Ni la même suite, ni le même premier chiffre, ni une suite identique à l'envers (3 5 3). */
    const tirage = () => p.inedit(() => { let t; do { t = []; while (t.length < l) { const d = rnd(0, 9); if (d !== t.at(-1)) t.push(d); } } while (t.join() === [...t].reverse().join()); return t; }, t => [t.join(), 'début' + t[0]]);
    const e = h('div', { class: 'gros' }); vider(p.zone, e);
    let s, attendu, coupe = false;
    do {
      s = tirage(); attendu = p.solution = (envers ? [...s].reverse() : s).join('');
      p.consigne(`${coupe ? 'La pause a effacé cette suite. En voici une autre. ' : ''}${envers ? 'Retiens, tu les donneras à l’envers.' : 'Retiens les chiffres dans l’ordre.'}`);
      await p.attendre(coupe ? 2600 : 1100); coupe = false;
      for (let i = 0; i < l && !coupe; i++) {
        e.textContent = s[i]; son.ton(i); coupe = await p.montrer(plan.ms);
        e.textContent = ''; coupe ||= await p.montrer(150);
      }
    } while (coupe);
    p.consigne(envers ? 'À l’envers : du dernier au premier.' : 'Dans l’ordre, s’il te plaît.');
    vider(p.zone);
    const r = await p.saisir(l, l);
    const justes = [...attendu].filter((c, i) => c === r[i]).length;
    const sc = r === attendu ? 100 : l > prevu ? RATE : Math.round(justes / l * RATE);
    scores.push(sc); p.manche(sc); if (sc < 100) rates.push(envers ? 'envers' : 'regrouper');
    if (sc === 100) { max = Math.max(max, l); if (envers) plus++; await p.verdict(true, 'Exact !', 900); }
    else { await p.verdict(false, `C’était ${attendu.split('').join(' ')}. ${envers ? `Au départ, par blocs : ${enBlocs(s.join(''))}` : `Par blocs : ${enBlocs(attendu)}`}.`); if (envers && l > 2) plus--; }
  }
  /* Un chiffre de plus vaut deux niveaux : réussir au-dessus de son niveau ne doit pas faire redescendre. */
  return { durci: ecart / 5 * 2, score: moyenne(scores), detail: max ? `Plus longue suite retenue : ${max} chiffres` : 'Suites à retravailler', m: max || null, tech: plusFrequent(rates) };
}

/* --- visages dessinés --- */
const PRENOMS = [['Lucie', 'Nora', 'Agathe', 'Chloé', 'Inès', 'Maud', 'Salomé', 'Yasmine', 'Élise', 'Fatou'], ['Hugo', 'Karim', 'Basile', 'Tristan', 'Oscar', 'Marius', 'Victor', 'Idris', 'Paul', 'Simon']];
const METIERS = ['boulange', 'jardinage', 'musique', 'menuiserie', 'astronomie', 'cuisine', 'escalade', 'photographie'];
function visage(t) {
  const { peau, chev, coupe, lun, barbe, haut, fond, bouche } = t;
  const arriere = [`<path d="M22 50C18 20 38 12 50 12s32 8 28 38l2 32H20Z" fill="${chev}"/>`, `<circle cx="50" cy="13" r="11" fill="${chev}"/>`, '', `<g fill="${chev}"><circle cx="26" cy="38" r="13"/><circle cx="74" cy="38" r="13"/><circle cx="33" cy="23" r="13"/><circle cx="67" cy="23" r="13"/><circle cx="50" cy="17" r="14"/></g>`, `<g fill="${chev}"><circle cx="17" cy="58" r="10"/><circle cx="83" cy="58" r="10"/></g>`, ''][coupe];
  const avant = [`<path d="M27 44C28 22 44 20 50 20s22 2 23 24C62 40 56 34 53 28 47 38 38 42 27 44Z" fill="${chev}"/>`, `<path d="M27 42C27 20 42 19 50 19s23 1 23 23C66 32 58 30 50 30s-16 2-23 12Z" fill="${chev}"/>`, `<path d="M26 44C22 22 38 14 54 15c16 1 23 12 20 29-4-6-5-10-7-13-12 3-26 2-34-2-3 4-4 9-7 15Z" fill="${chev}"/>`, `<path d="M28 38C32 24 42 23 50 23s18 1 22 15C62 31 38 31 28 38Z" fill="${chev}"/>`, `<path d="M26 46C24 20 42 17 50 17s26 3 24 29C70 36 66 34 50 34S30 36 26 46Z" fill="${chev}"/>`, ''][coupe];
  const e = h('span', { class: 'visage' });
  e.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${fond}"/>${arriere}<path d="M12 104c2-20 18-25 38-25s36 5 38 25Z" fill="${haut}"/><path d="M42 66h16v14a8 8 0 0 1-16 0Z" fill="${peau}"/><ellipse cx="50" cy="48" rx="24" ry="27" fill="${peau}"/>${barbe ? `<path d="M26 50c0 18 10 27 24 27s24-9 24-27c-4 8-10 9-24 9s-20-1-24-9Z" fill="${chev}"/>` : ''}${avant}<g fill="#17163b"><circle cx="41" cy="47" r="3"/><circle cx="59" cy="47" r="3"/></g>${lun ? '<g fill="none" stroke="#17163b" stroke-width="2.500"><circle cx="41" cy="47" r="8"/><circle cx="59" cy="47" r="8"/><path d="M49 47h2"/></g>' : ''}<path d="${bouche ? 'M42 62q8 8 16 0Z' : 'M43 63q7 4 14 0'}" fill="${bouche ? '#fff' : 'none'}" stroke="${barbe ? '#fff' : '#17163b'}" stroke-width="2.200" stroke-linecap="round"/></svg>`;
  return e;
}
function gens(k) {
  const peaux = ['#f6cfae', '#e3a77c', '#b97a50', '#83502f', '#f9dcc4'], ch = ['#2b1b17', '#8a4a22', '#e2ae3f', '#c9512a', '#8d8d99'];
  const fonds = melange([C.jaune, C.rose, '#9fd8f5', '#b9e3a5', '#ffb27a', '#cdb7f2', '#f4a095', '#8fdcd3']), hauts = melange([C.bleu, C.rouge, C.vert, C.violet, '#17163b', C.orange, C.cyan, '#fff']);
  const f = melange(PRENOMS[0]), g = melange(PRENOMS[1]), met = melange(METIERS), coupes = melange([0, 1, 2, 3, 4, 5, 2, 0]);
  return Array.from({ length: k }, (_, i) => {
    const homme = coupes[i] === 2 || coupes[i] === 5 || (coupes[i] === 3 && i % 2 === 0);
    return { nom: homme ? g.pop() : f.pop(), metier: met[i], peau: pioche(peaux), chev: ch[(i * 2 + rnd(0, 1)) % 5], coupe: coupes[i], lun: Math.random() < .4, barbe: homme && Math.random() < .55, haut: hauts[i], fond: fonds[i], bouche: Math.random() < .5 };
  });
}
/* Par niveau : personnes, passions demandées, secondes par personne. Une seule marche à la fois, jamais deux niveaux pareils. */
const PLAN_VISAGES = [, [3, 0, 4.5], [4, 0, 4.5], [4, 2, 5.5], [5, 2, 5.5], [5, 3, 5.5], [6, 3, 5.5], [6, 4, 5.3], [7, 4, 5.3], [7, 5, 5.1], [7, 7, 5], [8, 7, 4.8], [8, 8, 4.6], [8, 8, 4.2], [8, 8, 3.8], [8, 8, 3.4]];
async function jeuVisages(p, n) {
  const [k, nm, s] = PLAN_VISAGES[n], avecMetier = nm > 0;
  const g = gens(k), scores = []; p.solution = g;
  const nq = k + nm; p.manches(nq);
  p.consigne(avecMetier ? 'Retiens le prénom et la passion de chacun.' : 'Retiens le prénom de chacun.');
  vider(p.zone, h('div', { class: 'galerie' }, g.map(x => h('figure', {}, visage(x), h('figcaption', {}, h('b', {}, x.nom), avecMetier && h('span', {}, x.metier))))));
  await p.observer(k * s * 1000, 'Je les connais');
  const poser = async (x, champ) => {
    const o = melange([x[champ], ...tirer(g.filter(y => y !== x).map(y => y[champ]), 3)]);
    vider(p.zone, h('div', { class: 'portrait' }, visage(x)));
    if (champ === 'nom') { p.consigne('Comment s’appelle cette personne ?'); const s = await rappelLibre(p, { bon: x.nom, o }); scores.push(s); p.manche(s); return; }
    p.consigne('Quelle est sa passion ?'); p.solution = x[champ];
    const r = await p.choix(o, x[champ]), bon = r === x[champ];
    scores.push(bon ? 100 : 0); p.manche(bon ? 100 : 0);
    await p.verdict(bon, bon ? 'Oui !' : `C’était : ${x[champ]}.`, bon ? 800 : 1900);
  };
  for (const x of melange(g)) await poser(x, 'nom');
  if (avecMetier) for (const x of tirer(g, nm)) await poser(x, 'metier');
  return { score: moyenne(scores), detail: `${scores.filter(s => s === 100).length} réponses trouvées seul sur ${nq}`, m: k };
}


/* --- le palais : méthode des lieux --- */
const LIEUX = [
  ['la porte d’entrée', '<path d="M6 21V3h12v18M3 21h18M14.500 12v1"/>'], ['le portemanteau', '<path d="M12 3v18M8 21h8M12 6l5-2M12 6L7 4M12 10l5-2M12 10L7 8"/>'],
  ['le canapé', '<path d="M5 11V7h14v4M3 11h3v4h12v-4h3v7H3zM5 18v2M19 18v2"/>'], ['la télévision', '<path d="M3 5h18v12H3zM8 21h8M12 17v4"/>'],
  ['la bibliothèque', '<path d="M4 3h16v18H4zM4 9h16M4 15h16M8 3v6M12 9v6M15 9v6M9 15v6"/>'], ['la table', '<path d="M3 8h18M5 8v12M19 8v12M9 8V5h6v3"/>'],
  ['le four', '<path d="M4 3h16v18H4zM4 8h16M7 11h10v6H7zM8 5.500h.1M12 5.500h.1M16 5.500h.1"/>'], ['l’évier', '<path d="M3 12h18v3a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM12 12V6a2.500 2.500 0 0 1 5 0"/>'],
  ['l’escalier', '<path d="M3 20h4v-4h4v-4h4V8h4V4h2"/>'], ['le lit', '<path d="M3 5v15M3 16h18v4M21 16v-3a3 3 0 0 0-3-3H8v6M3 11h5"/>'],
  ['la baignoire', '<path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V5a2 2 0 0 1 4 0M7 19v2M17 19v2"/>'], ['le balcon', '<path d="M3 12h18M3 20h18M5 12v8M9.500 12v8M14.500 12v8M19 12v8M7 9a5 5 0 0 1 10 0"/>']];
const CHOSES = ['un homard', 'une trompette', 'un cactus', 'une échelle', 'un pingouin', 'une pastèque', 'un parachute', 'une ancre', 'un tambour', 'une girafe', 'un aimant', 'une citrouille', 'un violon', 'une tortue', 'un casque', 'une bougie', 'un hérisson', 'une montgolfière', 'un marteau', 'une cloche', 'un flamant rose', 'une valise', 'un ananas', 'une couronne', 'un robot', 'une fontaine', 'un skateboard', 'une loupe', 'un crocodile', 'une guirlande', 'un igloo', 'une boussole', 'un trésor', 'une fusée', 'un poulpe', 'une brouette'];
const dessinLieu = i => { const e = h('span', { class: 'lieu', 'aria-hidden': 'true' }); e.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${LIEUX[i][1]}</svg>`; return e; };
const tempsLieu = n => Math.max(4500, 11000 - n * 430);
async function jeuPalais(p, n) {
  const k = borne(4 + Math.floor(n * .55), 4, 12), ms = tempsLieu(n), t = melange(CHOSES), mots = t.slice(0, k), scores = [];
  p.manches(0);
  for (let i = 0; i < k; i++) {
    p.consigne(`Imagine ${mots[i]} ici, en pleine action.`);
    vider(p.zone, h('div', { class: 'scene' }, dessinLieu(i), h('p', {}, maj1(LIEUX[i][0])), h('b', {}, maj1(mots[i]))));
    p.solution = mots;
    await p.observer(ms, i < k - 1 ? 'Lieu suivant' : 'J’ai fait le tour');
  }
  p.consigne('Respire. On refait le tour de la maison.'); vider(p.zone); await p.attendre(2200);
  p.manches(k); const pool = melange(t.slice(0, k + 5));
  for (let i = 0; i < k; i++) {
    p.consigne(`Qu’y avait-il ici : ${LIEUX[i][0]} ?`);
    vider(p.zone, h('div', { class: 'scene petite' }, dessinLieu(i)));
    const s = await rappelLibre(p, { bon: mots[i], o: melange([mots[i], ...tirer(pool.filter(x => x !== mots[i]), 3)]), rendu: maj1 }); scores.push(s); p.manche(s);
  }
  const nb = scores.filter(s => s === 100).length;
  return { score: moyenne(scores), detail: `${nb} objets retrouvés seul sur ${k}`, m: nb };
}

/* --- déjà vu : n-back --- */
async function jeuDeja(p, n) {
  const N = n < 4 ? 1 : n < 8 ? 2 : n < 12 ? 3 : 4, T = 20, K = 6, pas = [2900, 2700, 2500, 2300][n % 4], f = tirer(NOMS_FORMES, 6);
  /* N gommettes à retenir, puis `tours` gommettes dont `k` à repérer. */
  const tirage = (tours, k) => {
    const s = [], cible = new Set(tirer(Array.from({ length: tours }, (_, i) => i + N), k));
    for (let i = 0; i < N + tours; i++) s.push(cible.has(i) ? s[i - N] : pioche(f.filter(x => x !== s[i - N] && (n < 6 || x !== s[i - 1] || Math.random() < .5))));
    return { s, cible };
  };
  /* Un tirage libre ne tombe jamais sur la bonne réponse : seules les cibles comptent. */
  p.manches(0);
  p.consigne(N === 1 ? 'Appuie quand la gommette est la même que la précédente.' : `Appuie quand la gommette est la même qu’il y a ${N} tours.`);
  const ex = tirer(f, N), ok = [...ex, ex[0]];
  vider(p.zone, h('div', { class: 'suite exemple' }, ok.map((x, i) => h('span', { class: i === N || i === 0 ? 'cadre' : '' }, gommette(x)))), h('p', { class: 'regle' }, `Exemple : ici, la dernière est la même qu’il y a ${N} tour${N > 1 ? 's' : ''}. On appuie !`));
  await p.continuer('Je suis prêt');
  const place = h('div', { class: 'ecran-deja' }), b = h('button', { class: 'btn grand' }, 'Pareil !'), info = h('p', { class: 'info' }, 'Bouton, ou barre d’espace');
  vider(p.zone, place, b, info); await p.attendre(900);
  let bons = 0, faux = 0, faits = 0, passees = 0, { s, cible } = tirage(T, K);
  for (let i = 0; faits < T; i++) {
    let rep = false, clos = i < N; const attendu = cible.has(i); p.solution = attendu;
    place.className = 'ecran-deja'; vider(place, gommette(s[i])); info.textContent = i < N ? 'Retiens…' : `${faits + 1} sur ${T}`; b.disabled = i < N;
    const appui = () => { if (rep || clos) return; rep = true; attendu ? bons++ : faux++; attendu ? son.bon() : son.faux(); place.classList.add(attendu ? 'ok' : 'non'); };
    b.onclick = appui; p.touches = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); appui(); } };
    let coupe = await p.montrer(pas - 450);
    /* Le fond jaune donne la réponse : à partir de là, il est trop tard pour appuyer. */
    clos = true; const compte = i >= N && (rep || !coupe);
    if (!coupe) { if (attendu && !rep) place.classList.add('oubli'); vider(place); coupe = await p.montrer(450); }
    if (compte) { faits++; if (attendu) passees++; }
    if (coupe && faits < T) {
      /* Une pause laisse le temps de se répéter les gommettes : on en redonne d'autres avant de continuer à compter. */
      place.className = 'ecran-deja'; vider(place); b.disabled = true; info.textContent = fr(`On reprend : retiens d’abord ${N > 1 ? `les ${N} premières` : 'la première'}.`);
      await p.attendre(2000); ({ s, cible } = tirage(T - faits, K - passees)); i = -1;
    }
  }
  p.touches = null;
  const score = Math.round(borne(bons / K - faux / (T - K) * 1.5, 0, 1) * 100);
  return { score, detail: `${bons} repérées sur ${K}, ${faux} fausse${faux > 1 ? 's' : ''} alerte${faux > 1 ? 's' : ''}, à ${N} tour${N > 1 ? 's' : ''} d’écart`, m: score >= 70 ? N : Math.max(1, N - 1) };
}

/* ================= VITESSE ================= */
/* Coup d'œil : identifier le centre et localiser la périphérie en un éclair. */
async function jeuCoup(p, n) {
  const T = 12, scores = []; let duree = Math.max(60, 620 * .86 ** (n - 1)), record = null;
  const paire = [['lune', C.violet], ['goutte', C.violet]], NBL = n < 4 ? 0 : n < 8 ? 7 : 23; let place = -1;
  p.manches(T);
  p.consigne('Une gommette au centre, une étoile autour. Les deux en un éclair.');
  vider(p.zone, h('p', { class: 'regle' }, 'Fixe le point au milieu et garde les yeux dessus. Tu répondras juste après : lune ou goutte, puis où était l’étoile.'), h('p', { class: 'info' }, 'Les deux justes : 100 points. Une seule : 40. L’image passe plus vite après chaque réussite, plus lentement après une erreur.')); await p.continuer('Je suis prêt');
  const pos = (a, r) => `left:${50 + r * Math.cos(a)}%;top:${50 + r * Math.sin(a)}%`, angle = i => i * Math.PI / 4;
  for (let m = 0; m < T; m++) {
    /* Seize combinaisons pour douze éclairs : aucune ne revient, et l'étoile change toujours de place. */
    const [c, o] = p.inedit(() => { let y; do y = rnd(0, 7); while (y === place); return [rnd(0, 1), y]; }, x => [x.join()]); place = o; p.solution = { c, o };
    const sc = h('div', { class: 'eclair' }, h('i', { class: 'fixe' })); vider(p.zone, sc); p.consigne('Fixe le point…');
    await p.attendre(rnd(900, 1300));
    const spots = []; for (let i = 0; i < 8; i++) for (const r of [44, 31, 18]) spots.push([i, r]);
    const leurres = melange(spots.filter(([i, r]) => !(i === o && r === 44))).slice(0, NBL);
    vider(sc, h('span', { class: 'pt centre' }, gommette(...paire[c])), h('span', { class: 'pt', style: pos(angle(o), 44) }, gommette('etoile', '#17163b')), leurres.filter(([, r]) => r > 18 || NBL < 8).map(([i, r]) => h('span', { class: 'pt', style: pos(angle(i), r) }, gommette('triangle', '#17163b'))));
    await p.eclair(duree);
    /* Masque : il efface l'image rémanente, comme dans les protocoles étudiés. */
    vider(sc, Array.from({ length: 60 }, () => h('i', { class: 'bruit', style: `left:${rnd(0, 96)}%;top:${rnd(0, 96)}%;rotate:${rnd(0, 90)}deg` })));
    await p.attendre(260);
    vider(sc); p.consigne('Qu’y avait-il au centre ?');
    const r1 = await p.joueur(ok => { p.touches = e => { const c = +chiffre(e); if (c === 1 || c === 2) ok(c - 1); }; sc.append(h('div', { class: 'deux' }, paire.map((g, i) => h('button', { class: 'choix', onclick: () => ok(i) }, gommette(...g))))); });
    p.consigne('Où était l’étoile ?');
    const r2 = await p.joueur(ok => vider(sc, Array.from({ length: 8 }, (_, i) => h('button', { class: 'pt cible-pt', style: pos(angle(i), 44), 'aria-label': ['droite', 'bas droite', 'bas', 'bas gauche', 'gauche', 'haut gauche', 'haut', 'haut droite'][i], onclick: () => ok(i) }))));
    const a = r1 === c, b = r2 === o, bon = a && b, s = bon ? 100 : a || b ? 40 : 0;
    scores.push(s); p.manche(s); [...sc.children][o].classList.add('ok'); if (!b) [...sc.children][r2].classList.add('non');
    if (bon) record = Math.min(record ?? 9999, Math.round(duree));
    p.consigne(bon ? 'Les deux, bravo !' : a ? 'Centre juste, étoile manquée.' : b ? 'Étoile trouvée, centre manqué.' : 'Raté, on ralentit un peu.'); bon ? son.bon() : son.faux();
    duree = borne(duree * (bon ? .88 : 1.22), 33, 900);
    await p.attendre(bon ? 750 : 1300);
  }
  return { score: moyenne(scores), detail: record ? `Meilleur coup d’œil : ${record} millièmes de seconde` : 'Encore un peu trop rapide pour cette fois', m: record };
}

/* ================= CALCUL ================= */

function operation(n) {
  const types = n < 2 ? ['+', '+', '−'] : n < 3 ? ['+', '+', '−', '×'] : n < 6 ? ['+', '−', '×', '×', '÷'] : ['+', '−', '×', '÷', '%', 'd'];
  const t = pioche(types), m = Math.round(10 + 8 * n + .45 * n * n);
  if (t === '+') { const a = rnd(3 + n * 2, m), b = rnd(3, m); return [`${a} + ${b}`, a + b]; }
  if (t === '−') { const a = rnd(6 + n * 3, m + 4), b = rnd(2, a - 1); return [`${a} − ${b}`, a - b]; }
  if (t === '×') { const a = rnd(2, n < 3 ? 5 : n < 7 ? 9 : 12), b = rnd(2, 5 + n * 2); return [`${a} × ${b}`, a * b]; }
  if (t === '÷') { const a = rnd(2, 9), b = rnd(2, 5 + n); return [`${a * b} ÷ ${a}`, b]; }
  if (t === '%') { const q = pioche([10, 20, 25, 50, 75]), b = rnd(2, 6 + n) * 20; return [`${q} % de ${b}`, q * b / 100]; }
  const a = rnd(2, 9), b = rnd(3, 9), c = rnd(2, 20); return [`${a} × ${b} + ${c}`, a * b + c];
}
/* 3 + 5 et 5 + 3 sont le même calcul. */
const memeCalcul = t => { const m = t.match(/^(\d+) ([+×]) (\d+)$/); return m ? [m[1], m[3]].sort().join(m[2]) : t; };
async function jeuSprint(p, n) {
  p.manches(0); p.consigne('Soixante secondes. Tape la réponse, elle se valide toute seule.');
  const but = Math.min(15, 11 + n); vider(p.zone, enonce('Prêt ?'), h('p', { class: 'info' }, `${but} bonnes réponses donnent 100 points. Chaque erreur en retire 4.`)); await p.continuer('C’est parti');
  const fin = horloge() + 60000; let justes = 0, faux = 0, clos = false; const rates = [];
  p.jauger(60000);
  const cpt = h('p', { class: 'info' }, '0 bonne réponse'), op = h('div', { class: 'gros calcul' }), aide = h('p', { class: 'flash', 'aria-live': 'polite' }, '\u00a0');
  const haut = [op, aide], sonne = new Promise(r => p.minuteur(60000, () => { clos = true; r(null); }));
  let prec = null, tour = 0, revanches = 0; const auj = cleJour(), R = S.rates ||= {}, file = [];
  /* Les erreurs d'avant reviennent un calcul sur trois, celles du jour quatre calculs plus tard. */
  const dus = melange(Object.keys(R).filter(t => R[t].j <= auj)).slice(0, 5); p.vus = new Set(dus.map(memeCalcul));
  while (!clos && horloge() < fin) {
    let o, due = false; tour++;
    if (file.length && file[0].tour <= tour) o = file.shift().o;
    else if (dus.length && tour % 3 === 2) { const t = dus.pop(); o = [t, R[t].r]; due = true; }
    else o = p.inedit(() => { let x; do x = operation(nuance('sprint')); while (x[1] === prec); return x; }, x => [memeCalcul(x[0])]);
    prec = o[1]; if (due) cpt.textContent = 'Déjà raté une fois : prends ta revanche.';
    op.textContent = o[0]; p.solution = String(o[1]);
    vider(p.zone, haut);
    const attente = p.saisir(5, String(o[1]).length); p.zone.append(cpt);
    const r = await Promise.race([attente, sonne]);
    if (r === null) break;
    if (Number(r) === o[1]) { justes++; if (due) { revanches++; if (++R[o[0]].b > 2) delete R[o[0]]; else R[o[0]].j = decale(auj, PALIERS[R[o[0]].b]); } son.bon(); aide.className = 'flash ok'; aide.textContent = 'Juste'; }
    else { faux++; son.faux(); aide.className = 'flash non'; aide.textContent = fr(`${o[0]} = ${o[1]}${detour(o[0])}`); rates.push(TECH_CALCUL(o[0])); R[o[0]] = { r: o[1], b: 0, j: decale(auj, 1) }; file.push({ tour: tour + 4, o }); }
    cpt.textContent = `${justes} bonne${justes > 1 ? 's' : ''} réponse${justes > 1 ? 's' : ''}`;
  }
  p.touches = null; p.jaugeEl.className = 'jauge'; son.fin();
  /* On garde les quarante erreurs les plus récentes. */
  for (const t of Object.keys(R).slice(0, -40)) delete R[t]; sauver();
  vider(p.zone, enonce('Temps écoulé !')); await p.attendre(900);
  return { score: Math.round(borne(justes / but * 100 - faux * 4, 0, 100)), detail: `${justes} justes, ${faux} erreur${faux > 1 ? 's' : ''} en une minute${revanches ? `, ${revanches} ancienne${revanches > 1 ? 's' : ''} erreur${revanches > 1 ? 's' : ''} corrigée${revanches > 1 ? 's' : ''}` : ''}`, m: justes, tech: plusFrequent(rates) };
}


/* Le jongleur : empan complexe, vérifier un calcul tout en retenant des lettres. */
/* Une lettre de plus aux niveaux impairs, des calculs plus durs aux niveaux pairs : chaque niveau change quelque chose. */
const CALCULS_JONGLEUR = [[[2, 5], [2, 5], [1, 5]], [[2, 5], [2, 5], [1, 9]], [[2, 9], [2, 5], [1, 9]], [[2, 9], [2, 9], [1, 9]], [[3, 9], [3, 9], [2, 15]], [[3, 11], [3, 9], [2, 19]], [[4, 12], [4, 9], [5, 29]], [[6, 12], [6, 9], [11, 39]]];
const jongle = n => ({ k: borne(1 + Math.ceil(n / 2), 2, 9), calculs: CALCULS_JONGLEUR[Math.floor(n / 2)] });
function egalite(n, vrai) {
  const [a, b, c] = jongle(n).calculs.map(x => rnd(...x)), plus = Math.random() < .5 || a * b <= c, v = plus ? a * b + c : a * b - c;
  return { t: `${a} × ${b} ${plus ? '+' : '−'} ${c} = ${vrai ? v : v + pioche([-2, -1, 1, 2].filter(d => v + d >= 0))} ?`, vrai, paire: [a, b].sort().join('×'), calcul: `${[a, b].sort().join('×')}${plus}${c}` };
}
async function jeuJongleur(p, n) {
  const LET = [...'FHJKLNPQRSTY'], scores = [], rates = []; const depart = jongle(n).k; let k = depart, ecart = 0, max = 0, vus = 0, bons = 0;
  const N = k > 6 ? 2 : 3; p.manches(N);
  for (let m = 0; m < N; m++) {
    /* Autant de calculs justes que de faux, dans le désordre. */
    const l = tirer(LET, k), vf = melange(Array.from({ length: k }, (_, i) => (i + m) % 2 === 0)); let justes = 0; ecart += (k - depart) * 2; p.solution = { l };
    for (let i = 0; i < k; i++) {
      const e = p.inedit(() => egalite(n, vf[i]), x => [x.calcul, x.paire]); p.solution = { l, vrai: e.vrai };
      p.consigne('Le calcul est-il juste ?'); vider(p.zone, h('div', { class: 'gros calcul' }, e.t));
      const r = await p.choix(['Vrai', 'Faux'], e.vrai ? 'Vrai' : 'Faux'); if ((r === 'Vrai') === e.vrai) { justes++; son.clic(); } else son.faux();
      await p.attendre(320);
      p.consigne('Retiens la lettre.'); vider(p.zone, h('div', { class: 'gros' }, l[i])); await p.attendre(Math.max(800, 1300 - n * 35));
    }
    p.consigne('Redonne les lettres dans l’ordre.');
    const v = [], aff = h('p', { class: 'lettres' }), bOK = h('button', { class: 'btn' }, 'Valider');
    const maj = () => { vider(aff, l.map((_, i) => h('span', {}, v[i] || '\u00a0'))); bOK.disabled = v.length < k; };
    vider(p.zone, aff, h('div', { class: 'clavier' }, LET.map(x => h('button', { class: 'tch', onclick: () => { if (v.length < k) { v.push(x); son.clic(); maj(); } } }, x))), h('div', { class: 'barre' }, h('button', { class: 'btn doux', onclick: () => { v.pop(); maj(); } }, icone('efface'), 'Effacer'), bOK)); maj();
    await p.joueur(ok => { bOK.onclick = ok; p.touches = e => { const x = e.key.toUpperCase(); if (LET.includes(x) && v.length < k) { v.push(x); maj(); } else if (e.key === 'Backspace') { v.pop(); maj(); } else if (e.key === 'Enter' && v.length === k) { e.preventDefault(); ok(); } }; });
    const pl = l.filter((x, i) => v[i] === x).length, tout = pl === k, s = tout ? 100 : Math.round(pl / k * 45), suivi = justes / k > .5; vus += k; bons += justes;
    [...aff.children].forEach((c, i) => c.classList.add(v[i] === l[i] ? 'ok' : 'non')); p.zone.querySelectorAll('button').forEach(b => { b.disabled = true; });
    rates.push(!tout && 'initiales', justes < k && 'terminaison'); scores.push(s); p.manche(tout && justes < k ? 70 : s); if (tout && suivi) max = Math.max(max, k);
    await p.verdict(tout, tout ? `Toutes les lettres, et ${justes} calcul${justes > 1 ? 's' : ''} juste${justes > 1 ? 's' : ''} sur ${k}.` : `Il fallait ${l.join(' ')}. Calculs justes : ${justes} sur ${k}.`, tout ? 1700 : 0);
    k = borne(k + (!tout ? -1 : suivi ? 1 : 0), 2, 10);
  }
  /* Répondre au hasard donne la moitié des calculs justes : à ce niveau, il ne reste que 40 % des points. Plein tarif dès 90 %. */
  const calculs = borne((bons / vus - .5) / .4, 0, 1);
  /* Une lettre de plus vaut deux niveaux : réussir au-dessus de son niveau ne doit pas faire redescendre. */
  return { durci: ecart / N, score: Math.round(moyenne(scores) * (.4 + .6 * calculs)), detail: `${max ? `Jusqu’à ${max} lettres retenues en calculant` : 'Lettres à retravailler'}, ${bons} calculs justes sur ${vus}`, m: max || null, tech: plusFrequent(rates) };
}

/* ================= LOGIQUE ================= */

function uneSuite(n) {
  const L = 5, suite = (f, l = L) => Array.from({ length: l + 1 }, (_, i) => f(i));
  /* Deux suites croisées : sept nombres montrés, il en faut trois de chaque pour que la règle soit sûre. */
  /* De la plus simple à la plus difficile. Chaque niveau en ouvre une plus dure ou en ferme une plus facile. */
  const regles = [
    () => { const a = rnd(1, 20), d = rnd(2, 5 + n); return [suite(i => a + d * i), `On ajoute ${d} à chaque fois.`, 'ecarts']; },
    () => { const d = rnd(2, 5 + n), a = d * 6 + rnd(1, 20); return [suite(i => a - d * i), `On retire ${d} à chaque fois.`, 'ecarts']; },
    () => { const a = rnd(1, 5); return [suite(i => a * 2 ** i), 'On double à chaque fois.', 'facteur']; },
    () => { const a = rnd(1, 12), d = rnd(1, 3); return [suite(i => a + d * i * (i + 1) / 2), `L’écart grandit de ${d} à chaque pas.`, 'ecarts']; },
    () => { const a = rnd(2, 20), x = rnd(4, 9), y = rnd(1, 3); return [suite(i => a + Math.ceil(i / 2) * x - Math.floor(i / 2) * y), `On ajoute ${x}, puis on retire ${y}, en alternance.`, 'ecarts']; },
    () => { const a = rnd(1, 5), c = rnd(0, 4); return [suite(i => (i + a) ** 2 + c), c ? `Ce sont des carrés auxquels on ajoute ${c}.` : 'Ce sont des carrés : 1, 4, 9, 16…', 'ecarts']; },
    () => { const s = [rnd(1, 5), rnd(2, 7)]; while (s.length <= L) s.push(s.at(-1) + s.at(-2)); return [s, 'Chaque nombre est la somme des deux précédents.', 'somme']; },
    () => { const a = rnd(1, 3); return [suite(i => (i + a) * (i + a + 1)), 'Chaque nombre est un produit de deux entiers qui se suivent : 2×3, 3×4, 4×5…', 'ecarts']; },
    () => { const a = rnd(1, 9), b = rnd(20, 40), d = rnd(2, 5), e = rnd(2, 4); return [suite(i => i % 2 ? b - e * (i - 1) / 2 : a + d * i / 2, 7), `Deux suites se croisent : l’une fait +${d}, l’autre −${e}.`, 'croise']; },
    () => { const c = pioche([1, 2, 3, -1]); const s = [rnd(2, 5)]; while (s.length <= L) s.push(s.at(-1) * 2 + c); return [s, `On double, puis on ${c > 0 ? 'ajoute' : 'retire'} ${Math.abs(c)}.`, 'facteur']; },
    () => { const a = rnd(2, 15), d = rnd(1, 4); return [suite(i => a + d * (2 ** i - 1)), 'L’écart entre deux nombres double à chaque pas.', 'ecarts']; },
    () => { const s = [rnd(2, 5)], c = rnd(1, 4); for (let i = 0; i < L; i++) s.push(i % 2 ? s.at(-1) + c : s.at(-1) * 2); return [s, `On double, puis on ajoute ${c}, en alternance.`, 'facteur']; },
    () => { /* 1 1 2 4 7 donnerait 11 ou 13 : départs exclus. */ const s = pioche([[1, 1, 3], [1, 1, 4], [1, 2, 2], [1, 2, 4], [1, 3, 2], [1, 3, 3], [2, 1, 3], [2, 1, 4]]).slice(); while (s.length <= L) s.push(s.at(-1) + s.at(-2) + s.at(-3)); return [s, 'Chaque nombre est la somme des trois précédents.', 'somme3']; },
    () => { const c = rnd(1, 3), s = [rnd(2, 4)]; while (s.length <= L) s.push(s.at(-1) * 3 - c); return [s, `On triple, puis on retire ${c}.`, 'facteur']; },
    () => { const a = rnd(1, 3), c = rnd(0, 5); return [suite(i => (i + a) ** 3 + c), c ? `Ce sont des cubes auxquels on ajoute ${c}.` : 'Ce sont des cubes : 1, 8, 27, 64…', 'cubes']; },
    () => { const a = rnd(1, 5), b = rnd(2, 4), d = rnd(3, 9); return [suite(i => i % 2 ? b * 2 ** ((i - 1) / 2) : a + d * i / 2, 7), `Deux suites se croisent : l’une fait +${d}, l’autre double.`, 'croise']; },
    () => { const s = [rnd(1, 4)]; for (let i = 1; i <= L; i++) s.push(s.at(-1) * 2 + i); return [s, 'On double, puis on ajoute 1, puis 2, puis 3, et ainsi de suite.', 'facteur']; }];
  const [de, a] = [[0, 2], [0, 3], [0, 4], [2, 6], [2, 8], [3, 9], [4, 10], [5, 11], [6, 12], [7, 13], [8, 14], [9, 15], [10, 16], [11, 17], [12, 17]][n - 1];
  return pioche(regles.slice(de, a))();
}
/* Suites de gommettes : un motif de formes et un motif de couleurs se superposent. On en montre toujours deux tours au moins. */
const MOTIFS = [['abc', 'aab', 'abb'], ['abcd', 'aabb', 'abac', 'abca'], ['abcde', 'aabbc', 'abcba']];
function suiteFormes(n) {
  const mf = pioche(MOTIFS[n < 4 ? 0 : n < 11 ? 1 : 2]), mc = n < 2 ? 'a' : n < 4 ? 'ab' : pioche(MOTIFS[n < 13 ? 0 : 1].filter(m => !m.includes('d'))), a = tirer(NOMS_FORMES, n < 4 ? 3 : n < 11 ? 4 : 5), c = tirer([C.rouge, C.bleu, C.jaune, C.vert, C.violet], n < 2 ? 1 : n < 4 ? 2 : 3), T = mf.length, L = 2 * T + rnd(0, n < 11 ? T - 2 : 0);
  const de = (t, m, i) => t[m.charCodeAt(i % m.length) - 97], s = Array.from({ length: L + 1 }, (_, i) => ({ f: de(a, mf, i), c: de(c, mc, i) })), bon = s[L];
  /* Deux formes et deux couleurs vues dans la suite, croisées : suivre une seule des deux ne suffit pas, et rien ne s'élimine d'office. */
  const vus = k => [...new Set(s.slice(0, L).map(x => x[k]))].filter(x => x !== bon[k]), f2 = pioche(vus('f'));
  const autres = n < 2 ? a.filter(f => f !== bon.f).map(f => ({ f, c: bon.c })) : (c2 => [{ f: bon.f, c: c2 }, { f: f2, c: bon.c }, { f: f2, c: c2 }])(pioche(vus('c')));
  return { montre: s.slice(0, L), bon, motif: mf + mc, options: melange([bon, ...autres]), regle: `Le motif des formes compte ${T} gommettes, puis recommence.${mc.length > 1 ? ` Celui des couleurs en compte ${mc.length}.` : ''}` };
}
/* Suites de lettres, comme dans l'entraînement au raisonnement de l'étude ACTIVE. */
function suiteLettres(n) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', L = n < 6 ? 5 : 7;
  for (;;) {
    const a = rnd(0, 25), t = n < 4 ? rnd(0, 1) : n < 9 ? rnd(1, 3) : rnd(2, 4), d = rnd(1, n < 2 ? 2 - t : 3), e = rnd(1, 2), b = rnd(0, 25);
    const [f, regle] = [
      [i => a + d * i, `On avance de ${d} lettre${d > 1 ? 's' : ''} à chaque fois.`],
      [i => a - d * i, `On recule de ${d} lettre${d > 1 ? 's' : ''} à chaque fois.`],
      [i => a + Math.ceil(i / 2) * (d + 1) - Math.floor(i / 2) * e, `On avance de ${d + 1}, puis on recule de ${e}, en alternance.`],
      [i => i % 2 ? b - e * (i - 1) / 2 : a + d * i / 2, `Deux suites se croisent : l’une avance de ${d}, l’autre recule de ${e}.`],
      [i => a + i * (i + 1) / 2, 'Le saut grandit d’une lettre à chaque fois.']][t];
    const s = Array.from({ length: (t === 3 ? 7 : t === 4 ? 5 : L) + 1 }, (_, i) => f(i)); if (s.some(x => x < 0 || x > 25)) continue;
    const bon = s.pop(), o = new Set([bon]); for (const x of autour(bon, [1, 2, 3, 4], y => y >= 0 && y <= 25)) o.add(x);
    return { cle: t === 3 ? 'croise' : 'rangs', s: s.map(x => A[x]), bon: A[bon], o: melange([...o]).map(x => A[x]), regle };
  }
}
/* Trois leurres autour de la bonne réponse, dont le rang parmi les quatre choix est tiré au sort : la regarder ne suffit pas à la deviner.
   mieux : les leurres à prendre d'abord, de leur côté. */
function autour(bon, ecarts, permis, mieux = []) {
  const cote = s => [...melange(mieux.filter(x => (x - bon) * s > 0)), ...melange(ecarts.map(e => bon + s * e))].filter((x, i, t) => permis(x) && t.indexOf(x) === i);
  const bas = cote(-1), haut = cote(1), nb = borne(rnd(0, 3), 3 - haut.length, bas.length);
  return [...bas.slice(0, nb), ...haut.slice(0, 3 - nb)];
}
/* Leurres d'une suite de nombres : les faux pas courants (répéter le dernier écart, sauter un rang), puis des voisins. */
function choixSuite(s, bon) {
  const der = s.at(-1), sens = Math.sign(bon - der), logique = x => sens * (x - der) > 0;
  const tous = autour(bon, [1, 2, 3, 4, 5, 6], x => x > 0 && x !== der, [2 * der - s.at(-2), 2 * bon - der].filter(x => logique(x) && x !== bon));
  return melange([bon, ...tous]);
}
/* La règle sans ses nombres : deux « On ajoute » dans la même partie se ressemblent trop. */
const famille = t => t.replace(/\d+/g, '#').replace(/ auxquels.*| : 1.*/, '');
async function jeuSuite(p, n) {
  const scores = [], rates = [], debut = horloge(); let ratee = false; p.manches(6); const ry = rythme('suite');
  for (let m = 0; m < 6 && (m < 3 || tempsJoue(p, debut) < BUDGET); m++) {
    p.consigne('Qu’est-ce qui vient ensuite ?'); const k = ry.niveau();
    let bon, r, regle, cle, serie, att;
    if (m % 3 === 1) {
      const x = p.inedit(() => suiteFormes(k), y => [y.bon.f + y.bon.c, y.motif, 'f' + y.bon.f]); ({ bon, regle } = x); cle = 'une'; p.solution = bon;
      vider(p.zone, h('div', { class: 'suite' }, x.montre.map(g => gommette(g.f, g.c)), h('span', { class: 'trou' }, '?')));
      att = p.choix(x.options, bon, g => gommette(g.f, g.c), 'formes');
    } else if (m % 3 === 2) {
      const x = p.inedit(() => suiteLettres(k), y => [y.s.join(''), 'l' + y.bon, famille(y.regle)]); ({ bon, regle, cle, s: serie } = x); p.solution = bon;
      vider(p.zone, h('div', { class: 'suite nb' }, x.s.map(l => h('span', {}, l)), h('span', { class: 'trou' }, '?')));
      att = p.choix(x.o, bon);
    } else {
      const [s, t, c] = p.inedit(() => uneSuite(k), y => [y[0].join(), 'n' + y[0].at(-1), famille(y[1])]); regle = t; cle = c; serie = s; bon = s.pop(); p.solution = bon;
      vider(p.zone, h('div', { class: 'suite nb' }, s.map(x => h('span', {}, String(x))), h('span', { class: 'trou' }, '?')));
      att = p.choix(choixSuite(s, bon), bon);
    }
    const texte = INDICE_SUITE[cle](serie), ind = proposerIndice(p, texte);
    r = await att; ind.fermer();
    const ok = r === bon, sc = !ok ? 0 : ind.vu ? AVEC_INDICE : 100; scores.push(sc); p.manche(sc); ry.noter(sc); if (sc < 100) rates.push(techDeSuite(cle));
    /* La première suite et la première erreur : on formule la règle soi-même avant de la lire. */
    if (!m || (!ok && !ratee)) { ok ? son.bon() : son.faux(); if (!ok) ratee = true; await expliquer(p, ok ? 'Bien vu. Quelle est la règle, avec tes mots ?' : 'La bonne réponse est en vert. Quelle est la règle, avec tes mots ?', `${regle}${ok ? '' : ` ${texte}`}`); }
    else await p.verdict(ok, ok ? `Oui. ${regle}` : `${regle} ${texte}`, ok ? 1900 : 0);
  }
  return { score: moyenne(scores), detail: `${scores.filter(Boolean).length} suites trouvées ${surTotal(scores, 6)}`, durci: ry.durci(), tech: plusFrequent(rates) };
}


/* La matrice : raisonnement relationnel, chaque caractéristique suit sa propre règle.
   s = règle simple (par ligne ou par colonne), t = une fois par ligne et par colonne. */
const REGLES = { ligne: ['pareil sur toute la ligne', (y, x) => y], colonne: ['pareil dans toute la colonne', (y, x) => x], tour: ['une seule fois par ligne et par colonne', (y, x) => (x + y) % 3], retour: ['une seule fois par ligne et par colonne', (y, x) => (x + 2 * y) % 3] };
const PLANS = [['s', 3], ['ss', 4], ['ss', 6], ['ts', 4], ['ts', 6], ['tss', 4], ['tss', 6], ['tt', 6], ['tt', 8], ['tts', 6], ['tts', 8], ['ttt', 6], ['ttt', 8], ['ttss', 8], ['ttts', 8]];
/* Chaque valeur revient aussi souvent dans les réponses : la bonne ne se devine pas à sa ressemblance avec les autres.
   Une ligne = un numéro de valeur par caractéristique. */
const GRILLES_REP = {
  13: [[0], [1], [2]], 24: [[0, 0], [0, 1], [1, 0], [1, 1]], 26: [0, 1, 2].flatMap(x => [[x, 0], [x, 1]]), 28: [0, 1, 2].flatMap(x => [0, 1, 2].map(y => [x, y])),
  34: [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]], 36: [0, 1, 2].flatMap(x => [[x, 0, x], [x, 1, (x + 1) % 3]]), 38: [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i >> 2, i >> 1 & 1, i & 1]), 48: [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i >> 2, i >> 1 & 1, i & 1, (i >> 2) ^ (i >> 1 & 1) ^ (i & 1)]),
};
function reponsesMatrice(bon, act, v, nb) {
  const T = GRILLES_REP[`${act.length}${nb}`], juste = rnd(0, T.length - 1);
  const val = act.map((a, j) => { const r = melange(v[a].filter(x => x !== bon[a])); return i => i === T[juste][j] ? bon[a] : r[i > T[juste][j] ? i - 1 : i]; });
  const o = T.map((l, i) => i === juste ? bon : { ...bon, ...Object.fromEntries(act.map((a, j) => [a, val[j](l[j])])) });
  return melange([bon, ...tirer(o.filter(x => x !== bon), nb - 1)]);
}
function matrice(n) {
  const [plan, nb] = PLANS[n - 1], simples = melange(['ligne', 'colonne']), tours = melange(['tour', 'retour']);
  const v = { f: tirer(NOMS_FORMES, 3), c: tirer([C.rouge, C.bleu, C.jaune, C.vert, C.violet], 3), k: melange([1, 2, 3]), b: melange(['#eef0fa', '#ffe3a1', '#c9ecd8']) };
  const act = [...melange(['f', 'c', 'k']).slice(0, plan.length), ...(plan.length > 3 ? ['b'] : [])], R = {};
  [...plan].forEach((t, i) => { R[act[i]] = t === 's' ? simples.pop() : tours.length ? tours.pop() : pioche(['tour', 'retour']); });
  const fixe = { f: v.f[0], c: v.c[0], k: 1, b: '#eef0fa' };
  const cel = (y, x) => Object.fromEntries(['f', 'c', 'k', 'b'].map(a => [a, R[a] ? v[a][REGLES[R[a]][1](y, x)] : fixe[a]]));
  const g = Array.from({ length: 9 }, (_, i) => cel(Math.floor(i / 3), i % 3)), bon = g[8], o = reponsesMatrice(bon, melange(act), v, nb);
  const NOM = { f: 'Forme', c: 'Couleur', k: 'Nombre', b: 'Fond' };
  const cible = act.find((a, i) => plan[i] === 's') || act[0];
  return { g, bon, o, indice: `Suis seulement ${{ f: 'la forme', c: 'la couleur', k: 'le nombre', b: 'le fond' }[cible]} : ${REGLES[R[cible]][0]}. Barre les réponses qui cassent cette règle.`, regle: act.map(a => `${NOM[a]} : ${REGLES[R[a]][0]}.`).join(' ') };
}
const FONDS = { '#ffe3a1': ', fond jaune', '#c9ecd8': ', fond vert' };
const caseMat = o => h('span', { class: 'cm n' + o.k, role: 'img', 'aria-label': `${o.k > 1 ? `${o.k} fois ` : ''}${nomGommette(o.f, o.c)}${FONDS[o.b] || ''}`, style: `background:${o.b}` }, Array.from({ length: o.k }, () => gommette(o.f, o.c)));
/* Les jeux de réflexion s'arrêtent d'eux-mêmes, pour tenir la séance sous les dix minutes. Le temps passé à formuler une règle s'ajoute. */
const BUDGET = 85000;
const surTotal = (t, n) => `sur ${t.length}${t.length < n ? ', au bout du temps prévu' : ''}`;
async function jeuMatrice(p, n) {
  const scores = [], debut = horloge(); let ratee = false; p.manches(5); const ry = rythme('matrice');
  for (let m = 0; m < 5 && (m < 3 || tempsJoue(p, debut) < BUDGET); m++) {
    const k = ry.niveau(), { g, bon, o, regle, indice } = p.inedit(() => matrice(k), x => [x.bon.f + x.bon.c + x.bon.k + x.bon.b, x.regle, 'f' + x.bon.f]); p.solution = bon; p.consigne(`Quelle case complète la grille ?${/Fond/.test(regle) ? ' Le fond compte aussi.' : ''}`);
    vider(p.zone, h('div', { class: 'mat' }, g.map((x, i) => i === 8 ? h('span', { class: 'cm trou', role: 'img', 'aria-label': 'case à trouver' }, '?') : caseMat(x))));
    const att = p.choix(o, bon, caseMat, 'cases'), ind = proposerIndice(p, indice), r = await att, ok = r === bon, sc = !ok ? 0 : ind.vu ? AVEC_INDICE : 100;
    ind.fermer(); scores.push(sc); p.manche(sc); ry.noter(sc);
    p.zone.querySelector('.mat').lastChild.replaceWith(caseMat(bon));
    if (!m || (!ok && !ratee)) { ok ? son.bon() : son.faux(); if (!ok) ratee = true; p.zone.querySelector('.choixs').remove(); await expliquer(p, ok ? 'Exact. Quelles règles as-tu suivies ?' : 'La bonne case est en place. Quelles règles suit-elle ?', regle); }
    else await p.verdict(ok, ok ? 'Exact !' : regle, ok ? 900 : 0);
  }
  return { score: moyenne(scores), detail: `${scores.filter(Boolean).length} grilles complétées ${surTotal(scores, 5)}`, durci: ry.durci() };
}

const permutations = t => t.length < 2 ? [t] : t.flatMap((x, i) => permutations([...t.slice(0, i), ...t.slice(i + 1)]).map(r => [x, ...r]));
/* Yasmine ne s'élide pas, Yves si. */
const elision = s => /^([AEIOUÉÈH]|Y(?![aeiou]))/i.test(s);
const deNom = s => s.startsWith('le ') ? 'du ' + s.slice(3) : elision(s) ? `d’${s}` : `de ${s}`;
const queNom = s => elision(s) ? `qu’${s}` : `que ${s}`;
const maj1 = s => s[0].toUpperCase() + s.slice(1);
/* Six lettres au plus, comme les prénoms à cinq maisons : plus long, c'est coupé sur téléphone. */
const BETES = ['le chat', 'le chien', 'le lapin', 'le poney', 'le coq'];
function enigme(n) {
  /* Nombre de possibilités au départ : 6, 24, 24, 36 (avec des animaux), 120, 120 (indices plus vagues), 576, puis 14 400 dès le niveau 10. */
  const k = [3, 4, 4, 3, 5, 5, 4, 4, 4][n - 1] || 5, deux = n === 4 || n > 6, vague = n === 6 ? .3 : 1;
  const noms = tirer(PRENOMS.flat().filter(x => k < 5 || x.length < 7), k), betes = deux ? tirer(BETES, k) : [];
  const pn = permutations(noms), pb = deux ? permutations(betes) : [[]];
  /* Un monde = position de chaque nom et de chaque animal. */
  const monde = (a, b) => { const o = {}; a.forEach((x, i) => { o[x] = i; }); b.forEach((x, i) => { o[x] = i; }); return o; };
  let mondes = pn.flatMap(a => pb.map(b => monde(a, b)));
  const vrai = pioche(mondes), tous = [...noms, ...betes], ind = [];
  const ord = ['première', 'deuxième', 'troisième', 'quatrième', 'cinquième'];
  for (const x of tous) {
    if (vrai[x] > 0 && vrai[x] < k - 1) ind.push([1, `${maj1(x)} n’habite pas à une extrémité.`, o => o[x] > 0 && o[x] < k - 1]);
    if (vrai[x] === 0 || vrai[x] === k - 1) ind.push([1, `${maj1(x)} habite à une extrémité.`, o => o[x] === 0 || o[x] === k - 1]);
    const non = pioche([...Array(k).keys()].filter(i => i !== vrai[x])); ind.push([.8, `${maj1(x)} n’habite pas la ${ord[non]} maison.`, o => o[x] !== non]);
    for (const y of tous) if (x !== y) {
      const bx = betes.includes(x), by = betes.includes(y);
      if (vrai[x] + 1 === vrai[y]) ind.push([2 * vague, `${maj1(x)} est juste à gauche ${deNom(y)}.`, o => o[x] + 1 === o[y]]);
      if (vrai[x] > vrai[y] + 1) ind.push([2 * vague, `${maj1(x)} est plus à droite ${queNom(y)}, mais pas juste à côté.`, o => o[x] > o[y] + 1]);
      if (x < y && Math.abs(vrai[x] - vrai[y]) === 1) ind.push([1.5, `${maj1(x)} et ${y} sont voisins immédiats.`, o => Math.abs(o[x] - o[y]) === 1]);
      if (bx && !by) ind.push(vrai[x] === vrai[y] ? [n > 11 ? .3 : 1.2, `${maj1(x)} vit chez ${y}.`, o => o[x] === o[y]] : [1, `${maj1(x)} ne vit pas chez ${y}.`, o => o[x] !== o[y]]);
    }
  }
  const pris = []; const tri = ind.map(i => [Math.random() * i[0], i]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  /* Pour débuter, un point de départ sûr : un habitant, et un seul, dont on donne la maison. */
  if (n < 3) { const x = pioche(noms); tri.unshift([0, `${maj1(x)} habite la ${ord[vrai[x]]} maison.`, o => o[x] === vrai[x]]); }
  for (const i of tri) { if (mondes.length === 1) break; const r = mondes.filter(i[2]); if (r.length < mondes.length) { pris.push(i); mondes = r; } }
  /* On retire les indices superflus tant que la solution reste unique. */
  const complet = pn.flatMap(a => pb.map(b => monde(a, b)));
  for (const i of [...pris]) { const r = pris.filter(x => x !== i); if (complet.filter(o => r.every(x => x[2](o))).length === 1) pris.splice(pris.indexOf(i), 1); }
  const poids = pris.map(i => [complet.filter(i[2]).length, i[1]]).sort((a, b) => a[0] - b[0])[0];
  return { cle: poids[1], reste: poids[0], total: complet.length, k, noms, betes, vrai, indices: melange(pris.map(i => i[1])), nbSolutions: complet.filter(o => pris.every(x => x[2](o))).length };
}
/* Une ou deux énigmes ne disent pas grand-chose si on compte seulement « résolue » ou « ratée » : le temps nuance la note.
   100 points jusqu'à la moitié du temps, puis de moins en moins, jusqu'à 80. */
const pointsVoisins = part => Math.round(100 - 40 * borne(part - .5, 0, .5));
const duree = s => s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ' ' + String(s % 60).padStart(2, '0') : ''}`;
/* Du niveau 4 au niveau 6 : temps de réflexion, en secondes, sous lequel une seconde énigme suit. */
const SECONDE = 60;
async function jeuVoisins(p, n) {
  const scores = [], N = n < 7 ? 2 : 1, ry = rythme('voisins', 1, 1), debut = horloge(); let trouves = 0, note = ''; p.manches(N);
  for (let m = 0; m < N; m++) {
    /* Deux énigmes jusqu'au niveau 6 : la seconde est un cran plus dure si la première est résolue du premier coup.
       Du niveau 4 au niveau 6, elle ne vient que si la première a été rapide, pour tenir la durée de la séance. */
    const passe = tempsJoue(p, debut) / 1000; if (m && n > 3 && passe > SECONDE) break;
    const nv = m ? Math.min(ry.niveau(), 6) : (ry.niveau(), n), limite = m && n > 3 ? Math.round(145 - passe) : nv < 4 ? 90 : nv < 7 ? 150 : nv < 10 ? 285 - nv * 15 : 310 - nv * 10;
    const { k, noms, betes, vrai, indices, cle, reste, total } = p.inedit(() => { let e; do e = enigme(nv); while (e.indices.length < 2); return e; }, e => [...e.noms, e.indices.map(t => e.noms.reduce((a, x) => a.replaceAll(x, '#'), t)).sort().join()]); p.solution = vrai;
    p.consigne(betes.length ? 'Place chaque habitant et son animal dans la bonne maison.' : 'Place chaque habitant dans la bonne maison.');
    const rangs = betes.length ? [noms, betes] : [noms], place = rangs.map(() => Array(k).fill(null)); let main = null, essai = 0, refuse = '';
    const rue = h('div', { class: 'rue', style: `--c:${k}` }), sac = h('div', { class: 'sac' }), msg = h('p', { class: 'info' }, `Choisis une étiquette, puis une maison. Tu as 3 essais et ${duree(limite)}.${!m && N > 1 && n > 3 ? ` En moins de ${duree(SECONDE)}, une seconde énigme t’attend.` : ''}`);
    const bOK = h('button', { class: 'btn' }, 'Vérifier'), coul = [C.rouge, C.jaune, C.cyan, C.rose, C.violet];
    vider(p.zone, h('ul', { class: 'indices' + (indices.length > 4 ? ' long' : '') }, indices.map(t => h('li', {}, h('button', { class: 'nu', 'aria-pressed': 'false', onclick: e => { const b = e.currentTarget; b.setAttribute('aria-pressed', String(b.classList.toggle('raye'))); } }, t)))), rue, sac);
    const ind = proposerIndice(p, `Commence par l’indice surligné : à lui seul, il ne laisse que ${nf.format(reste)} possibilités sur ${nf.format(total)}.`, texte => { ind.fermer(); msg.textContent = texte; p.zone.querySelectorAll('.nu').forEach(b => { if (b.textContent === fr(cle)) b.classList.add('phare'); }); });
    const bas = h('div', { class: 'bas' }, msg, h('div', { class: 'barre' }, bOK, ind.boite)); p.zone.append(bas);
    /* Au clavier, un clic n'a pas de `detail`. On conduit alors le joueur au geste suivant : la première maison libre, puis l'étiquette suivante, puis Vérifier. */
    const logis = (i, j) => rue.children[i].querySelectorAll('.logis')[j], viser = (e, f) => { if (!e.detail) f()?.focus(); };
    const dessine = () => {
      vider(rue, Array.from({ length: k }, (_, i) => h('div', { class: 'maison', style: `--m:${coul[i]}` }, h('div', { class: 'toit' }), h('div', { class: 'mur' }, h('span', { class: 'num' }, String(i + 1)),
        rangs.map((r, j) => h('button', { class: 'logis' + (place[j][i] ? ' plein' : ''), 'aria-label': `Maison ${i + 1}, ${j ? 'animal' : 'habitant'} : ${place[j][i] || 'vide'}`, onclick: e => {
          const la = place[j][i], pose = main && r.includes(main); son.clic();
          if (main && r.includes(main)) { place[j][i] = main; main = null; } else if (la) { place[j][i] = null; main = la; } else msg.textContent = main ? (j ? 'Cette case attend un animal.' : 'Cette case attend un habitant.') : 'Choisis d’abord une étiquette.';
          dessine(); viser(e, () => pose ? sac.firstChild || (bOK.disabled ? logis(i, j) : bOK) : logis(i, j));
        } }, place[j][i] || (j ? 'animal' : 'nom')))))));
      const reste = rangs.flatMap((r, j) => r.filter(x => !place[j].includes(x)));
      vider(sac, reste.map(x => h('button', { class: 'etiq' + (main === x ? ' sel' : ''), 'aria-pressed': String(main === x), onclick: e => { main = main === x ? null : x; son.clic(); dessine(); const j = rangs.findIndex(r => r.includes(x)); viser(e, () => main ? logis(place[j].indexOf(null), j) : [...sac.children].find(b => b.textContent === fr(x))); } }, x)));
      /* Revérifier la même réponse gâcherait un essai. */
      bOK.disabled = reste.length > 0 || place.join() === refuse;
    };
    dessine();
    let resolu = false, tard = false; const t0 = horloge();
    const brut = await p.joueur(ok => {
      const fin = v => { annuler(); p.jaugeEl.className = 'jauge'; ok(v); };
      const partiel = () => Math.round(place.flat().filter((x, i) => x && vrai[x] === i % k).length / (k * rangs.length) * 40);
      const annuler = p.minuteur(limite * 1000, () => { tard = true; fin(partiel()); });
      p.jauger(limite * 1000);
      bOK.onclick = e => {
        const faux = place.flat().filter((x, i) => vrai[x] !== i % k).length; essai++;
        if (!faux) { resolu = true; trouves++; return fin(essai === 1 ? pointsVoisins((horloge() - t0) / 1000 / limite) : essai === 2 ? 70 : 50); }
        if (essai === 3) return fin(partiel());
        son.faux(); refuse = place.join(); bOK.disabled = true; msg.textContent = `${faux} étiquettes mal placées. ${essai === 1 ? 'Encore 2 essais' : 'Dernier essai'} : relis les indices.`; annonce(msg.textContent); viser(e, () => logis(0, 0));
      };
    });
    const s = ind.vu ? Math.min(brut, AVEC_INDICE) : brut; ind.fermer();
    if (!resolu) { rangs.forEach((r, j) => r.forEach(x => { place[j][vrai[x]] = x; })); dessine(); }
    const mis = Math.round((horloge() - t0) / 1000); if (resolu) note = ` en ${duree(mis)}${essai === 1 && s < 100 && !ind.vu ? `. Pour 100 points : ${duree(Math.floor(limite / 2))} au plus` : ''}`;
    scores.push(s); p.manche(s); ry.noter(s); sac.remove(); bas.remove(); p.zone.querySelectorAll('button').forEach(b => { b.disabled = true; });
    if (resolu && !m) { son.bon(); await expliquer(p, 'Tout le monde est chez soi ! Par quel indice as-tu commencé, et pourquoi ?', `l’indice le plus utile au départ était « ${cle} » Il ne laissait que ${nf.format(reste)} possibilités sur ${nf.format(total)}.`); }
    else await p.verdict(resolu, resolu ? 'Tout le monde est chez soi !' : `${tard ? 'Temps écoulé. ' : ''}Voici qui habite où.`, resolu ? 1500 : 0);
  }
  return { score: moyenne(scores), durci: ry.durci(), poids: scores.length > 1 ? 1 : .6, detail: scores.length > 1 ? `${trouves} énigme${trouves > 1 ? 's' : ''} résolue${trouves > 1 ? 's' : ''} sur ${scores.length}` : trouves ? `Énigme résolue${note}` : 'Énigme à retenter' };
}

/* ================= AJOUTS DU 27/12/2026 ================= */

/* --- le carnet : rappel actif de vocabulaire, espacé d'une séance à l'autre ---
   S.mots[mot] = { b: palier, j: date de la prochaine révision }. */
const MOTS = `la mesa|la table;la silla|la chaise;la ventana|la fenêtre;la puerta|la porte;la llave|la clé;la cuchara|la cuillère;el cuchillo|le couteau;el tenedor|la fourchette;la botella|la bouteille;el pan|le pain;el queso|le fromage;la mantequilla|le beurre;el huevo|l’œuf;la leche|le lait;la manzana|la pomme;la fresa|la fraise;el ajo|l’ail;la cebolla|l’oignon;la zanahoria|la carotte;el pollo|le poulet;la sal|le sel;el azúcar|le sucre;el perro|le chien;el gato|le chat;el caballo|le cheval;la vaca|la vache;la oveja|la brebis;el pájaro|l’oiseau;la mariposa|le papillon;la abeja|l’abeille;la hormiga|la fourmi;el conejo|le lapin;el lobo|le loup;el oso|l’ours;la rana|la grenouille;la araña|l’araignée;el árbol|l’arbre;la hoja|la feuille;la hierba|l’herbe;el bosque|la forêt;el río|la rivière;la playa|la plage;la isla|l’île;la lluvia|la pluie;la nieve|la neige;el viento|le vent;la nube|le nuage;la estrella|l’étoile;el cielo|le ciel;el fuego|le feu;la piedra|la pierre;la arena|le sable;la cabeza|la tête;el ojo|l’œil;la nariz|le nez;la boca|la bouche;la oreja|l’oreille;la mano|la main;el pie|le pied;la pierna|la jambe;la rodilla|le genou;el corazón|le cœur;la espalda|le dos;el hermano|le frère;la hermana|la sœur;el hijo|le fils;el abuelo|le grand-père;la mujer|la femme;el hombre|l’homme;el zapato|la chaussure;la camisa|la chemise;la falda|la jupe;el abrigo|le manteau;el sombrero|le chapeau;la bufanda|l’écharpe;el paraguas|le parapluie;la maleta|la valise;el coche|la voiture;el barco|le bateau;la calle|la rue;el puente|le pont;la iglesia|l’église;la tienda|le magasin;el ayuntamiento|la mairie;la escuela|l’école;el libro|le livre;el lápiz|le crayon;la pregunta|la question;la palabra|le mot;el sueño|le rêve;el trabajo|le travail;el dinero|l’argent;el juego|le jeu;el regalo|le cadeau;la cama|le lit;la almohada|l’oreiller;la manta|la couverture;el espejo|le miroir;la cocina|la cuisine;el techo|le plafond;la pared|le mur;la escalera|l’escalier;el reloj|la montre;la semana|la semaine;el año|l’année;ayer|hier;mañana|demain;hoy|aujourd’hui;siempre|toujours;nunca|jamais;también|aussi;lejos|loin;cerca|près`.split(';').map(x => { const [es, f] = x.split('|'); return { es, f }; });
/* Jours avant la révision suivante : l'écart grandit à chaque réussite, une erreur le ramène à un jour. */
const PALIERS = [1, 3, 7, 16, 35, 90];
/* L'article, la casse et les accents ne comptent pas : on teste le mot, pas le clavier. */
const nuMot = t => t.trim().toLowerCase().replace(/^(el|la|los|las|un|una)\s+/, '').normalize('NFD').replace(/[^a-z]/g, '');
/* Une faute de frappe passe, sauf si elle donne un autre mot : un autre mot du Carnet, le même au masculin ou au féminin
   (hijo, hija), ou un mot espagnol courant à une lettre du bon. */
const AUTRES_ES = new Set('cabello noche valle casa cara capa misa hora lecho beso litro pero pata peso piso mosca foca barca callo caldo cuello suelo pueblo menta mancha planta puerto cuadro lluvioso raro foro hombro cierto siento cena reja teja bota rosca poco loco fiesta tiempo olla villa milla silbo seta'.split(' '));
function memeMot(r, bon) {
  const a = nuMot(r), b = nuMot(bon); if (a === b) return true;
  if (b.length < 4 || distance(a, b) > 1 || AUTRES_ES.has(a) || MOTS.some(x => nuMot(x.es) === a)) return false;
  return !(a.slice(0, -1) === b.slice(0, -1) && /[oa]$/.test(a) && /[oa]$/.test(b));
}
/* Par niveau : mots nouveaux, puis mots à revoir au plus. Un mot de plus à chaque niveau. */
const PLAN_CARNET = [, [3, 4], [3, 5], [4, 5], [4, 6], [5, 6], [5, 7], [5, 8], [6, 8], [6, 9], [6, 10], [6, 11], [7, 11], [7, 12], [7, 13], [7, 14]], tempsMot = n => 9200 - n * 200;
function choisirMots(n, auj = cleJour()) {
  const s = S.mots ||= {}, [nb, revus] = PLAN_CARNET[n], tous = motsDus(auj), dus = tous.slice(0, revus);
  /* Trop de mots en attente : on en apprend moins, le temps de rattraper. */
  const neufs = tirer(MOTS.filter(x => !s[x.es]), Math.max(2, nb - Math.max(0, tous.length - revus)));
  if (dus.length + neufs.length < 3) dus.push(...MOTS.filter(x => s[x.es] && !dus.includes(x)).sort((a, b) => s[a.es].j < s[b.es].j ? -1 : 1).slice(0, 5));
  return { dus, neufs };
}
/* Les plus pressés d'abord : un jour de retard compte beaucoup pour un mot appris hier, peu pour un mot revu tous les 90 jours. */
const urgence = (x, c) => { const { b, j } = S.mots[x.es]; return (numeroJour(c) - numeroJour(j) + 1) / PALIERS[b]; };
const motsDus = c => MOTS.filter(x => S.mots?.[x.es]?.j <= c).sort((a, b) => urgence(b, c) - urgence(a, c));
async function testerMots(p, liste, auj) {
  const scores = [], file = melange(liste).map(x => ({ x, essai: 0 })); let revus = 0; S.mots ||= {}; p.manches(file.length);
  while (file.length) {
    const { x, essai } = file.shift(); p.solution = x.es;
    p.consigne(essai ? 'On y revient. Et en espagnol ?' : 'Et en espagnol ?');
    vider(p.zone, enonce(x.f)); const r = await p.ecrire('Je ne sais plus', 'es');
    const bon = memeMot(r, x.es), exact = nuMot(r) === nuMot(x.es);
    if (!essai) {
      /* Seul le premier essai compte. Une révision faite en avance ne fait pas monter de palier. */
      const a = S.mots[x.es], connu = !!a, avance = a && a.j > auj, b = !bon ? 0 : !a ? 0 : avance ? a.b : Math.min(a.b + 1, PALIERS.length - 1);
      if (!(bon && avance)) S.mots[x.es] = { b, j: decale(auj, PALIERS[b]) };
      sauver(); scores.push(bon ? 100 : 0); p.manche(bon ? 100 : 0); if (bon && connu) revus++;
    }
    if (!bon && essai < 2) file.splice(Math.min(3, file.length), 0, { x, essai: essai + 1 });
    await p.verdict(bon, bon ? `${exact ? 'Oui' : 'Oui, à une lettre près'} : ${x.es}.` : `C’était : ${x.es}. Redis-le avant de continuer.`, bon ? exact ? 800 : 1500 : 0);
  }
  return { scores, revus };
}
/* Quelques mots à revoir au début des séances où Le carnet n'est pas au programme. */
async function reviserMots(p, c, nb) {
  const l = motsDus(c).slice(0, nb); if (!l.length) return null;
  const { scores } = await testerMots(p, l, c); return { score: moyenne(scores) };
}
async function jeuCarnet(p, n) {
  const auj = cleJour(), { dus, neufs } = choisirMots(n, auj);
  p.manches(0);
  for (const [i, x] of neufs.entries()) {
    p.consigne(`Nouveau mot, ${i + 1} sur ${neufs.length} : trouve-lui une image.`); p.solution = null;
    vider(p.zone, h('div', { class: 'mot-neuf' }, h('b', { lang: 'es' }, x.es), h('p', {}, x.f)));
    await p.observer(tempsMot(n), i < neufs.length - 1 ? 'Mot suivant' : 'Place au test');
  }
  const { scores, revus } = await testerMots(p, [...dus, ...neufs], auj);
  const solides = Object.values(S.mots).filter(x => x.b >= 1).length;
  return { score: moyenne(scores), detail: dus.length ? `${revus} mot${revus > 1 ? 's' : ''} retrouvé${revus > 1 ? 's' : ''} sur ${dus.length} à revoir, ${neufs.length} nouveau${neufs.length > 1 ? 'x' : ''}` : `${neufs.length} nouveaux mots. Ils reviendront à partir de demain.`, m: solides || null };
}

/* --- l'atelier : apprendre une technique de calcul par l'exemple, puis savoir quand s'en servir ---
   Chaque tour fabrique un calcul { op, a, b, t, r, pas } ; pas = les étapes [texte, résultat], la dernière donne r.
   marche(op, a, b) dit si la technique s'applique : elle ne sert alors jamais de leurre. */
const calc = (op, a, b, r, pas) => ({ op, a, b, r, pas, t: op === '%' ? `${a} % de ${b}` : `${a} ${op} ${b}` });
const lun = (a, b, f) => f(a) || f(b);
/* Les nombres grandissent à chaque niveau : du premier au dernier, au(n, a, b) va de a à b. pq : pourquoi la technique est juste. */
const au = (n, a, b) => Math.round(a + (b - a) * (n - 1) / (NIVEAU_MAX - 1));
const TOURS = {
  dizaine: { pq: () => 'Ce que tu ajoutes à un nombre, tu le retires à l’autre.', gen: n => { const a = 10 * rnd(2, au(n, 4, 12)) + rnd(7, 9), k = 10 - a % 10, b = 10 * rnd(1, au(n, 2, 9)) + rnd(k + 1, 9); return calc('+', a, b, a + b, [[`${a} + ${k}`, a + k], [`${b} − ${k}`, b - k], [`${a + k} + ${b - k}`, a + b]]); }, marche: op => op === '+' },
  decaler: { pq: () => 'Les deux nombres augmentent d’autant : l’écart entre eux reste le même.', gen: n => { const b = 10 * rnd(1, au(n, 3, 9)) + rnd(7, 9), k = 10 - b % 10, a = 10 * (Math.floor(b / 10) + rnd(2, au(n, 3, 9))) + rnd(1, 6); return calc('−', a, b, a - b, [[`${b} + ${k}`, b + k], [`${a} + ${k}`, a + k], [`${a + k} − ${b + k}`, a - b]]); }, marche: op => op === '−' },
  fois5: { pq: () => '5, c’est la moitié de 10.', gen: n => { const a = 2 * rnd(7, au(n, 24, 90)); return calc('×', a, 5, a * 5, [[`${a} × 10`, a * 10], [`${a * 10} ÷ 2`, a * 5]]); }, marche: (op, a, b) => op === '×' && lun(a, b, x => x === 5) },
  fois9: { pq: x => `9 fois ${x.a}, c’est 10 fois ${x.a}, moins une fois.`, gen: n => { const a = rnd(12, au(n, 28, 88)); return calc('×', a, 9, a * 9, [[`${a} × 10`, a * 10], [`${a * 10} − ${a}`, a * 9]]); }, marche: (op, a, b) => op === '×' && lun(a, b, x => x === 9) },
  doubler: { pq: x => x.b === 8 ? '8, c’est 2 × 2 × 2.' : '4, c’est 2 × 2.', gen: n => { const a = rnd(13, au(n, 30, 70)), b = pioche([4, 4, 8]); return calc('×', a, b, a * b, [[`${a} × 2`, a * 2], [`${a * 2} × 2`, a * 4], ...(b === 8 ? [[`${a * 4} × 2`, a * 8]] : [])]); }, marche: (op, a, b) => op === '×' && lun(a, b, x => x === 4 || x === 8) },
  decouper: { pq: x => `${x.b}, c’est ${x.b - x.b % 10} et ${x.b % 10} : tu multiplies les deux parts.`, gen: n => { const q = pioche([3, 6, 7]), u = rnd(2, 8), d = 10 * rnd(2, au(n, 4, 9)), g = d + u; return calc('×', q, g, q * g, [[`${q} × ${d}`, q * d], [`${q} × ${u}`, q * u], [`${q * d} + ${q * u}`, q * g]]); }, marche: op => op === '×' },
  onze: { pq: x => `11 fois ${x.a}, c’est 10 fois ${x.a}, plus une fois.`, gen: n => { const a = rnd(13, au(n, 45, 95)); return calc('×', a, 11, a * 11, [[`${a} × 10`, a * 10], [`${a * 10} + ${a}`, a * 11]]); }, marche: (op, a, b) => op === '×' && lun(a, b, x => x === 11) },
  div5: { pq: () => 'Dans 10, il y a deux fois 5. Diviser par 5, c’est doubler puis diviser par 10.', gen: n => { const r = rnd(13, au(n, 45, 150)), a = r * 5; return calc('÷', a, 5, r, [[`${a} × 2`, a * 2], [`${a * 2} ÷ 10`, r]]); }, marche: op => op === '÷' },
  dix: { pq: x => x.a === 15 ? '15 %, c’est 10 % et la moitié de 10 %.' : `${x.a} %, c’est ${x.a / 10} fois 10 %.`, gen: n => { const b = 20 * rnd(2, au(n, 8, 30)), q = pioche(n < 8 ? [15, 20, 30] : [15, 20, 30, 40, 60]), d = b / 10; return calc('%', q, b, q * b / 100, [[`10 % de ${b}`, d], ...(q === 15 ? [[`${d} ÷ 2`, d / 2], [`${d} + ${d / 2}`, d * 1.5]] : [[`${d} × ${q / 10}`, d * q / 10]])]); }, marche: op => op === '%' },
  rond: { pq: x => x.a % 10 === 9 ? `Avec ${x.a + 1}, tu comptes ${x.b} une fois de trop.` : `Avec ${x.a - 1}, il manque une fois ${x.b}.`, gen: n => { const m = 10 * rnd(2, au(n, 4, 9)), s = pioche([-1, 1]), a = m + s, b = pioche([3, 6, 7]); return calc('×', a, b, a * b, [[`${m} × ${b}`, m * b], [`${m * b} ${s > 0 ? '+' : '−'} ${b}`, a * b]]); }, marche: (op, a, b) => op === '×' && lun(a, b, x => x > 18 && (x % 10 === 9 || x % 10 === 1)) },
  vingtcinq: { pq: () => '25, c’est le quart de 100.', gen: n => { const a = 4 * rnd(3, au(n, 12, 40)); return calc('×', a, 25, a * 25, [[`${a} ÷ 4`, a / 4], [`${a / 4} × 100`, a * 25]]); }, marche: (op, a, b) => op === '×' && lun(a, b, x => x === 25) },
  moitie: { pq: () => 'Deux fois moins d’un côté, deux fois plus de l’autre : le produit reste le même.', gen: n => { const a = pioche([12, 14, 16, 18, 22, 24, 26, 28].slice(0, au(n, 4, 8))), b = pioche(n < 10 ? [15, 35, 45] : [15, 35, 45, 55]); return calc('×', a, b, a * b, [[`${a} ÷ 2`, a / 2], [`${b} × 2`, b * 2], [`${a / 2} × ${b * 2}`, a * b]]); }, marche: (op, a, b) => op === '×' && a !== b && [[a, b], [b, a]].some(([x, y]) => x % 2 === 0 && y % 10 === 5 && y > 5 && y !== 25) },
  carre5: { pq: x => `${x.a} × ${x.a}, c’est ${x.a - 5} × ${x.a + 5}, plus 5 × 5.`, gen: n => { const d = rnd(3, au(n, 9, 11)), a = d * 10 + 5; return calc('×', a, a, a * a, [[`${d} × ${d + 1}`, d * (d + 1)], [`Écris ${d * (d + 1)}, puis 25 à la suite`, a * a]]); }, marche: (op, a, b) => op === '×' && a === b && a % 10 === 5 },
  echange: { pq: () => 'Dans les deux sens, tu multiplies les deux nombres, puis tu divises par 100.', gen: n => { const b = pioche([25, 50]), a = b === 25 ? 4 * pioche([3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18].slice(0, au(n, 6, 13))) : 2 * pioche([7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19, 21, 22, 23, 24, 26, 27].slice(0, au(n, 8, 17))); return calc('%', a, b, a * b / 100, [[`${a} % de ${b}, c’est ${b} % de`, a], [b === 25 ? `${a} ÷ 4` : `${a} ÷ 2`, a * b / 100]]); }, marche: op => op === '%' },
  autour: { pq: x => { const m = (x.a + x.b) / 2, d = (x.b - x.a) / 2; return `${x.a} × ${x.b}, c’est (${m} − ${d}) × (${m} + ${d}). Les ${d} fois ${m} ajoutés et retirés s’annulent.`; }, gen: n => { const m = 10 * rnd(2, au(n, 5, 9)), d = rnd(1, 3); return calc('×', m - d, m + d, m * m - d * d, [[`${m} × ${m}`, m * m], [`${d} × ${d}`, d * d], [`${m * m} − ${d * d}`, m * m - d * d]]); }, marche: (op, a, b) => op === '×' && a !== b && (a + b) % 20 === 0 && Math.abs(a - b) <= 6 },
};
/* Un calcul où cette technique est bien la plus naturelle : aucune autre, plus précise, ne convient. */
function calculPour(t, n) {
  const memes = { dix: ['echange'], echange: ['dix'] }[t] || [];
  for (let k = 0; ; k++) { const x = TOURS[t].gen(n); if (k > 300 || Object.keys(TOURS).every(u => u === t || u === 'decouper' || memes.includes(u) || !TOURS[u].marche(x.op, x.a, x.b))) return x; }
}
/* Le calcul plus simple qui remplace celui de l'énoncé, en deux morceaux : pour chacun, le bon puis les erreurs classiques. */
const PLUS_SIMPLE = {
  dizaine: ({ a, b }) => { const k = 10 - a % 10; return [[a + k, a + k + 10, a + k - 10, a], [`+ ${b - k}`, `+ ${b}`, `+ ${b + k}`, `+ ${b - k - 1}`, `+ ${Math.max(1, b - k - 10)}`]]; },
  decaler: ({ a, b }) => { const k = 10 - b % 10; return [[a + k, a, a - k, a + 10], [`− ${b + k}`, `− ${b - 10 + k}`, `− ${b}`, `− ${b + k + 10}`]]; },
  fois5: ({ a }) => [[a * 10, a * 20, a * 2], ['÷ 2', '÷ 5', '÷ 4', '× 2', '× 5']],
  fois9: ({ a }) => [[a * 10, a * 10 + 10, a * 10 - 10, a * 11], [`− ${a}`, '− 9', `− ${a * 2}`, `− ${a + 9}`]],
  doubler: ({ a, b }) => [[a * 2, a * 2 + 2, a * 2 - 2, a + 2], [`× ${b / 2}`, `× ${b}`, `× ${b / 2 + 1}`, `× ${b / 2 - 1}`]],
  decouper: ({ a, b }) => { const u = b % 10, d = b - u; return [[a * d, d, a * (d + 10), a * (d - 10)], [`+ ${a * u}`, `+ ${u}`, `+ ${a * (u + 1)}`, `+ ${a * (u - 1)}`]]; },
  onze: ({ a }) => [[a * 10, a * 10 + 10, a * 10 - 10], [`+ ${a}`, '+ 11', `+ ${a * 2}`, `+ ${a + 11}`]],
  div5: ({ a }) => [[a * 2, a, a * 5, a + 10], ['÷ 10', '÷ 5', '÷ 2', '÷ 20']],
  dix: ({ a, b }) => { const d = b / 10; return a === 15 ? [[d, d * 2, d + 5, d / 2], [`+ ${d / 2}`, '+ 5', `+ ${d}`, `+ ${d / 2 + 5}`]] : [[d, d * 2, d + 10, d / 2], [`× ${a / 10}`, `× ${a}`, `× ${a / 10 + 1}`, `× ${a / 10 - 1}`]]; },
  rond: ({ a, b }) => { const s = a % 10 === 1 ? 1 : -1, m = a - s; return [[m * b, (m + 10) * b, (m - 10) * b, m * (b + 1)], [`${s > 0 ? '+' : '−'} ${b}`, `${s > 0 ? '−' : '+'} ${b}`, `${s > 0 ? '+' : '−'} 1`, `${s > 0 ? '+' : '−'} ${b * 2}`]]; },
  vingtcinq: ({ a }) => [[a / 4, a / 2, a / 4 + 1, a / 4 - 1, a], ['× 100', '× 50', '× 25', '× 200']],
  moitie: ({ a, b }) => [[a / 2, a, a / 2 + 1, a / 2 - 1], [`× ${b * 2}`, `× ${b}`, `× ${b * 2 + 10}`, `× ${b * 2 - 10}`]],
  carre5: ({ a }) => { const d = (a - 5) / 10; return [[d * (d + 1) * 100, d * d * 100, (d + 1) * (d + 1) * 100], ['+ 25', '+ 5', '+ 50', '+ 10']]; },
  echange: ({ a, b }) => [[`${b} %`, `${b / 5 * 2} %`, `${b * 1.5 === 75 ? 75 : 50} %`, '20 %'], [`de ${a}`, `de ${a * 2}`, 'de 100', `de ${a + 10}`]],
  autour: ({ a, b }) => { const m = (a + b) / 2, d = (b - a) / 2; return [[m * m, (m + 10) * (m + 10), (m - 10) * (m - 10), m * (m + 10)], [`− ${d * d}`, `+ ${d * d}`, `− ${d * 2}`, `− ${d * d + d}`]]; },
};
const valeur = s => { const [, a, op, b] = s.match(/^(\d+) (\+|−|×|÷|% de) (\d+)$/); return { '+': +a + +b, '−': a - b, '×': a * b, '÷': a / b, '% de': a * b / 100 }[op]; };
/* Quatre choix croisés, deux débuts et deux fins : chaque morceau revient deux fois, la bonne réponse ne se voit donc pas à sa forme.
   Avant, on choisissait un nom de technique, et le signe du calcul le donnait (100 % aux trois premiers niveaux). */
function simplifier(t, x) {
  const [L, R] = PLUS_SIMPLE[t](x), bon = `${L[0]} ${R[0]}`;
  for (;;) {
    const l = pioche(L.slice(1)), r = pioche(R.slice(1)), faux = [`${l} ${R[0]}`, `${L[0]} ${r}`, `${l} ${r}`];
    if (new Set([bon, ...faux]).size === 4 && faux.every(s => valeur(s) !== x.r && valeur(s) > 0 && s !== x.t)) return { bon, o: melange([bon, ...faux]) };
  }
}
const lignePas = ([q, r]) => /[+−×÷%]/.test(q) && !/c’est/.test(q) ? `${q} = ${r}` : /c’est/.test(q) ? `${q} ${r}` : `${q} : ${r}`;
async function jeuAtelier(p, n, t) {
  const solo = [], mixte = [], rates = [], pas = h('ul', { class: 'faits' }), titre = x => h('div', { class: 'gros calcul' }, x.t);
  /* 1. Un exemple résolu, étape par étape. */
  /* Ni le même calcul, ni le même résultat, de l'exemple jusqu'à la dernière question. */
  const neuf = u => p.inedit(() => calculPour(u, n), y => [y.t, 'r' + y.r]);
  p.manches(0); let x = neuf(t);
  p.consigne(`${TECH[t].nom} : regarde l’exemple.`); vider(p.zone, titre(x), h('p', { class: 'geste' }, TECH[t].geste), pas);
  for (const [i, e] of x.pas.entries()) { pas.append(h('li', {}, lignePas(e))); if (i === x.pas.length - 1) p.zone.append(h('p', { class: 'pourquoi' }, h('b', {}, 'Pourquoi ? '), TOURS[t].pq(x))); p.solution = null; await p.continuer(i < x.pas.length - 1 ? 'Étape suivante' : 'À moi'); }
  /* 2. Le même chemin, guidé. */
  x = neuf(t); vider(pas);
  for (const e of x.pas) {
    p.consigne('Refais les étapes, une par une. Sans points, pour essayer.'); const li = h('li', {}, /[+−×÷%]/.test(e[0]) && !/c’est/.test(e[0]) ? `${e[0]} = ?` : `${e[0]} ?`); pas.append(li); vider(p.zone, titre(x), pas); p.solution = String(e[1]);
    const ok = +await p.saisir(5) === e[1]; vider(li, lignePas(e)); ok ? son.bon() : son.faux();
    p.zone.lastChild.remove(); if (!ok) await p.verdict(false, `Ici, c’est ${e[1]}.`);
  }
  /* 3. Trois calculs seul, dont deux dans une situation réelle, puis 4. quatre calculs mélangés où il faut d'abord reconnaître la technique, sans son nom. */
  p.manches(7);
  const repondre = async (y, u) => {
    vider(p.zone, y.pb ? h('p', { class: 'probleme' }, y.pb) : titre(y)); p.solution = String(y.r);
    const ok = +await p.saisir(5) === y.r; p.zone.lastChild.remove(); if (!ok) rates.push(u);
    if (!ok) p.zone.append(h('ul', { class: 'faits' }, y.pas.map(e => h('li', {}, lignePas(e)))));
    await p.verdict(ok, ok ? `Oui, ${y.t} = ${y.r}.` : `${y.t} = ${y.r}. Relis les étapes.`, ok ? 700 : 0); return ok;
  };
  const cas = tirer(SITUATIONS[t], 2);
  for (let i = 0; i < 3; i++) { const y = neuf(t); if (i) y.pb = cas[i - 1](y); p.consigne(i ? besoinDe(t).nom : 'À toi, de tête.'); const s = await repondre(y, t) ? 100 : 0; solo.push(s); p.manche(s); }
  const connues = TECH_JEU.atelier.map(([u]) => u).filter(u => u !== t && S.tech?.[u]?.n), ouvertes = TECH_JEU.atelier.filter(([u, m]) => u !== t && m <= n && !connues.includes(u)).map(([u]) => u);
  /* Trois autres techniques : les connues d'abord, puis celles ouvertes à ce niveau. Au tout début il n'y en a que deux : celle du jour revient alors une fois, jamais deux fois de suite. */
  const autres = [...melange(connues), ...melange(ouvertes)].slice(0, 3), suite = autres.length < 3 ? [autres[0], t, autres[1], t] : melange([t, ...autres]);
  for (const u of suite) {
    const y = neuf(u), { bon, o } = simplifier(u, y); p.consigne('Quel calcul plus simple donne le même résultat ?'); vider(p.zone, titre(y), h('p', { class: 'info' }, '30 points pour ce choix, 70 pour le résultat.')); p.solution = bon;
    const r = await p.choix(o, bon), bonne = r === bon;
    await p.verdict(bonne, bonne ? `Oui : ${TECH[u].nom.toLowerCase()}.` : `C’était ${bon} : ${TECH[u].nom.toLowerCase()}. ${TECH[u].geste}`, bonne ? 900 : 0);
    p.consigne('Et le résultat ?'); const s = (bonne ? 30 : 0) + (await repondre(y, u) ? 70 : 0); if (!bonne) rates.push(u); mixte.push(s); p.manche(s);
  }
  const score = moyenne([...solo, ...mixte]), sues = TECH_JEU.atelier.filter(([u]) => S.tech?.[u]?.ok || (u === t && score >= 80)).length;
  return { score, detail: `${solo.filter(Boolean).length} sur 3 avec la technique, ${mixte.filter(s => s === 100).length} sur 4 en mélange`, m: sues || null, tech: plusFrequent(rates) };
}

/* --- les chances : raisonner avec des nombres de cas plutôt qu'avec des pourcentages ---
   N cas, dont A « vrais » et B autres ; le signal touche a vrais et b autres.
   La réponse est a sur a + b. Les leurres sont les erreurs classiques : a sur A, A sur N. */
const CAS_CHANCES = [
  { cas: 'mails', cas1: (N, A) => `Sur ${N} mails, ${A} sont des arnaques.`, vrais: (a, A) => `Le filtre signale ${a} de ces ${A} arnaques.`, faux: (b, B) => `Il signale aussi ${b} des ${B} mails normaux.`,
    pc: (r, s, f) => [`${r} % des mails sont des arnaques.`, `Le filtre signale ${s} % des arnaques.`, `Il signale aussi ${f} % des mails normaux.`],
    autre: N => `Sur ${N} mails, combien de mails normaux ?`, compte: [(N) => `Sur ${N} mails, combien d’arnaques ?`, A => `Sur ces ${A} arnaques, combien de signalées ?`, B => `Sur les ${B} mails normaux, combien de signalés ?`],
    q: 'Un mail est signalé. Quelle chance que ce soit une arnaque ?', tous: 'mails signalés', bons: 'arnaques' },
  { cas: 'soirs', cas1: (N, A) => `Sur ${N} soirs, un visiteur est venu ${A} fois.`, vrais: (a, A) => `Le chien a aboyé ${a} de ces ${A} soirs.`, faux: (b, B) => `Il a aussi aboyé ${b} des ${B} soirs sans visite.`,
    pc: (r, s, f) => [`Un visiteur vient ${r} % des soirs.`, `Le chien aboie ${s} % des soirs avec visite.`, `Il aboie aussi ${f} % des soirs sans visite.`],
    autre: N => `Sur ${N} soirs, combien sans visite ?`, compte: [(N) => `Sur ${N} soirs, combien avec un visiteur ?`, A => `Sur ces ${A} soirs, combien avec aboiement ?`, B => `Sur les ${B} soirs sans visite, combien avec aboiement ?`],
    q: 'Le chien aboie. Quelle chance qu’il y ait un visiteur ?', tous: 'soirs avec aboiement', bons: 'soirs avec visite' },
  { cas: 'valises', cas1: (N, A) => `Sur ${N} valises, ${A} contiennent un objet interdit.`, vrais: (a, A) => `Le portique sonne pour ${a} de ces ${A} valises.`, faux: (b, B) => `Il sonne aussi pour ${b} des ${B} valises en règle.`,
    pc: (r, s, f) => [`${r} % des valises contiennent un objet interdit.`, `Le portique sonne pour ${s} % d’entre elles.`, `Il sonne aussi pour ${f} % des valises en règle.`],
    autre: N => `Sur ${N} valises, combien de valises en règle ?`, compte: [(N) => `Sur ${N} valises, combien avec un objet interdit ?`, A => `Sur ces ${A} valises, combien font sonner ?`, B => `Sur les ${B} valises en règle, combien font sonner ?`],
    q: 'Le portique sonne. Quelle chance que la valise contienne un objet interdit ?', tous: 'valises qui sonnent', bons: 'avec un objet interdit' },
  { cas: 'matins', cas1: (N, A) => `Sur ${N} matins, il a plu ${A} jours.`, vrais: (a, A) => `Le ciel était gris au réveil ${a} de ces ${A} jours.`, faux: (b, B) => `Il était gris aussi ${b} des ${B} jours sans pluie.`,
    pc: (r, s, f) => [`Il pleut ${r} % des jours.`, `Les jours de pluie, le ciel est gris au réveil ${s} % du temps.`, `Les jours sans pluie, il est gris ${f} % du temps.`],
    autre: N => `Sur ${N} jours, combien de jours sans pluie ?`, compte: [(N) => `Sur ${N} jours, combien de jours de pluie ?`, A => `Sur ces ${A} jours, combien de réveils gris ?`, B => `Sur les ${B} jours sans pluie, combien de réveils gris ?`],
    q: 'Le ciel est gris au réveil. Quelle chance qu’il pleuve ?', tous: 'réveils gris', bons: 'jours de pluie' },
  { cas: 'pièces', cas1: (N, A) => `Sur ${N} pièces d’une usine, ${A} ont un défaut.`, vrais: (a, A) => `La machine rejette ${a} de ces ${A} pièces.`, faux: (b, B) => `Elle rejette aussi ${b} des ${B} bonnes pièces.`,
    pc: (r, s, f) => [`${r} % des pièces d’une usine ont un défaut.`, `La machine rejette ${s} % des pièces à défaut.`, `Elle rejette aussi ${f} % des bonnes pièces.`],
    autre: N => `Sur ${N} pièces, combien de bonnes pièces ?`, compte: [(N) => `Sur ${N} pièces, combien ont un défaut ?`, A => `Sur ces ${A} pièces, combien de rejetées ?`, B => `Sur les ${B} bonnes pièces, combien de rejetées ?`],
    q: 'Une pièce est rejetée. Quelle chance qu’elle ait un défaut ?', tous: 'pièces rejetées', bons: 'avec un défaut' },
  { cas: 'mots', cas1: (N, A) => `Sur ${N} mots tapés, ${A} ont une faute.`, vrais: (a, A) => `Le correcteur souligne ${a} de ces ${A} mots.`, faux: (b, B) => `Il souligne aussi ${b} des ${B} mots sans faute.`,
    pc: (r, s, f) => [`${r} % des mots tapés ont une faute.`, `Le correcteur souligne ${s} % des mots avec une faute.`, `Il souligne aussi ${f} % des mots sans faute.`],
    autre: N => `Sur ${N} mots, combien sans faute ?`, compte: [(N) => `Sur ${N} mots, combien ont une faute ?`, A => `Sur ces ${A} mots, combien de soulignés ?`, B => `Sur les ${B} mots sans faute, combien de soulignés ?`],
    q: 'Un mot est souligné. Quelle chance qu’il ait une faute ?', tous: 'mots soulignés', bons: 'avec une faute' },
  { cas: 'trajets', cas1: (N, A) => `Sur ${N} trajets, ${A} ont eu un bouchon.`, vrais: (a, A) => `L’appli l’avait annoncé pour ${a} de ces ${A} trajets.`, faux: (b, B) => `Elle en avait aussi annoncé un pour ${b} des ${B} trajets fluides.`,
    pc: (r, s, f) => [`${r} % des trajets ont un bouchon.`, `L’appli l’annonce pour ${s} % d’entre eux.`, `Elle en annonce aussi un pour ${f} % des trajets fluides.`],
    autre: N => `Sur ${N} trajets, combien de trajets fluides ?`, compte: [(N) => `Sur ${N} trajets, combien avec un bouchon ?`, A => `Sur ces ${A} trajets, combien d’annoncés ?`, B => `Sur les ${B} trajets fluides, combien avec une annonce ?`],
    q: 'L’appli annonce un bouchon. Quelle chance qu’il y en ait un ?', tous: 'trajets avec annonce', bons: 'avec un bouchon' },
  { cas: 'colis', cas1: (N, A) => `Sur ${N} colis, ${A} arrivent en retard.`, vrais: (a, A) => `Le site avait prévenu pour ${a} de ces ${A} colis.`, faux: (b, B) => `Il avait aussi prévenu pour ${b} des ${B} colis à l’heure.`,
    pc: (r, s, f) => [`${r} % des colis arrivent en retard.`, `Le site prévient pour ${s} % d’entre eux.`, `Il prévient aussi pour ${f} % des colis à l’heure.`],
    autre: N => `Sur ${N} colis, combien à l’heure ?`, compte: [(N) => `Sur ${N} colis, combien en retard ?`, A => `Sur ces ${A} colis, combien avec une alerte ?`, B => `Sur les ${B} colis à l’heure, combien avec une alerte ?`],
    q: 'Le site annonce un retard. Quelle chance que le colis arrive en retard ?', tous: 'colis avec alerte', bons: 'en retard' },
];
/* Quatre réponses en carré : deux numérateurs et deux totaux, le bon et un faux de chaque. Rien ne distingue la bonne
   réponse par sa forme, et son rang par ordre de grandeur est tiré au sort. */
/* Ce que chaque niveau change : le nombre de cas, les pourcentages possibles (groupe, vraies puis fausses alertes) et
   l'écart minimal entre deux réponses. Les nombres deviennent moins ronds et les réponses plus proches dans chaque palier. */
const DIZAINES = [50, 60, 70, 80, 90], FINS = [50, 60, 70, 75, 80, 90];
const PLAN_CHANCES = [, ...[
  [100, [10, 20, 30, 40], FINS, [10, 20, 30], .06], [100, [10, 20, 30, 40], FINS, [10, 20, 30], .04], [100, [10, 20, 30, 40], FINS, [10, 20, 30], .02],
  [100, [10, 20, 30, 40], [50, 60, 80, 90], [10, 20], .06], [100, [10, 20, 30, 40], DIZAINES, [10, 20, 30], .04], [100, [5, 15, 20, 25, 40], [20, 40, 60, 80], [20, 40], .03], [100, [5, 15, 25, 35, 45], [20, 40, 60, 80], [20, 40, 60], .02],
  [1000, [10, 20, 30, 40], DIZAINES, [10, 20, 30], .06], [1000, [5, 10, 20, 30], FINS, [5, 10, 20], .04], [1000, [2, 4, 5, 8, 15], FINS, [5, 10, 20], .03], [1000, [2, 4, 6, 8, 12, 15], [25, 50, 75], [5, 15, 25], .02],
  [1000, [10, 20, 30, 40], DIZAINES, [10, 20, 30], .08], [1000, [5, 10, 20, 30], DIZAINES, [5, 10, 20], .06], [1000, [2, 4, 5, 8, 15], FINS, [5, 10, 20], .04], [1000, [1, 2, 3, 4, 6, 8], FINS, [5, 10, 15, 20], .02],
].map(([N, R, S, F, ecart]) => ({ N, R, S, F, ecart }))];
function chances(n) {
  const { N, R, S: V, F, ecart } = PLAN_CHANCES[n], enPc = n >= 12, rang = rnd(0, 3), petit = Math.random() < .5;
  for (let k = 0; ; k++) {
    const r = pioche(R), s = pioche(V), f = pioche(F);
    const A = N * r / 100, B = N - A, a = A * s / 100, b = B * f / 100; if (a % 1 || b % 1 || a < 2) continue;
    /* Faux totaux : tout le groupe, tout le monde, le groupe entier plus les fausses alertes, les cas manqués plus les fausses alertes. */
    const total = a + b, X = pioche([A, N, A + b, A + b, A - a + b, A - a + b]), Y = pioche([b, A, A - a]);
    /* Le bon premier nombre est aussi souvent le plus petit que le plus grand des deux. */
    if (Y < 1 || (k < 400 && (a < Y) !== petit)) continue;
    const o = [[a, total], [Y, total], [a, X], [Y, X]];
    if (o.some(([x, y], i) => x >= y || o.some(([u, v], j) => j > i && Math.abs(x / y - u / v) <= ecart))) continue;
    if (k < 200 && o.filter(([x, y]) => x / y < a / total).length !== rang) continue;
    const dit = ([x, y]) => enPc ? `${Math.round(x / y * 100)} %` : `${x} sur ${y}`;
    return { N, A, B, a, b, r, s, f, bon: dit(o[0]), o: melange(o.map(dit)) };
  }
}
const grilleCas = x => h('div', { class: 'cas', 'aria-hidden': 'true' }, Array.from({ length: 100 }, (_, i) => h('i', { class: (i < x.A ? 'vrai' : '') + (i < x.a || (i >= x.A && i < x.A + x.b) ? ' signal' : '') })));
async function jeuChances(p, n) {
  const T = 4, scores = [], rates = [], debut = horloge(), cas = tirer(CAS_CHANCES, T), ry = rythme('chances', 2); p.manches(T);
  for (let m = 0; m < T && (m < 2 || tempsJoue(p, debut) < BUDGET); m++) {
    /* Trois paliers : nombres donnés, nombres à compter soi-même, puis tout de tête. Les points dessinés, qu'on peut compter,
       n'aident plus à partir du niveau 6 : ils viennent après la réponse. */
    const k = ry.niveau(), direct = k < 4, tete = k >= 12, c = cas[m], x = p.inedit(() => chances(k), y => [y.bon, 'A' + y.A, 'a' + y.a, 'b' + y.b]), { N, A, B, a, b } = x; let erreurs = 0, nb = 3;
    const faits = h('ul', { class: 'faits' }, (direct ? [c.cas1(N, A), c.vrais(a, A), c.faux(b, B)] : c.pc(x.r, x.s, x.f)).map(t => h('li', {}, t)));
    const legende = () => [grilleCas(x), h('p', { class: 'info' }, `Un point par cas. En rouge : ${c.bons}. Cerclés : ${c.tous}.`)];
    if (!direct && !tete) {
      /* On construit soi-même les nombres de cas : c'est cette étape que l'étude entraîne. */
      const attendus = [A, a, b], qs = [c.compte[0](N), c.compte[1](A), c.compte[2](B)]; if (k === 7) { attendus.splice(2, 0, B); qs.splice(2, 0, c.autre(N)); } nb = qs.length;
      for (let i = 0; i < nb; i++) {
        p.consigne(qs[i]); vider(p.zone, faits); p.solution = String(attendus[i]);
        const r = await p.saisir(4), ok = +r === attendus[i]; if (!ok) erreurs++;
        vider(p.zone, faits); await p.verdict(ok, ok ? `Oui, ${attendus[i]}.` : `C’était ${attendus[i]}.`, ok ? 600 : 0);
      }
      vider(faits, [c.cas1(N, A), c.vrais(a, A), c.faux(b, B)].map(t => h('li', {}, t)));
    }
    p.consigne(c.q); p.solution = x.bon; vider(p.zone, h('div', { class: 'chances' }, faits, N === 100 && k < 6 && h('div', {}, legende())));
    const texte = tete ? `Imagine ${nf.format(N)} ${c.cas} : ${A} dans le premier groupe, dont ${a} avec le signal. Et ${b} parmi les ${B} autres.` : `Oublie les cas sans signal. Il reste ${a} + ${b} = ${a + b} ${c.tous}.`;
    const att = p.choix(x.o, x.bon), ind = proposerIndice(p, texte), r = await att, ok = r === x.bon; ind.fermer(); if (N === 100 && k >= 6) p.zone.querySelector('.chances').append(h('div', {}, legende()));
    /* Une question plus dure que le niveau du joueur garde 30 points même ratée : elle ne doit pas le faire redescendre. */
    const brut = ok ? 100 - erreurs * 15 : k >= n + 2 ? 30 : direct || tete ? 0 : Math.round((nb - erreurs) / nb * 30), s = ind.vu ? Math.min(brut, AVEC_INDICE) : brut;
    scores.push(s); p.manche(s); ry.noter(s); if (!ok) rates.push('parmi'); else if (erreurs) rates.push('compter');
    if (!m) { ok ? son.bon() : son.faux(); await expliquer(p, ok ? 'Exact. Comment l’expliquerais-tu à un ami ?' : 'La bonne réponse est en vert. Pourquoi, à ton avis ?', `sur ${a + b} ${c.tous}, ${a} ${c.bons}. Soit ${Math.round(a / (a + b) * 100)} %.`); }
    else await p.verdict(ok, `${ok ? 'Exact. ' : ''}${a + b} ${c.tous}, dont ${a} ${c.bons} : ${Math.round(a / (a + b) * 100)} %.`, ok ? 2200 : 0);
  }
  return { score: moyenne(scores), detail: `Situations bien jugées : ${scores.filter(s => s >= 50).length} ${surTotal(scores, T)}`, durci: ry.durci(), tech: plusFrequent(rates) };
}

/* Le baratin : un court message, « Honnête » ou un procédé de manipulation. Textes dans baratin.js.
   Par niveau : procédés qui peuvent se cacher, puis nombre de messages de difficulté 1, 2 et 3 (de 6 à 8 en tout). */
const PLAN_BARATIN = [, [2, 6, 0, 0], [3, 6, 0, 0], [3, 4, 2, 0], [4, 4, 2, 0], [4, 3, 4, 0], [5, 2, 5, 0], [5, 1, 5, 1], [6, 1, 4, 2],
  [6, 0, 5, 2], [6, 0, 4, 3], [6, 0, 4, 4], [6, 0, 3, 5], [6, 0, 2, 6], [6, 0, 1, 7], [6, 0, 0, 8]];
/* Temps pour répondre (plus long pour un long message), pour lire la correction, et au-delà duquel on ne commence plus. */
const tempsBaratin = texte => 10000 + 200 * texte.split(' ').length, TEMPS_CORRIGE = 7000, BUDGET_BARATIN = 120000;
/* Repère d'un message dans la sauvegarde : un texte réécrit compte comme neuf. */
const cleMessage = t => { let x = 0; for (const c of t) x = (x * 31 + c.charCodeAt(0)) | 0; return (x >>> 0).toString(36); };
function messagesBaratin() {
  return [...Object.entries(BARATIN_TROMPEURS).flatMap(([proc, l]) => l.map(([d, g, texte, passage, pourquoi]) => ({ proc, d, g, texte, passage, pourquoi }))),
    ...BARATIN_HONNETES.map(([d, g, texte, pourquoi]) => ({ proc: 'honnete', d, g, texte, pourquoi }))].map(m => ({ ...m, id: cleMessage(m.texte) }));
}
/* La partie : un nombre d'honnêtes jamais annoncé, autour de la moitié, et au moins deux de chaque sorte dans les six
   premiers messages. Un message vu ne revient que lorsque tous ceux de son niveau et de sa sorte sont passés. */
function tirageBaratin(p, niv) {
  const [nb, ...parD] = PLAN_BARATIN[niv], T = parD[0] + parD[1] + parD[2], procs = Object.keys(PROCEDES).slice(0, nb), tous = messagesBaratin();
  const nH = rnd(Math.floor(T / 2) - 1, Math.ceil(T / 2) + 1);
  let sortes; do sortes = melange(Array.from({ length: T }, (_, i) => i < nH)); while (sortes.slice(0, 6).filter(x => x).length < 2 || sortes.slice(0, 6).filter(x => !x).length < 2);
  const ds = melange(parD.flatMap((n, i) => Array(n).fill(i + 1))), tour = melange(procs); let k = 0;
  return sortes.map((honnete, i) => {
    const vise = honnete ? 'honnete' : tour[k++ % tour.length], d = ds[i];
    const niveauEntier = tous.filter(m => (honnete ? m.proc === 'honnete' : procs.includes(m.proc)) && parD[m.d - 1]);
    const ici = m => !p.vus?.has(m.id);
    let libres = niveauEntier.filter(m => !S.baratin?.includes(m.id) && ici(m));
    if (!libres.length) { const ids = new Set(niveauEntier.map(m => m.id)); S.baratin = (S.baratin || []).filter(id => !ids.has(id)); libres = niveauEntier.filter(ici); }
    const choix = [libres.filter(m => m.proc === vise && m.d === d), libres.filter(m => m.d === d), libres].find(l => l.length);
    return p.inedit(() => pioche(choix), x => [x.id]);
  });
}
/* « Honnête » et trois procédés, tirés de la même façon que le message le soit ou non : les choix ne disent rien. */
function reponsesBaratin(proc, niv) {
  const liste = Object.keys(PROCEDES).slice(0, Math.max(3, PLAN_BARATIN[niv][0]));
  const trois = proc === 'honnete' ? tirer(liste, 3) : [proc, ...tirer(liste.filter(x => x !== proc), 2)];
  return ['honnete', ...liste.filter(x => trois.includes(x))];
}
/* On part de 100 : 75 points en jeu pour la part des honnêtes soupçonnés, 75 pour la part du baratin cru, 20 pour la
   part mal nommée. Tout croire et tout soupçonner coûtent ainsi autant. */
function noteBaratin(joues) {
  const part = (l, f) => l.length ? l.filter(f).length / l.length : 0, h = joues.filter(x => x.proc === 'honnete'), t = joues.filter(x => x.proc !== 'honnete');
  return Math.max(0, Math.round(100 - 75 * (part(h, x => x.r !== 'honnete') + part(t, x => x.r === 'honnete' || x.r == null)) - 20 * part(t, x => x.r && x.r !== 'honnete' && x.r !== x.proc)));
}
async function jeuBaratin(p, n) {
  const [nb] = PLAN_BARATIN[n];
  if (n <= 6) {
    const procs = Object.entries(PROCEDES).slice(0, nb);
    p.consigne(n === 1 ? 'Deux procédés à repérer' : 'Les procédés qui peuvent se cacher ici');
    vider(p.zone, h('dl', { class: 'procedes' }, procs.map(([, x]) => h('div', {}, h('dt', {}, x.nom), h('dd', {}, x.def)))),
      h('p', { class: 'info' }, 'Un message honnête peut être ému, fâché ou enthousiaste.'));
    await p.continuer('Voir les messages');
  }
  const liste = tirageBaratin(p, n), T = liste.length, joues = [], debut = horloge(); p.manches(T);
  for (let m = 0; m < T && (m < 6 || tempsJoue(p, debut) < BUDGET_BARATIN); m++) {
    const x = liste[m], options = reponsesBaratin(x.proc, n), temps = tempsBaratin(x.texte);
    const nom = o => o === 'honnete' ? 'Honnête' : PROCEDES[o].nom;
    const texte = h('p', { class: 'texte-baratin' }, x.texte);
    (S.baratin ||= []).push(x.id); sauver();
    p.consigne('Honnête, ou quel procédé ?');
    vider(p.zone, h('figure', { class: 'message-baratin' }, h('figcaption', {}, GENRES[x.g]), texte));
    let arreter; p.jauger(temps);
    const fini = new Promise(r => { arreter = p.minuteur(temps, () => r(null)); });
    p.solution = x.proc;
    const att = p.choix(options, x.proc, o => [h('span', {}, nom(o)), n <= 3 && h('small', {}, o === 'honnete' ? 'rien de tout ça' : PROCEDES[o].court)], 'baratin');
    const r = await Promise.race([att, fini]), ok = r === x.proc;
    arreter(); p.touches = null; p.jaugeEl.className = 'jauge';
    const boite = p.zone.querySelector('.choixs'); if (r == null) { boite.classList.add('fait'); boite.querySelectorAll('button').forEach((b, i) => { b.disabled = true; if (options[i] === x.proc) b.classList.add('ok'); }); }
    joues.push({ proc: x.proc, r });
    p.manche(ok ? 100 : x.proc !== 'honnete' && r && r !== 'honnete' ? 50 : 0);
    if (x.passage) { const i = x.texte.indexOf(x.passage); vider(texte, x.texte.slice(0, i), h('mark', {}, x.passage), x.texte.slice(i + x.passage.length)); }
    ok ? son.bon() : son.faux();
    const titre = `${r == null ? 'Temps écoulé. ' : ok ? 'Exact. ' : ''}${x.proc === 'honnete' ? 'Message honnête' : nom(x.proc)}.`;
    p.zone.append(h('div', { class: 'corrige-baratin' }, h('p', { class: 'verdict ' + (ok ? 'ok' : 'non') }, titre), h('p', {}, x.pourquoi)));
    annonce(`${titre} ${x.pourquoi}`);
    /* La correction passe seule au bout d'un moment, pour tenir dans le temps annoncé. */
    await p.joueur(suite => {
      let clos = false; const fin = () => { if (clos) return; clos = true; stop(); p.jaugeEl.className = 'jauge'; suite(); };
      p.jauger(TEMPS_CORRIGE); const stop = p.minuteur(TEMPS_CORRIGE, fin);
      const b = h('button', { class: 'btn', onclick: fin }, 'Continuer'); p.zone.append(b); b.focus({ preventScroll: true });
    });
  }
  const justes = joues.filter(x => x.r === x.proc).length;
  return { score: noteBaratin(joues), detail: `Messages bien jugés : ${justes} ${surTotal(joues, T)}`, tech: justes < joues.length ? 'raison' : undefined };
}

/* Le pliage : deux sortes de manches en alternance, une feuille pliée puis percée, et une figure tournée.
   La feuille va de 0 à 8. Les trous sont calculés par symétrie, jamais écrits à la main. */
const AXES = { v: [1, 0], h: [0, 1], d: [1, -1], a: [1, 1] };
const ecartDroite = ([a, b, c], [x, y]) => a * x + b * y - c;
const miroir = (l, [x, y]) => { const k = 2 * ecartDroite(l, [x, y]) / (l[0] * l[0] + l[1] * l[1]); return [x - k * l[0], y - k * l[1]]; };
/* La partie d'un polygone du côté `cote` d'une droite, sans sommets en double ni alignés. */
function couper(poly, l, cote) {
  const out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], a = cote * ecartDroite(l, p), b = cote * ecartDroite(l, q);
    if (a <= 0) out.push(p);
    if (a * b < 0) out.push([p[0] + (q[0] - p[0]) * a / (a - b), p[1] + (q[1] - p[1]) * a / (a - b)]);
  });
  const net = out.filter((p, i) => Math.hypot(p[0] - out[(i + 1) % out.length][0], p[1] - out[(i + 1) % out.length][1]) > 1e-6);
  return net.filter((p, i) => { const q = net[(i + net.length - 1) % net.length], r = net[(i + 1) % net.length]; return Math.abs((p[0] - q[0]) * (r[1] - p[1]) - (p[1] - q[1]) * (r[0] - p[0])) > 1e-6; });
}
/* Un pli n'est possible que sur un axe de symétrie de la feuille pliée : une moitié tombe alors exactement sur l'autre. */
function plisPossibles(poly) {
  const c = [0, 1].map(k => poly.reduce((s, p) => s + p[k], 0) / poly.length);
  return Object.entries(AXES).map(([t, [a, b]]) => ({ t, l: [a, b, a * c[0] + b * c[1]] }))
    .filter(({ l }) => poly.every(p => { const m = miroir(l, p); return poly.some(q => Math.hypot(m[0] - q[0], m[1] - q[1]) < 1e-6); }));
}
/* Les endroits où percer : sur la grille, et franchement à l'intérieur de la feuille pliée. */
function percables(poly, pas) {
  const sens = Math.sign(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)), out = [];
  for (let y = pas / 2; y < 8; y += pas) for (let x = pas / 2; x < 8; x += pas)
    if (poly.every((p, i) => { const q = poly[(i + 1) % poly.length]; return sens * ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / Math.hypot(q[0] - p[0], q[1] - p[1]) > .45; })) out.push([x, y]);
  return out;
}
/* etapes[i] : les trous après avoir défait i plis. */
const deplier = (plis, trous) => plis.reduceRight((t, pli) => [...t, [...t.at(-1), ...t.at(-1).map(p => miroir(pli.l, p))]], [trous]);
const clePoints = t => t.map(p => p.map(v => Math.round(v * 2) / 2).join()).sort().join(' ');
/* Les symétries du carré qui sont leur propre inverse : un leurre vaut la bonne feuille vue « sur le mauvais axe ». */
const SYMETRIES = [([x, y]) => [8 - x, y], ([x, y]) => [x, 8 - y], ([x, y]) => [y, x], ([x, y]) => [8 - y, 8 - x], ([x, y]) => [8 - x, 8 - y]];
/* Par niveau : plis, trous percés, grille (2 = 4 × 4, 1 = 8 × 8), diagonales (0 jamais, 1 permises, 2 exigées), deux plis qui se croisent. */
const PLAN_FEUILLE = [, [1, 1, 2, 0], [1, 2, 2, 0], [1, 2, 1, 0], [2, 1, 1, 0, true], [2, 1, 1, 0], [2, 2, 1, 0], [2, 1, 1, 2], [2, 2, 1, 2], [3, 1, 1, 0], [3, 2, 1, 0], [3, 1, 1, 2], [3, 2, 1, 1], [3, 2, 1, 2], [3, 2, 1, 2], [3, 2, 1, 2]];
function feuille(n) {
  const [nb, k, pas, diag, croises] = PLAN_FEUILLE[n];
  for (;;) {
    let poly = [[0, 0], [8, 0], [8, 8], [0, 8]]; const plis = [];
    for (let i = 0; i < nb; i++) {
      const l = plisPossibles(poly).filter(x => (diag || 'vh'.includes(x.t)) && !(croises && i && x.t === plis[0].t));
      if (!l.length) break;
      const pli = { ...pioche(l), cote: pioche([1, -1]), avant: poly }; poly = couper(poly, pli.l, pli.cote); plis.push(pli);
    }
    const libres = percables(poly, pas);
    if (plis.length < nb || libres.length < k + 1 || (diag === 2 && !plis.some(x => 'da'.includes(x.t)))) continue;
    const q = tirer(libres, k);
    /* L'erreur de position : un trou placé à sa place dans un miroir de la feuille pliée, sinon ailleurs. */
    const i = rnd(0, k - 1), dehors = libres.filter(p => !q.some(x => clePoints([x]) === clePoints([p]))), axes = plisPossibles(poly).map(x => miroir(x.l, q[i])).filter(m => dehors.some(p => clePoints([p]) === clePoints([m])));
    const faux = q.map((p, j) => j === i ? (axes.length && Math.random() < .7 ? pioche(axes) : pioche(dehors)) : p);
    const bon = deplier(plis, q).at(-1), autre = deplier(plis, faux).at(-1);
    if ([...bon, ...autre].some(([x, y]) => (x < 1 || x > 7) && (y < 1 || y > 7) && pas === 1)) continue;
    for (const s of melange(SYMETRIES)) {
      const t = [bon, autre, bon.map(s), autre.map(s)];
      if (new Set(t.map(clePoints)).size === 4) { const o = t.map(trous => ({ trous })); return { type: 'feuille', plis, q, poly, pas, bon: o[0], o: melange(o) }; }
    }
  }
}

/* La figure tournée : des carrés collés, ni égaux à leur reflet ni à eux-mêmes après un tour partiel. */
const normer = f => { const x = Math.min(...f.map(p => p[0])), y = Math.min(...f.map(p => p[1])); return f.map(p => `${p[0] - x},${p[1] - y}`).sort().join(' '); };
const tours = f => [0, 1, 2, 3].map(() => normer(f = f.map(([x, y]) => [-y, x])));
const refleter = f => f.map(([x, y]) => [-x, y]);
const formeDe = f => tours(f).sort()[0];
const chirale = f => new Set(tours(f)).size === 4 && formeDe(f) !== formeDe(refleter(f));
const voisinesDe = f => f.flatMap(([x, y]) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]).filter(([x, y]) => !f.some(p => p[0] === x && p[1] === y));
const dUnBloc = f => { const vu = [f[0]]; for (const [x, y] of vu) for (const p of f) if (Math.abs(p[0] - x) + Math.abs(p[1] - y) === 1 && !vu.includes(p)) vu.push(p); return vu.length === f.length; };
/* Par niveau : nombre de carrés, pas des angles (un angle « simple » est un quart de tour). */
const PLAN_FIGURE = [, [5, 90, [90, 270]], [5, 90], [6, 90], [6, 90, [90, 180, 270]], [6, 45], [7, 90], [7, 45], [7, 30], [7, 15], [8, 30], [8, 15], [8, 5], [9, 15], [9, 5], [10, 5]];
function figureTournee(n) {
  const [nb, pasAngle, liste] = PLAN_FIGURE[n], angles = liste || Array.from({ length: 360 / pasAngle - 1 }, (_, i) => (i + 1) * pasAngle).filter(a => a >= 15 && a <= 345);
  for (;;) {
    let f = [[0, 0]]; while (f.length < nb) f.push(pioche(voisinesDe(f)));
    if (!chirale(f)) continue;
    /* La fausse piste : la même figure avec un carré déplacé. */
    let g = null;
    for (let i = 0; i < 40 && !g; i++) { const oter = rnd(0, nb - 1), reste = f.filter((_, j) => j !== oter); if (!dUnBloc(reste)) continue; const x = [...reste, pioche(voisinesDe(reste))]; if (chirale(x) && ![formeDe(f), formeDe(refleter(f))].includes(formeDe(x))) g = x; }
    if (!g) continue;
    /* Au hasard laquelle est montrée, et dans quel sens : les quatre choix seuls ne disent rien. */
    let [s, autre] = Math.random() < .5 ? [f, g] : [g, f]; if (Math.random() < .5) [s, autre] = [refleter(s), refleter(autre)];
    const o = [s, refleter(s), autre, refleter(autre)].map(cases => ({ cases, a: pioche(angles) }));
    return { type: 'figure', f: s, bon: o[0], o: melange(o) };
  }
}

/* ---------- dessins et descriptions du pliage ---------- */
const svgPli = (vb, contenu, label, cls = '') => { const e = h('span', label ? { class: 'dessin ' + cls, role: 'img', 'aria-label': label } : { class: 'dessin ' + cls, 'aria-hidden': 'true' }); e.innerHTML = `<svg viewBox="${vb}" aria-hidden="true">${contenu}</svg>`; return e; };
const points = poly => poly.map(p => p.join()).join(' ');
const AUTOCOLLANTS = [['etoile', .42, .42], ['coeur', 7.58, .42], ['fleur', .42, 7.58], ['lune', 7.58, 7.58]];
const dansFeuille = (poly, x, y) => { const s = poly.map((p, i) => { const q = poly[(i + 1) % poly.length]; return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]); }); return s.every(v => v > 0) || s.every(v => v < 0); };
const papier = (poly, cls = 'papier') => `<polygon class="${cls}" points="${points(poly)}"/>`;
const gommettesDe = poly => AUTOCOLLANTS.filter(([, x, y]) => dansFeuille(poly, x, y)).map(([f, x, y]) => `<g transform="translate(${x - .32} ${y - .32}) scale(.0064)" fill="${FORMES[f][2]}">${FORMES[f][1]}</g>`).join('');
const percer = (trous, pas) => trous.map(([x, y]) => `<circle class="perce" cx="${x}" cy="${y}" r="${pas === 2 ? .55 : .34}"/>`).join('');
const VUE_FEUILLE = '-.25 -.25 8.5 8.5', CARRE = [[0, 0], [8, 0], [8, 8], [0, 8]];
const enSerie = t => t.length < 2 ? t.join('') : `${t.slice(0, -1).join(', ')} et ${t.at(-1)}`;
function direTrous(trous, pas) {
  const lignes = {}; for (const [x, y] of trous) (lignes[Math.round((y - pas / 2) / pas) + 1] ||= []).push(Math.round((x - pas / 2) / pas) + 1);
  return `${trous.length} trou${trous.length > 1 ? 's' : ''}, grille de ${8 / pas} sur ${8 / pas}. ${Object.entries(lignes).map(([l, c]) => `Ligne ${l} : colonne${c.length > 1 ? 's' : ''} ${enSerie(c.sort((a, b) => a - b))}`).join('. ')}.`;
}
/* Le côté qui se replie, en mots. */
function direPli({ t, l, cote }) {
  const [x, y] = [l[0] * cote, l[1] * cote], cot = [y > 0 ? 'en bas' : y < 0 ? 'en haut' : '', x > 0 ? 'à droite' : x < 0 ? 'à gauche' : ''].filter(Boolean).join(' ');
  return `la partie ${cot} passe derrière${'da'.includes(t) ? ', le long d’une diagonale' : ''}`;
}
/* Une étape de pliage : la partie qui va passer derrière, le pli en pointillé et le sens. */
function vuePli(pli) {
  const part = couper(pli.avant, pli.l, -pli.cote), reste = couper(pli.avant, pli.l, pli.cote), c = [0, 1].map(k => part.reduce((s, p) => s + p[k], 0) / part.length), m = miroir(pli.l, c);
  const bord = part.filter(p => Math.abs(ecartDroite(pli.l, p)) < 1e-6), d = [0, 1].map(k => m[k] - c[k]), u = d.map(v => v / Math.hypot(...d)), tete = [m, [m[0] - u[0] * .9 - u[1] * .55, m[1] - u[1] * .9 + u[0] * .55], [m[0] - u[0] * .9 + u[1] * .55, m[1] - u[1] * .9 - u[0] * .55]];
  return svgPli(VUE_FEUILLE, papier(CARRE, 'ombre') + papier(reste) + gommettesDe(pli.avant) + papier(part, 'rabat') + `<line class="pli" x1="${bord[0][0]}" y1="${bord[0][1]}" x2="${bord[1][0]}" y2="${bord[1][1]}"/><line class="fleche" x1="${c[0]}" y1="${c[1]}" x2="${m[0]}" y2="${m[1]}"/><polygon class="tete" points="${points(tete)}"/>`);
}
const vuePercee = x => svgPli(VUE_FEUILLE, papier(CARRE, 'ombre') + papier(x.poly) + gommettesDe(x.poly) + percer(x.q, x.pas));
const vueDepliee = (trous, pas, label) => svgPli(VUE_FEUILLE, papier(CARRE) + gommettesDe(CARRE) + percer(trous, pas), label);
const centre = f => [0, 1].map(k => f.reduce((s, p) => s + p[k], 0) / f.length);
const rayon = f => { const c = centre(f); return Math.max(...f.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))) + .75; };
const carres = f => { const c = centre(f); return f.map(([x, y]) => `<rect class="bloc" x="${x - c[0] - .5}" y="${y - c[1] - .5}" width="1" height="1" rx=".12"/>`).join(''); };
function direFigure(f, a) {
  const c = centre(f), r = a * Math.PI / 180, l = f.map(([x, y]) => { const u = x - c[0], v = y - c[1], X = u * Math.cos(r) - v * Math.sin(r), Y = u * Math.sin(r) + v * Math.cos(r), d = Math.hypot(X, Y), heure = (Math.round(Math.atan2(X, -Y) / (Math.PI / 6)) + 12) % 12 || 12; return [d < .5 ? 0 : heure, d < .5 ? 'un au centre' : `à ${heure} h, ${d < 1.4 ? 'près' : 'loin'}`]; });
  return `${f.length} carrés collés, vus depuis le milieu de la figure : ${l.sort((x, y) => x[0] - y[0]).map(x => x[1]).join(' ; ')}.`;
}
const vueFigure = (f, a, R, label) => svgPli(`${-R} ${-R} ${2 * R} ${2 * R}`, `<g transform="rotate(${a})">${carres(f)}</g>`, label, 'figure');
const etapeVue = (vue, texte) => h('figure', {}, vue, h('figcaption', {}, texte));

/* Après la réponse : la feuille se déplie, un pli après l'autre, ou la figure tourne. Mouvement réduit : des étapes fixes. */
const sansMouvement = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
async function montrerDepliage(p, x, boite) {
  const etapes = deplier(x.plis, x.q), nb = x.plis.length, feuilleA = i => i < nb ? x.plis[nb - 1 - i].avant : null, forme = i => i ? feuilleA(i - 1) : x.poly;
  const fixe = i => svgPli(VUE_FEUILLE, papier(CARRE, 'ombre') + papier(forme(i)) + gommettesDe(forme(i)) + percer(etapes[i], x.pas), direTrous(etapes[i], x.pas));
  if (sansMouvement()) return vider(boite, etapes.map((_, i) => etapeVue(fixe(i), i ? `Pli ${nb - i + 1} défait` : 'Percée')));
  const texte = h('figcaption', {}, 'Percée'), cadre = h('figure', { class: 'grand' }, fixe(0), texte); vider(boite, cadre);
  for (let i = 1; i <= nb; i++) {
    await p.attendre(500);
    const pli = x.plis[nb - i], rabat = couper(pli.avant, pli.l, -pli.cote), nouveaux = etapes[i].slice(etapes[i - 1].length);
    const vue = svgPli(VUE_FEUILLE, papier(CARRE, 'ombre') + papier(forme(i - 1)) + gommettesDe(forme(i - 1)) + percer(etapes[i - 1], x.pas) + `<g class="volet">${papier(rabat)}${gommettesDe(rabat)}${percer(nouveaux, x.pas)}</g>`, direTrous(etapes[i], x.pas));
    const [a, b, c] = pli.l, o = [a, b].map(v => v * c / (a * a + b * b)), angle = Math.atan2(a, -b) * 180 / Math.PI, etat = s => ({ transform: `translate(${o[0]}px, ${o[1]}px) rotate(${angle}deg) scale(1, ${s}) rotate(${-angle}deg) translate(${-o[0]}px, ${-o[1]}px)` });
    cadre.firstChild.replaceWith(vue); texte.textContent = `Pli ${nb - i + 1} défait`;
    vue.querySelector('.volet').animate([etat(-1), etat(1)], { duration: 550, easing: 'ease-in-out', fill: 'both' });
    await p.attendre(600);
  }
}
async function montrerRotation(p, x, R, boite) {
  const { f, bon: { a } } = x, court = a > 180 ? a - 360 : a;
  if (sansMouvement()) return vider(boite, [[0, 'Au départ'], [court / 2, 'À mi-chemin'], [a, 'La réponse']].map(([v, t]) => etapeVue(vueFigure(f, v, R, direFigure(f, v)), t)));
  const vue = vueFigure(f, a, R, direFigure(f, a)); vider(boite, h('figure', { class: 'grand' }, vue, h('figcaption', {}, 'La même figure, tournée')));
  vue.querySelector('g').animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${court}deg)` }], { duration: 1100, easing: 'ease-in-out', fill: 'both' });
  await p.attendre(1300);
}

const TEMPS_PLI = 30000;
async function jeuPliage(p, n) {
  const scores = [], debut = horloge(); p.manches(5); const ry = rythme('pliage');
  for (let m = 0; m < 5 && (m < 3 || tempsJoue(p, debut) < BUDGET); m++) {
    const k = ry.niveau(), papiers = m % 2 === 0;
    const x = papiers ? p.inedit(() => feuille(k), v => [clePoints(v.bon.trous), v.plis.map(y => y.t + y.cote).join() + clePoints(v.q)])
      : p.inedit(() => figureTournee(k), v => [formeDe(v.f), normer(v.f) + v.bon.a]);
    const R = papiers ? 0 : Math.max(...x.o.map(o => rayon(o.cases)));
    p.solution = x.bon; p.consigne(papiers ? 'Une fois dépliée, à quoi ressemble la feuille ?' : 'Quelle figure est la même, seulement tournée ?');
    const enonceVu = h('div', { class: 'enonce-pli' }, papiers ? [x.plis.map((pli, i) => etapeVue(vuePli(pli), [`Pli ${i + 1}`, h('span', { class: 'sr' }, ` : ${direPli(pli)}.`)])), etapeVue(vuePercee(x), ['Percée', h('span', { class: 'sr' }, ` : ${direTrous(x.q, x.pas)}`)])]
      : etapeVue(vueFigure(x.f, 0, R, direFigure(x.f, 0)), 'Au départ'));
    vider(p.zone, enonceVu);
    const rendu = o => { const nom = `Réponse ${x.o.indexOf(o) + 1}. `; return papiers ? vueDepliee(o.trous, x.pas, nom + direTrous(o.trous, x.pas)) : vueFigure(o.cases, o.a, R, nom + direFigure(o.cases, o.a)); };
    let arreter; p.jauger(TEMPS_PLI);
    const fini = new Promise(r => { arreter = p.minuteur(TEMPS_PLI, () => r(null)); });
    const att = p.choix(x.o, x.bon, rendu, 'pli'), ind = proposerIndice(p, papiers ? 'Défais d’abord le dernier pli : chaque trou a son jumeau de l’autre côté, à la même distance.' : 'Suis un seul carré, le plus à l’écart. Après la rotation, ses voisins restent du même côté.');
    const r = await Promise.race([att, fini]), ok = r === x.bon, sc = !ok ? 0 : ind.vu ? AVEC_INDICE : 100;
    arreter(); p.jaugeEl.className = 'jauge'; ind.fermer(); scores.push(sc); p.manche(sc); ry.noter(sc);
    const boite = p.zone.querySelector('.choixs');
    if (!r) { p.touches = null; boite.classList.add('fait'); [...boite.children].forEach((b, i) => { b.disabled = true; if (x.o[i] === x.bon) b.classList.add('ok'); }); }
    ok ? son.bon() : son.faux(); await p.attendre(900);
    boite.remove(); enonceVu.className = 'enonce-pli depliage';
    p.consigne(ok ? 'Exact !' : r ? 'La bonne réponse, pas à pas' : 'Temps écoulé : voici la réponse');
    annonce(p.consigneEl.textContent);
    await (papiers ? montrerDepliage(p, x, enonceVu) : montrerRotation(p, x, R, enonceVu));
    await p.continuer();
  }
  const justes = scores.filter(Boolean).length;
  return { score: moyenne(scores), detail: `${justes} bonne${justes > 1 ? 's' : ''} réponse${justes > 1 ? 's' : ''} ${surTotal(scores, 5)}`, durci: ry.durci() };
}

/* ---------- La règle secrète ----------
   Une règle cachée partage les suites de trois nombres en deux familles : Dax, et Med pour tout le reste.
   Chercher les deux familles aide à trouver la règle (Tweney et al., 1980 ; Gale et Ball, 2006). */
const pairSecret = x => x % 2 === 0;
const monte = (a, b, c) => a < b && b < c;
const differents = (a, b, c) => a !== b && b !== c && a !== c;
const dernierPlusGrand = (a, b, c) => c > a && c > b;
const premierPlusPetit = (a, b, c) => a < b && a < c;
const troisPairs = (...t) => t.every(pairSecret);
const memeParite = (a, b, c) => a % 2 === b % 2 && b % 2 === c % 2;
const deuxPairs = (...t) => t.filter(pairSecret).length >= 2;
const sommePaire = (a, b, c) => (a + b + c) % 2 === 0;
/* De la plus facile à la plus difficile : [règle, test, suite de départ, fausses pistes propres à la règle]. */
const REGLES_SECRETES = [
  ['Le troisième nombre est plus grand que chacun des deux autres (à égalité, c’est Med).', dernierPlusGrand, [2, 4, 6]],
  ['Le premier nombre est plus petit que chacun des deux autres (à égalité, c’est Med).', premierPlusPetit, [1, 2, 3]],
  ['Le troisième nombre est plus grand que le premier (à égalité, c’est Med). Celui du milieu ne compte pas.', (a, b, c) => c > a, [3, 6, 9]],
  ['Les trois nombres sont pairs (0 est pair).', troisPairs, [2, 4, 6]],
  ['Au moins un des trois nombres est pair (0 est pair).', (...t) => t.some(pairSecret), [2, 4, 6]],
  ['Les trois nombres sont différents.', differents, [1, 2, 3]],
  ['Chacun des trois nombres est plus petit que 50 (50 et plus : Med).', (...t) => t.every(x => x < 50), [2, 4, 6]],
  ['Chaque nombre est plus grand que le précédent (deux égaux : Med).', monte, [2, 4, 6]],
  ['La suite ne descend jamais : chaque nombre est plus grand que le précédent, ou égal.', (a, b, c) => a <= b && b <= c, [1, 3, 5]],
  ['Le deuxième nombre est plus grand que le premier (à égalité, c’est Med). Le troisième ne compte pas.', (a, b) => b > a, [5, 10, 15]],
  ['La somme des trois nombres est paire (0 est pair).', sommePaire, [2, 4, 6]],
  ['Au moins deux des trois nombres sont pairs (0 est pair).', deuxPairs, [4, 6, 8]],
  ['La somme des trois nombres vaut 11 ou plus.', (a, b, c) => a + b + c >= 11, [2, 4, 6]],
  ['Les trois nombres sont tous pairs, ou tous impairs (0 est pair).', memeParite, [2, 4, 6]],
  ['Le premier et le troisième nombre sont différents.', (a, b, c) => a !== c, [1, 2, 3]],
  ['Le troisième nombre vaut au moins le double du premier.', (a, b, c) => c >= 2 * a, [2, 4, 6]],
  ['Le premier plus le deuxième font au moins autant que le troisième.', (a, b, c) => a + b >= c, [2, 4, 6]],
  ['La somme des trois nombres se divise par 3 (une somme de 0 compte).', (a, b, c) => (a + b + c) % 3 === 0, [2, 4, 6]],
  ['Entre le plus grand et le plus petit, il y a 10 d’écart au plus.', (...t) => Math.max(...t) - Math.min(...t) <= 10, [2, 4, 6]],
  ['Le deuxième nombre n’est jamais seul au sommet : au moins un des deux autres l’égale ou le dépasse.', (a, b, c) => !(b > a && b > c), [1, 3, 5]],
  ['La suite monte tout du long, ou descend tout du long (deux égaux à la suite : Med).', (a, b, c) => monte(a, b, c) || monte(c, b, a), [1, 3, 5]],
  ['Le second écart est au moins aussi grand que le premier, qu’on monte ou qu’on descende.', (a, b, c) => Math.abs(c - b) >= Math.abs(b - a), [1, 2, 3]],
  ['L’écart entre le premier et le troisième nombre est pair (0 compte).', (a, b, c) => (c - a) % 2 === 0, [3, 5, 7]],
  ['Deux conditions : la suite monte (sans égaux), et le premier nombre est pair.', (a, b, c) => monte(a, b, c) && pairSecret(a), [2, 4, 6], [monte, pairSecret]],
  ['Deux conditions : les trois nombres sont différents, et leur somme est paire.', (a, b, c) => differents(a, b, c) && sommePaire(a, b, c), [2, 4, 6], [differents, sommePaire]],
  ['Deux conditions : le troisième est plus grand que chacun des deux autres, et le premier vaut moins de 10.', (a, b, c) => dernierPlusGrand(a, b, c) && a < 10, [2, 4, 6], [dernierPlusGrand, a => a < 10]],
  ['Deux conditions : la suite monte (sans égaux), et chaque saut vaut 5 au plus.', (a, b, c) => monte(a, b, c) && b - a <= 5 && c - b <= 5, [2, 4, 6], [monte, (a, b, c) => Math.abs(b - a) <= 5 && Math.abs(c - b) <= 5]],
  ['Deux conditions : la suite monte (sans égaux), et le troisième nombre vaut moins de 20.', (a, b, c) => monte(a, b, c) && c < 20, [3, 6, 9], [monte, (a, b, c) => c < 20]],
  ['Deux conditions : le troisième est plus grand que le premier, et au moins deux nombres sont pairs.', (a, b, c) => c > a && deuxPairs(a, b, c), [2, 4, 6], [(a, b, c) => c > a, deuxPairs]],
  ['Deux conditions : la somme est paire, et le troisième est plus grand que le premier.', (a, b, c) => sommePaire(a, b, c) && c > a, [6, 8, 10], [sommePaire, (a, b, c) => c > a]],
  ['Deux conditions : les trois nombres sont différents, et tous pairs ou tous impairs.', (a, b, c) => differents(a, b, c) && memeParite(a, b, c), [1, 3, 5], [differents, memeParite]],
  ['Deux conditions : le premier est plus petit que chacun des deux autres, et le troisième est pair.', (a, b, c) => premierPlusPetit(a, b, c) && pairSecret(c), [2, 4, 6], [premierPlusPetit, (a, b, c) => pairSecret(c)]],
  ['Deux conditions : la suite monte (sans égaux), et la somme se divise par 3.', (a, b, c) => monte(a, b, c) && (a + b + c) % 3 === 0, [3, 6, 9], [monte, (a, b, c) => (a + b + c) % 3 === 0]],
  ['Deux conditions : le troisième vaut au moins le double du premier, et les trois nombres sont différents.', (a, b, c) => c >= 2 * a && differents(a, b, c), [2, 4, 6], [differents, (a, b, c) => c >= 2 * a]],
  ['Deux conditions : les trois nombres sont différents, et le plus grand n’est pas au milieu.', (a, b, c) => differents(a, b, c) && !(b > a && b > c), [1, 2, 3], [differents, (a, b, c) => !(b > a && b > c)]],
  ['Pair et impair alternent : le deuxième n’est pas de la même sorte que ses deux voisins (0 est pair).', (a, b, c) => a % 2 !== b % 2 && b % 2 !== c % 2, [1, 2, 3]],
  ['Le premier plus le troisième font au moins le double du deuxième.', (a, b, c) => a + c >= 2 * b, [2, 4, 6]],
].map(([texte, vrai, depart, moities = []]) => {
  /* La piste que souffle le départ : des multiples qui se suivent (2, 4, 6). Puis les idées courantes. */
  const d = depart[1] - depart[0], etroite = (a, b, c) => a % d === 0 && b - a === d && c - b === d;
  const courantes = [etroite, monte, troisPairs, (a, b, c) => b - a === c - b].filter(f => f !== vrai && !moities.includes(f));
  return { texte, vrai, depart, pistes: [...courantes, ...moities], seuils: [...courantes.map(() => 2), ...moities.map(() => 1)] };
});
/* [première règle, fin (exclue), essais] : la difficulté monte, les essais baissent. */
const PLAN_REGLE = [, [0, 4, 10], [0, 6, 10], [3, 9, 10], [5, 11, 9], [7, 14, 9], [9, 16, 8], [12, 19, 8], [15, 22, 8], [18, 25, 7], [21, 28, 7], [23, 30, 7], [25, 32, 6], [27, 34, 6], [29, 37, 5], [30, 37, 4]];
const TEMPS_CHERCHER = 75000, TEMPS_CLASSER = 45000, DEUXIEME_REGLE = 55000;
/* Points selon le nombre de suites bien rangées : au hasard, on attend environ 16 points. */
const POINTS_REGLE = [0, 0, 0, 0, 35, 70, 100];
const BAREME_REGLE = '6 suites bien rangées : 100 points, 5 : 70, 4 : 35, moins : 0.';
const ditSuite = t => t.join(' · ');
/* Une suite quelconque, avec assez de cas particuliers (égaux, zéro, suites qui montent) pour toutes les règles. */
function tripletSecret() {
  const de = max => [rnd(0, max), rnd(0, max), rnd(0, max)], croissant = (x, y) => x - y;
  switch (rnd(0, 7)) {
    case 0: return de(99);
    case 1: return de(12);
    case 2: return de(pioche([12, 30, 99])).sort(croissant);
    case 3: return de(pioche([12, 30, 99])).sort(croissant).reverse();
    case 4: { const s = rnd(-10, 10), a = rnd(Math.max(0, -2 * s), 99 - Math.max(0, 2 * s)); return [a, a + s, a + 2 * s]; }
    case 5: { const x = rnd(0, 20), y = rnd(0, 20); return pioche([[x, x, y], [x, y, x], [y, x, x], [x, x, x]]); }
    case 6: { const p = rnd(0, 1); return de(15).map(x => 2 * x + p); }
    default: return melange([0, rnd(0, 12), rnd(0, 12)]);
  }
}
/* Les six suites à ranger : 2 à 4 Dax, jamais une suite déjà vue. Une fausse piste courante s'y trompe au moins deux fois
   (35 points au plus). Une moitié d'une règle à deux conditions, au moins une fois (70 au plus) : deux fois chacune
   imposerait toujours 2 Dax, et le nombre se devinerait. */
function suitesSecretes(R, vues) {
  const pris = new Set(vues), pool = [];
  for (let i = 0; i < 900; i++) { const t = tripletSecret(), k = t.join(); if (!pris.has(k)) { pris.add(k); pool.push(t); } }
  const familles = [pool.filter(t => R.vrai(...t)), pool.filter(t => !R.vrai(...t))];
  for (let essai = 0; ; essai++) {
    const nb = rnd(2, 4), ordre = melange([...Array(nb).fill(0), ...Array(6 - nb).fill(1)]), manque = [...R.seuils], choisies = [];
    const gain = t => R.pistes.reduce((s, f, k) => s + (manque[k] > 0 && f(...t) !== R.vrai(...t) ? 1 : 0), 0);
    for (const f of ordre) {
      const x = tirer(familles[f].filter(t => !choisies.includes(t)), 25).sort((a, b) => gain(b) - gain(a))[0];
      R.pistes.forEach((g, k) => { if (g(...x) !== R.vrai(...x)) manque[k]--; });
      choisies.push(x);
    }
    if (manque.every(m => m <= 0) || essai > 200) return choisies;
  }
}
const puce = (t, dax) => h('li', { class: dax ? 'dax' : 'med' }, h('span', {}, ditSuite(t)), h('b', {}, dax ? 'Dax' : 'Med'));
const listeSecrete = vues => h('ul', { class: 'vues', 'aria-label': 'Suites déjà classées' }, vues.map(([t, d]) => puce(t, d)));
/* Les essais. Renvoie les suites vues avec leur famille, la suite de départ en tête. */
function chercherRegle(p, R, essais) {
  const vues = [[R.depart, true]];
  p.consigne('Trouve la règle des Dax'); p.solution = { chercher: R, essais };
  return p.joueur(ok => {
    let cases = ['', '', ''], ici = 0, reste = essais, fini = false;
    const finir = () => { if (fini) return; fini = true; annuler(); p.jaugeEl.className = 'jauge'; ok(vues); };
    const liste = listeSecrete(vues), mot = h('p', { class: 'info reste', 'aria-live': 'polite' });
    const champs = ['Premier', 'Deuxième', 'Troisième'].map((nom, i) => h('button', { class: 'case', 'data-nom': nom, onclick: () => { ici = i; maj(); } }));
    const maj = () => champs.forEach((b, i) => { b.textContent = cases[i] || '?'; b.classList.toggle('ici', i === ici); b.setAttribute('aria-label', `${b.dataset.nom} nombre : ${cases[i] || 'vide'}`); b.setAttribute('aria-pressed', String(i === ici)); });
    const suivant = () => { ici = (ici + 1) % 3; maj(); };
    /* Deux chiffres au plus : une case pleine passe à la suivante, et le chiffre d'après la remplace. */
    let neuf = true, avance = false;
    const mettre = c => { if (!reste) return; son.clic(); avance = false; cases[ici] = neuf || cases[ici].length > 1 || cases[ici] === '0' ? c : cases[ici] + c; neuf = false; maj(); if (cases[ici].length > 1 && ici < 2) { aller(ici + 1); avance = true; } };
    const aller = i => { ici = i; neuf = true; avance = false; maj(); };
    /* Après deux chiffres la case a déjà avancé : un « suivant » tapé par réflexe ne doit pas en sauter une. */
    const passer = () => { if (avance) avance = false; else aller((ici + 1) % 3); };
    const oter = () => { if (!cases[ici] && ici) ici--; cases[ici] = cases[ici].slice(0, -1); neuf = avance = false; maj(); };
    champs.forEach((b, i) => { b.onclick = () => aller(i); });
    const tester = () => {
      if (!reste) return;
      const vide2 = cases.indexOf(''); if (vide2 >= 0) { aller(vide2); mot.textContent = fr('Il manque un nombre.'); return; }
      const t = cases.map(Number);
      if (vues.some(([v]) => v.join() === t.join())) { mot.textContent = fr(`${ditSuite(t)} est déjà dans la liste. Il te reste ${reste} essai${reste > 1 ? 's' : ''}.`); return; }
      const dax = R.vrai(...t); vues.push([t, dax]); liste.append(puce(t, dax)); reste--; annonce(`${ditSuite(t)} : ${dax ? 'Dax' : 'Med'}`); dax ? son.bon() : son.clic();
      cases = ['', '', '']; aller(0); direReste();
    };
    const bTester = h('button', { class: 'btn', onclick: tester }, 'Tester'), bPret = h('button', { class: 'btn doux', onclick: finir }, 'Je suis prêt à ranger');
    const pave = h('div', { class: 'pave-regle' }, [1, 2, 3, 4, 5].map(n => h('button', { class: 'tch', onclick: () => mettre(String(n)) }, String(n))),
      h('button', { class: 'tch', onclick: oter, 'aria-label': 'Effacer' }, icone('efface')),
      [6, 7, 8, 9, 0].map(n => h('button', { class: 'tch', onclick: () => mettre(String(n)) }, String(n))),
      h('button', { class: 'tch', onclick: passer, 'aria-label': 'Nombre suivant' }, icone('fleche')));
    const saisie = h('div', { class: 'saisie-regle' }, h('div', { class: 'cases-regle' }, champs), pave);
    const direReste = () => {
      mot.textContent = fr(reste ? `Il te reste ${reste} essai${reste > 1 ? 's' : ''}.${reste === essais ? ' La flèche passe au nombre suivant.' : ''}` : 'Plus d’essais. Relis la liste, puis range les 6 suites.');
      if (!reste) { saisie.remove(); bTester.remove(); bPret.textContent = 'Ranger les 6 suites'; bPret.className = 'btn'; bPret.focus({ preventScroll: true }); }
    };
    vider(p.zone, h('div', { class: 'regle-jeu' }, h('p', { class: 'info' }, fr('Ce qui n’est pas Dax est Med. Propose trois nombres de 0 à 99.')), liste, saisie, mot, h('div', { class: 'barre' }, bTester, bPret)));
    p.touches = e => {
      const c = chiffre(e), surPave = pave.contains(e.target) || champs.includes(e.target), surBouton = e.target?.closest?.('button') && !surPave;
      if (c) { e.preventDefault(); mettre(c); }
      else if (e.key === 'Backspace') { e.preventDefault(); oter(); }
      else if ([' ', ',', ';', 'ArrowRight'].includes(e.key) && !surBouton) { e.preventDefault(); passer(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); aller((ici + 2) % 3); }
      else if (e.key === 'Enter' && !surBouton && reste) { e.preventDefault(); cases[2] || ici === 2 ? tester() : aller(ici + 1); }
    };
    maj(); direReste(); p.jauger(TEMPS_CHERCHER);
    const annuler = p.minuteur(TEMPS_CHERCHER, finir);
  });
}
/* Les six suites à ranger. Renvoie les réponses : true (Dax), false (Med) ou null (sans réponse, au bout du temps). */
function classerRegle(p, suites, bons, vues) {
  p.consigne('Dax ou Med ?'); p.solution = { suites, bons };
  return p.joueur(ok => {
    const rep = suites.map(() => null); let fini = false;
    const finir = () => { if (fini) return; fini = true; annuler(); p.jaugeEl.className = 'jauge'; ok(rep); };
    const bValider = h('button', { class: 'btn', onclick: finir, disabled: true }, 'Valider');
    const rangees = suites.map((t, i) => {
      const bs = [true, false].map(d => h('button', { class: 'choix ' + (d ? 'dax' : 'med'), 'aria-pressed': 'false', 'aria-label': `${ditSuite(t)} : ${d ? 'Dax' : 'Med'}`, onclick: () => dire(i, d) }, d ? 'Dax' : 'Med'));
      return h('li', {}, h('span', {}, ditSuite(t)), bs);
    });
    const dire = (i, d) => { rep[i] = d; son.clic(); rangees[i].querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String((k === 0) === d))); bValider.disabled = rep.includes(null); };
    vider(p.zone, h('div', { class: 'regle-jeu' }, listeSecrete(vues), h('ol', { class: 'ranger' }, rangees), h('p', { class: 'info' }, fr(BAREME_REGLE)), h('div', { class: 'barre' }, bValider)));
    p.touches = e => {
      const c = chiffre(e), i = rep.indexOf(null);
      if ((c === '1' || c === '2') && i >= 0) { e.preventDefault(); dire(i, c === '1'); }
      else if (e.key === 'Enter' && !e.target?.closest?.('button') && !rep.includes(null)) { e.preventDefault(); finir(); }
    };
    p.jauger(TEMPS_CLASSER);
    const annuler = p.minuteur(TEMPS_CLASSER, finir);
  });
}
async function jeuRegle(p, n) {
  const [de, a, essais] = PLAN_REGLE[n], scores = [], debut = horloge(); let justes = 0; p.manches(2);
  for (let m = 0; m < 2 && (!m || tempsJoue(p, debut) < DEUXIEME_REGLE); m++) {
    /* Les règles des dernières parties (S.regles) ne reviennent pas tant qu'il en reste d'autres à ce niveau. */
    const choix = REGLES_SECRETES.slice(de, a), neuves = choix.filter(r => !S.regles?.includes(r.texte));
    const R = p.inedit(() => pioche(neuves.length ? neuves : choix), r => ['regle ' + r.texte, 'depart ' + r.depart]);
    S.regles = [R.texte, ...(S.regles || []).filter(t => t !== R.texte)].slice(0, 12); sauver();
    const vues = await chercherRegle(p, R, essais), suites = suitesSecretes(R, vues.map(([t]) => t.join())), bons = suites.map(t => R.vrai(...t));
    const rep = await classerRegle(p, suites, bons, vues), k = rep.filter((r, i) => r === bons[i]).length, sc = POINTS_REGLE[k];
    scores.push(sc); justes += k; p.manche(sc);
    p.consigne('Et la règle ?'); vider(p.zone, listeSecrete(vues));
    await expliquer(p, 'Quelle règle as-tu trouvée ? Dis-la avec tes mots.', R.texte);
    sc >= 70 ? son.bon() : son.faux(); p.consigne(`${k} sur 6 : ${sc} points`);
    vider(p.zone, h('div', { class: 'regle-jeu' }, h('p', { class: 'vraie' }, h('b', {}, 'La règle : '), R.texte),
      h('ol', { class: 'ranger corrige' }, suites.map((t, i) => h('li', { class: rep[i] === bons[i] ? 'juste' : 'faux' }, h('span', {}, ditSuite(t)), h('b', {}, bons[i] ? 'Dax' : 'Med'),
        h('small', {}, rep[i] === bons[i] ? 'bien rangée' : rep[i] === null ? 'sans réponse' : `tu as dit ${rep[i] ? 'Dax' : 'Med'}`))))));
    await p.continuer();
  }
  return { score: moyenne(scores), detail: `${justes} suites bien rangées sur ${scores.length * 6}`, tech: scores.some(s => s < 95) ? 'lesdeux' : undefined, poids: scores.length < 2 ? .6 : 1 };
}

/* --- l'œil du peintre : reconnaître la manière d'un peintre sur des tableaux jamais vus ---
   S.peintre = { vus : tableaux de test déjà montrés, p : { peintre : { b : palier, j : date de retour } } }.
   PLAN_PEINTRE, par niveau : [peintres, ouverts à ce niveau, paires proches, tableaux montrés par peintre, temps d'un tableau, questions]. */
const PLAN_PEINTRE = [, [3, 3, 0, 3, 5000, 6], [3, 4, 0, 3, 4600, 6], [4, 5, 0, 3, 4600, 6], [4, 6, 0, 3, 4200, 6], [4, 6, 1, 3, 4200, 7],
  [5, 6, 1, 3, 3800, 7], [5, 7, 2, 3, 3800, 8], [5, 8, 2, 3, 3400, 8], [6, 8, 2, 3, 3400, 8], [6, 8, 3, 2, 3200, 8],
  [6, 8, 3, 2, 2800, 8], [7, 8, 3, 2, 2800, 8], [7, 8, 3, 2, 2400, 8], [8, 8, 4, 2, 2400, 8], [8, 8, 4, 2, 2000, 8]];
/* Ordre d'arrivée : les trois premiers ne se ressemblent pas du tout. */
const ORDRE_PEINTRES = ['vermeer', 'vangogh', 'turner', 'friedrich', 'monet', 'cezanne', 'hooch', 'sisley'];
const TEMPS_CORRIGE_PEINTRE = 8000, BUDGET_PEINTRE = 150000, ATTENTE_IMAGES = 10000;
const suiviPeintres = () => { const s = S.peintre ||= {}; s.vus ||= []; s.p ||= {}; return s; };
/* Un peintre bien reconnu (deux réussites) dont le retour n'est pas encore venu. */
const peintreConnu = (s, k, auj) => s.p[k]?.b >= 2 && s.p[k].j > auj;
/* D'abord ceux dont la date de retour est passée, puis les nouveaux, puis ceux qui reviendront le plus tôt. */
function choisirPeintres(n, auj = cleJour()) {
  const [k, ouverts, paires] = PLAN_PEINTRE[n], s = suiviPeintres(), pool = ORDRE_PEINTRES.slice(0, ouverts);
  const rang = x => { const a = s.p[x]; return a && a.j <= auj ? [0, a.j] : !a ? [1, ''] : [2, a.j]; };
  const tri = melange(pool).sort((a, b) => { const [i, x] = rang(a), [j, y] = rang(b); return i - j || x.localeCompare(y); });
  const pris = [], libre = x => !pris.includes(x), partenaire = x => PEINTRES[x].proche;
  let n2 = 0;
  for (const x of tri) if (n2 < paires && pris.length + 2 <= k && libre(x) && pool.includes(partenaire(x)) && libre(partenaire(x))) { pris.push(x, partenaire(x)); n2++; }
  for (const x of tri) if (pris.length < k && libre(x) && !pris.includes(partenaire(x))) pris.push(x);
  for (const x of tri) if (pris.length < k && libre(x)) pris.push(x);
  return ORDRE_PEINTRES.filter(x => pris.includes(x));
}
/* Mélange sans jamais deux fois le même peintre à la suite : on sert celui à qui il en reste le plus. */
function entremeler(comptes) {
  const reste = { ...comptes }, out = [];
  for (;;) {
    const l = melange(Object.keys(reste).filter(k => reste[k] > 0)).sort((a, b) => reste[b] - reste[a]);
    if (!l.length) return out;
    const x = l.find(k => k !== out.at(-1)) || l[0]; out.push(x); reste[x]--;
  }
}
const toilesDe = (k, role) => PEINTRES[k].toiles.filter(t => t[1] === role).map(([id, , titre]) => ({ id, titre, peintre: k }));
/* Répartit les questions : d'abord sur les peintres qui ont encore des tableaux jamais vus, sans qu'un seul les prenne toutes. */
function questionsPeintre(peintres, q, s = suiviPeintres()) {
  const neufs = Object.fromEntries(peintres.map(k => [k, melange(toilesDe(k, 'T').filter(t => !s.vus.includes(t.id)))]));
  const vieux = Object.fromEntries(peintres.map(k => [k, toilesDe(k, 'T').filter(t => s.vus.includes(t.id)).sort((a, b) => s.vus.indexOf(a.id) - s.vus.indexOf(b.id))]));
  const comptes = Object.fromEntries(peintres.map(k => [k, 0])), max = Math.ceil(q / peintres.length) + 1;
  for (let i = 0; i < q; i++) {
    const reste = melange(peintres).filter(k => comptes[k] < max && comptes[k] < neufs[k].length + vieux[k].length).sort((a, b) => comptes[a] - comptes[b]);
    const k = reste.find(x => comptes[x] < neufs[x].length) || reste[0];
    if (k) comptes[k]++;
  }
  const files = Object.fromEntries(peintres.map(k => [k, [...neufs[k], ...vieux[k].map(t => ({ ...t, revu: true }))]]));
  return entremeler(comptes).map(k => files[k].shift());
}
/* Une image qui ne se charge pas est écartée : la partie continue sans elle. */
async function chargerToiles(p, toiles) {
  vider(p.zone, h('p', { class: 'info chargement-peintre' }, 'Je sors les tableaux…'));
  const imgs = toiles.map(t => { t.img = new Image(); return t.img; });
  await new Promise(r => {
    let n = imgs.length; const fin = () => { annuler(); if (p.vivante) r(); }, annuler = p.minuteur(ATTENTE_IMAGES, fin);
    toiles.forEach(t => { t.img.onload = t.img.onerror = () => { if (!--n) fin(); }; t.img.src = `tableaux/${t.id}.webp`; });
  });
  return toiles.filter(t => t.img.complete && t.img.naturalWidth);
}
const cadreToile = (t, alt) => { t.img.alt = alt; return h('div', { class: 'cadre-toile' }, t.img); };
async function jeuPeintre(p, n) {
  const auj = cleJour(), debut = horloge(), s = suiviPeintres(), [, , , ex, temps, q] = PLAN_PEINTRE[n], peintres = choisirPeintres(n, auj);
  const parPeintre = Object.fromEntries(peintres.map(k => [k, peintreConnu(s, k, auj) ? 1 : ex]));
  const files = Object.fromEntries(peintres.map(k => [k, melange(toilesDe(k, 'A'))]));
  const lecons = entremeler(parPeintre).map(k => files[k].shift()), essais = questionsPeintre(peintres, q, s);
  const pretes = new Set(await chargerToiles(p, [...lecons, ...essais]));

  p.manches(0); p.solution = null;
  const aVoir = lecons.filter(t => pretes.has(t));
  for (const [i, t] of aVoir.entries()) {
    const nom = PEINTRES[t.peintre].nom;
    p.consigne(`Retiens sa manière : tableau ${i + 1} sur ${aVoir.length}.`);
    vider(p.zone, cadreToile(t, `Tableau ${deNom(nom)}`), h('p', { class: 'nom-peintre' }, nom));
    const suite = p.observer(temps, i < aVoir.length - 1 ? 'Suivant' : 'Place au test');
    p.zone.querySelector('.btn')?.focus({ preventScroll: true });
    await suite;
  }

  const aTester = essais.filter(t => pretes.has(t)), scores = [], neufs = [], par = {};
  p.manches(aTester.length);
  for (const [i, t] of aTester.entries()) {
    if (i >= 4 && tempsJoue(p, debut) > BUDGET_PEINTRE) break;
    p.inedit(() => t, x => [x.id]);
    const P = PEINTRES[t.peintre], bon = P.nom;
    /* Quatre noms au plus, parmi les peintres montrés ; celui avec qui on le confond en fait partie. */
    const autres = melange(peintres.filter(k => k !== t.peintre)).sort((a, b) => (b === P.proche) - (a === P.proche)).slice(0, 3);
    const noms = ORDRE_PEINTRES.filter(k => k === t.peintre || autres.includes(k)).map(k => PEINTRES[k].nom);
    p.solution = bon;
    p.consigne('Qui a peint ce tableau ?');
    vider(p.zone, cadreToile(t, 'Tableau à attribuer'));
    if (!t.revu) { s.vus.push(t.id); sauver(); }
    const rep = await p.choix(noms, bon, x => x, 'toiles'), juste = rep === bon;
    scores.push(juste ? 100 : 0); (par[t.peintre] ||= []).push(juste); if (!t.revu) neufs.push(juste);
    p.manche(juste ? 100 : 0); juste ? son.bon() : son.faux();
    const texte = juste ? `Oui, ${bon}.` : `C’était ${bon}, pas ${rep}.`;
    t.img.alt = `${t.titre}, ${bon}`; annonce(`${texte} ${P.vue}`);
    p.zone.querySelector('.choixs').remove();
    p.zone.append(h('div', { class: 'corrige-toile' }, h('p', { class: 'verdict ' + (juste ? 'ok' : 'non') }, texte), h('p', { class: 'vue' }, P.vue)));
    const suite = p.observer(TEMPS_CORRIGE_PEINTRE, i < aTester.length - 1 ? 'Tableau suivant' : 'Terminer');
    p.zone.querySelector('.btn')?.focus({ preventScroll: true });
    await suite;
  }

  /* Les peintres reviennent comme les mots du Carnet : de plus en plus tard tant qu'on les reconnaît. */
  for (const k of peintres) {
    const a = s.p[k], l = par[k];
    if (!l) { if (!a) s.p[k] = { b: 0, j: decale(auj, PALIERS[0]) }; continue; }
    const tout = l.every(Boolean);
    if (tout && a && a.j > auj) continue;
    const b = !tout || !a ? 0 : Math.min(a.b + 1, PALIERS.length - 1);
    s.p[k] = { b, j: decale(auj, PALIERS[b]) };
  }
  sauver();
  if (!scores.length) return { score: CIBLE, detail: 'Les tableaux n’ont pas pu se charger : ton niveau ne change pas' };
  const justes = scores.filter(x => x).length, deja = scores.length - neufs.length, k = neufs.filter(Boolean).length;
  const detail = !deja ? `${justes} tableaux jamais vus bien attribués sur ${scores.length}`
    : neufs.length ? `${justes} sur ${scores.length}. Jamais vus : ${k} sur ${neufs.length} ; les autres, déjà vus, restent hors de la courbe`
      : `${justes} sur ${scores.length}, tous déjà vus : plus de tableau nouveau pour ces peintres, rien ne s’ajoute à la courbe`;
  return { score: moyenne(scores), detail, m: neufs.length ? Math.round(k / neufs.length * 100) : null, tech: justes < scores.length ? 'maniere' : undefined };
}

/* ================= CATALOGUE ================= */
const DOMAINES = { memoire: ['Mémoire', C.bleu, 'rond'], vitesse: ['Vitesse', '#7443c9', 'etoile'], calcul: ['Calcul', '#d23a26', 'triangle'], logique: ['Logique', '#0b7f48', 'carre'] };
/* unite : [ce que mesure la courbe, sens du progrès (1 = plus haut, -1 = plus bas), unité].
   Les jeux de logique n'en ont pas : leur progrès se lit dans le niveau atteint. */
const JEUX = {
  chemin: { nom: 'Le chemin', d: 'memoire', f: 'goutte', c: C.cyan, unite: ['Plus long chemin réussi', 1, 'cases'], regle: 'Un chemin s’allume case après case. Refais-le dans le même ordre.', points: 'Chemin exact : 100 points, sinon 45 au plus.', jouer: jeuChemin },
  chiffres: { nom: 'Aller-retour', d: 'memoire', f: 'lune', c: C.violet, unite: ['Plus longue suite retenue', 1, 'chiffres'], regle: 'Des chiffres défilent. Redonne-les dans l’ordre, puis à l’envers une fois sur deux.', points: 'Suite exacte : 100 points, sinon 45 au plus.', jouer: jeuChiffres },
  palais: { nom: 'Le palais', d: 'memoire', f: 'fleur', c: C.orange, unite: ['Objets retrouvés', 1, 'objets'], regle: 'Fais le tour d’une maison et dépose un objet dans chaque lieu. Refais ensuite le tour pour les retrouver.', points: n => `Écrit seul : 100 points. Reconnu parmi des choix : 50. Au plus ${Math.round(tempsLieu(n) / 1000)} secondes par lieu.`, jouer: jeuPalais },
  visages: { nom: 'Les présentations', d: 'memoire', f: 'rond', c: C.bleu, unite: ['Personnes à retenir', 1, 'visages'], regle: 'On te présente plusieurs personnes. Retrouve ensuite le prénom de chacune.', points: n => `Prénom écrit seul : 100 points, reconnu : 50.${PLAN_VISAGES[n][1] ? ' On te demandera aussi des passions.' : ''} ${Math.round(PLAN_VISAGES[n][0] * PLAN_VISAGES[n][2])} secondes pour tout retenir.`, jouer: jeuVisages },
  deja: { nom: 'Déjà vu', d: 'memoire', f: 'coeur', c: C.rose, unite: ['Écart maîtrisé', 1, 'tours'], regle: 'Des gommettes défilent. Repère celles qui reviennent après un nombre précis de tours.', points: 'Un oubli retire 17 points, une fausse alerte 11.', jouer: jeuDeja },
  carnet: { nom: 'Le carnet', d: 'memoire', f: 'etoile', c: C.vert, unite: ['Mots retrouvés après un jour ou plus', 1, 'mots'], regle: 'Apprends quelques mots d’espagnol. Ils reviendront dans tes prochaines séances, de plus en plus espacés.', points: n => `Seul le premier essai de chaque mot compte. ${Math.round(tempsMot(n) / 1000)} secondes par mot nouveau.`, jouer: jeuCarnet },
  peintre: { nom: 'L’œil du peintre', d: 'memoire', f: 'coeur', c: C.cyan, unite: ['Tableaux jamais vus bien attribués', 1, '%'], regle: 'Des tableaux de plusieurs peintres défilent avec leur nom. Retrouve ensuite qui a peint d’autres tableaux.', points: n => `Chaque tableau bien attribué compte pareil. ${String(PLAN_PEINTRE[n][4] / 1000).replace('.', ',')} secondes au plus pour chaque exemple.`, jouer: jeuPeintre },
  memo: { nom: 'L’atelier de mémoire', d: 'memoire', f: 'carre', c: C.jaune, unite: ['Techniques déjà réussies', 1, 'techniques'], regle: 'Apprends une technique de mémorisation sur un exemple, puis sers-t’en seul.', points: 'Essai guidé : 20 points. Détour : 20. Rappel seul : 60. Un choix juste après un oubli vaut la moitié.', jouer: (...a) => jeuMemo(...a) },
  coup: { nom: 'Coup d’œil', d: 'vitesse', f: 'etoile', c: C.jaune, unite: ['Temps d’affichage le plus court', -1, 'ms'], regle: 'Une image apparaît en un éclair. Dis ce qu’il y avait au centre, et où était l’étoile.', jouer: jeuCoup },
  sprint: { nom: 'Le sprint', d: 'calcul', f: 'triangle', c: C.rouge, unite: ['Réponses justes en une minute', 1, 'réponses'], regle: 'Une minute de calcul mental. Enchaîne le plus de réponses justes possible.', jouer: jeuSprint },
  jongleur: { nom: 'Le jongleur', d: 'calcul', f: 'rond', c: C.orange, unite: ['Lettres retenues en calculant', 1, 'lettres'], regle: 'Vérifie un calcul, retiens une lettre, et recommence. À la fin, redonne toutes les lettres dans l’ordre.', points: 'Série sans faute : 100 points, sinon 45 au plus. Les calculs comptent aussi.', jouer: jeuJongleur },
  atelier: { nom: 'L’atelier de calcul', d: 'calcul', f: 'fleur', c: C.bleu, unite: ['Techniques déjà réussies', 1, 'techniques'], regle: 'Apprends une technique de calcul mental sur un exemple, puis sers-t’en au bon moment.', jouer: jeuAtelier },
  suite: { nom: 'Et ensuite ?', d: 'logique', f: 'goutte', c: C.vert, regle: 'Une suite de nombres, de lettres ou de gommettes suit une règle. Trouve ce qui vient après. De 3 à 6 suites, selon ton rythme.', jouer: jeuSuite },
  matrice: { nom: 'La matrice', d: 'logique', f: 'carre', c: C.violet, regle: 'Forme, couleur, nombre : chacun suit sa propre règle dans la grille. Trouve la case manquante. De 3 à 5 grilles, selon ton rythme.', jouer: jeuMatrice },
  pliage: { nom: 'Le pliage', d: 'logique', f: 'triangle', c: C.cyan, regle: 'Une feuille est pliée puis percée, ou une figure est tournée : retrouve le bon résultat parmi quatre. De 3 à 5 manches, selon ton rythme.', points: '30 secondes par manche.', jouer: jeuPliage },
  voisins: { nom: 'Les voisins', d: 'logique', f: 'coeur', c: C.rouge, regle: 'Lis les indices et trouve qui habite dans quelle maison. Touche un indice pour le barrer.', jouer: jeuVoisins },
  chances: { nom: 'Les chances', d: 'logique', f: 'lune', c: C.orange, regle: 'Une alarme sonne : faut-il y croire ? Compte les cas pour trouver la vraie chance. De 2 à 4 situations, selon ton rythme.', points: 'Bonne réponse : 100 points, moins 15 par nombre mal compté. Sinon, 30 au plus.', jouer: jeuChances },
  baratin: { nom: 'Le baratin', d: 'logique', f: 'triangle', c: C.rose, regle: 'Ce message est-il honnête ? Sinon, quel procédé essaie de t’avoir ? De 6 à 8 messages.', points: 'Soupçonner les honnêtes ou croire le baratin : jusqu’à 75 points de moins chacun. Mal le nommer : jusqu’à 20.', jouer: jeuBaratin },
  regle: { nom: 'La règle secrète', d: 'logique', f: 'fleur', c: C.jaune, regle: 'Une règle cachée range les suites de 3 nombres en Dax ou Med. Teste des suites, puis range-en 6 nouvelles.', points: n => `Par règle : ${PLAN_REGLE[n][2]} essais en ${TEMPS_CHERCHER / 1000} s, puis ${TEMPS_CLASSER / 1000} s pour ranger. ${BAREME_REGLE}`, jouer: jeuRegle },
};
const parDomaine = d => Object.keys(JEUX).filter(k => JEUX[k].d === d);

/* Programme du jour, fixe pour une date : l'atelier du jour d'abord, puis deux jeux.
   L'atelier alterne mémoire et calcul ; l'autre domaine fournit alors un jeu, et la logique le dernier.
   Les jeux de logique reviennent en huit jours au plus, ceux de vitesse et de calcul en six, ceux de mémoire en quatorze. */
/* L'ordre des sept jeux de logique, semaine après semaine, sur douze semaines. D'une semaine à la suivante, un jeu avance
   ou recule d'un jour au plus : il revient en 6 à 8 jours, et les autres jeux ne tombent pas toujours avec le même.
   Les voisins, longs, ne tombent jamais avec Le jongleur, Le chemin ni L’œil du peintre : la séance d'un joueur lent dépassait dix minutes. */
const ORDRE_LOGIQUE = ['0325614', '3025641', '3052641', '0352614', '0325164', '0231546', '2013456', '2104365', '2104365', '2013456', '0231546', '0235164'];
function programme(cle) {
  const j = numeroJour(cle), M = ['deja', 'carnet', 'chemin', 'visages', 'palais', 'chiffres', 'peintre'], V = ['coup', 'sprint', 'jongleur'], L = ['suite', 'chances', 'voisins', 'matrice', 'pliage', 'regle', 'baratin'];
  const k = Math.floor(j / 2), l = L[ORDRE_LOGIQUE[Math.floor(j / 7) % ORDRE_LOGIQUE.length][j % 7]];
  return j % 2 ? ['atelier', M[k % 7], l] : ['memo', V[k % 3], l];
}

/* ================= CE QUE DIT LA SCIENCE =================
   n : 3 = preuves solides, 2 = correctes, 1 = limitées. Résumés des études relus le 27/12/2026. */
const PREUVES = { 3: 'Preuves solides', 2: 'Preuves correctes', 1: 'Preuves limitées' };
const REF = {
  simons: ['Simons et al., 2016', '10.1177/1529100616661983'], roediger: ['Roediger et Karpicke, 2006', '10.1111/j.1467-9280.2006.01693.x'], cepeda: ['Cepeda et al., 2006', '10.1037/0033-2909.132.3.354'],
  edwards: ['Edwards et al., 2018', '10.1016/j.neubiorev.2017.11.004'], coe: ['Coe et al., 2026', '10.1002/trc2.70197'], rebok: ['Étude ACTIVE, 2014', '10.1111/jgs.12607'], dresler: ['Dresler et al., 2017', '10.1016/j.neuron.2017.02.003'],
  soveri: ['Soveri et al., 2017', '10.3758/s13423-016-1217-0'], harrison: ['Harrison et al., 2013', '10.1177/0956797613492984'], maddox: ['Maddox et al., 2022', '10.1080/13825585.2020.1846676'], cortes: ['Cortes et al., 2023', '10.3389/fpsyg.2023.1150210'],
  knoll: ['Knoll et al., 2016', '10.1177/0956797616671327'], kessels: ['Kessels et al., 2000', '10.1207/S15324826AN0704_8'], melby: ['Melby-Lervåg et al., 2016', '10.1177/1745691616635612'], uchida: ['Uchida et Kawashima, 2008', '10.1007/s11357-007-9044-x'], cai: ['Cai et al., 2022', '10.1162/jocn_a_01897'], szk: ['Szkudlarek et al., 2021', '10.1016/j.cognition.2020.104521'],
  karpicke: ['Karpicke et Roediger, 2008', '10.1126/science.1152408'], cepeda2: ['Cepeda et al., 2008', '10.1111/j.1467-9280.2008.02209.x'], rowland: ['Rowland, 2014', '10.1037/a0037559'], bisra: ['Bisra et al., 2018', '10.1007/s10648-018-9434-x'], delazer: ['Delazer et al., 2003', '10.1016/j.cogbrainres.2003.09.005'],
  barbieri: ['Barbieri et al., 2023', '10.1007/s10648-023-09745-1'], caviola: ['Caviola et al., 2016', '10.1016/j.actpsy.2016.10.005'], nemeth: ['Nemeth et al., 2019', '10.3389/fpsyg.2019.00086'],
  sedlmeier: ['Sedlmeier et Gigerenzer, 2001', '10.1037/0096-3445.130.3.380'], mcdowell: ['McDowell et Jacobs, 2017', '10.1037/bul0000126'],
  uttal: ['Uttal et al., 2013', '10.1037/a0028446'], wright: ['Wright et al., 2008', '10.3758/pbr.15.4.763'],
  gale: ['Gale et Ball, 2006', '10.1080/02724980543000051'], tweney: ['Tweney et al., 1980', '10.1080/00335558008248237'], morewedge: ['Morewedge et al., 2015', '10.1177/2372732215600886'],
  roozenbeek: ['Roozenbeek et al., 2022', '10.1126/sciadv.abo6254'], simchon: ['Simchon et al., 2025', '10.1016/j.copsyc.2025.102194'], modirrousta: ['Modirrousta-Galian et Higham, 2023', '10.1037/xge0001395'],
  brunmair: ['Brunmair et Richter, 2019', '10.1037/bul0000209'], kornell: ['Kornell et Bjork, 2008', '10.1111/j.1467-9280.2008.02127.x'],
  woods: ['Woods et al., 2011', '10.1080/13803395.2010.493149'], wilson: ['Wilson et al., 2019', '10.1038/s41467-019-12552-4'],
};
/* nom : la méthode, telle que les chercheurs l'appellent. court : affiché avant de jouer. texte : page Science. */
const SCIENCE = {
  message: { n: 3, nom: 'Test différé et rappel espacé', texte: 'Se tester aide à retenir bien plus longtemps que relire, et espacer les rappels renforce l’effet. C’est pourquoi le message revient en fin de séance, puis à la séance suivante.', refs: ['roediger', 'cepeda'] },
  coup: { n: 3, nom: 'Vitesse de traitement', court: 'Adapté de l’entraînement à la vitesse visuelle, testé dans 17 essais contrôlés.', texte: 'L’entraînement à la vitesse visuelle a été testé dans 17 essais contrôlés, avec des effets sur la vie quotidienne. Après 20 ans, le groupe qui avait suivi des séances de rappel avait environ 25 % de risque en moins d’être diagnostiqué d’une démence ; sans ces rappels, aucun effet. Participants âgés, et une partie des chercheurs a un intérêt financier dans la méthode.', refs: ['edwards', 'coe'] },
  suite: { n: 3, nom: 'Raisonnement inductif', court: 'Compléter des suites : le cœur de l’entraînement au raisonnement de l’étude ACTIVE, avec un gain encore mesurable dix ans après.', texte: 'Compléter des suites est au cœur de l’entraînement au raisonnement de l’étude ACTIVE. Le gain sur le raisonnement était encore mesurable dix ans après. Participants âgés.', refs: ['rebok'] },
  pliage: { n: 3, nom: 'Entraînement spatial', court: 'Les capacités spatiales progressent avec l’entraînement : méta-analyse de 217 études.', texte: 'Une méta-analyse de 217 études trouve un effet moyen de l’entraînement spatial (0,47), qui s’étend à d’autres tâches spatiales non travaillées. Dans une étude, 21 jours de pratique du pliage mental ou de la rotation ont aussi fait progresser sur l’autre exercice, mais avec 31 personnes seulement. Attends des progrès sur les tâches spatiales, rien de promis au-delà.', refs: ['uttal', 'wright'] },
  carnet: { n: 3, nom: 'Rappel actif espacé', court: 'Retrouver un mot de mémoire, encore et encore, le fixe bien mieux que le relire : étude parue dans Science en 2008.', texte: 'Pour du vocabulaire étranger, se tester à répétition a eu un grand effet sur le souvenir à long terme, alors que relire un mot déjà su n’en avait aucun. Une autre étude, sur plus de 1 350 personnes, montre l’intérêt d’espacer les révisions. Ce que tu retiens, ce sont ces mots : la mémoire en général n’en devient pas meilleure.', refs: ['karpicke', 'cepeda2'] },
  peintre: { n: 3, nom: 'Exemples mélangés', court: 'Voir les peintres mélangés aide à reconnaître leur manière : méta-analyse de 59 études, avec l’effet le plus fort sur les tableaux.', texte: 'Une méta-analyse de 59 études trouve que mélanger les exemples aide à apprendre des catégories, et surtout avec des tableaux (0,67). Dans l’expérience d’origine, les participants croyaient à tort mieux apprendre quand les tableaux d’un même peintre se suivaient. Limite : tu apprends à reconnaître ces peintres, pas à mieux observer en général. Ce jeu précis n’a pas été testé.', refs: ['brunmair', 'kornell'] },
  chances: { n: 2, nom: 'Raisonnement en fréquences', court: 'Compter des cas au lieu de manier des pourcentages : moins de deux heures d’entraînement ont suffi, avec un effet durable.', texte: 'Deux études ont entraîné des personnes à traduire des pourcentages en nombres de cas. Elles ont mieux appris et mieux retenu qu’avec une formule, et s’en sont servies sur des problèmes nouveaux. Une méta-analyse de 35 articles confirme que ce format aide, même si beaucoup de gens se trompent encore.', refs: ['sedlmeier', 'mcdowell'] },
  atelier: { n: 2, nom: 'Exemples résolus et stratégies', court: 'Étudier un exemple résolu avant de s’exercer aide en mathématiques : effet moyen dans une méta-analyse de 2023.', texte: 'Tu étudies un exemple résolu, tu refais les étapes, puis tu mélanges les techniques. Les exemples résolus ont un effet moyen en mathématiques. Dans un essai auprès de 220 élèves, apprendre des stratégies a surtout aidé les plus jeunes, jusque sur des soustractions non travaillées. Dans un autre, 236 élèves ont appris à choisir leur méthode avec des exercices mélangés. Ces deux essais portent sur des enfants ; la méta-analyse va de l’école primaire à l’université.', refs: ['barbieri', 'caviola', 'nemeth'] },
  memo: { n: 2, nom: 'Apprentissage de techniques de mémoire', court: 'Apprendre des techniques fait progresser la mémoire plus que simplement s’exercer : méta-analyse chez des personnes de 60 ans et plus.', texte: 'Une méta-analyse de 1992 compare les gains de mémoire de personnes de 60 ans et plus : environ deux fois plus grands après l’apprentissage de techniques que sans. Aucune technique ne s’y montrait meilleure que les autres. Tu inventes tes propres images : dans cinq expériences sur des notions de chimie, créer son moyen mnémotechnique aidait plus que lire celui d’un autre. L’enchaînement précis de cet atelier, lui, n’a pas été testé.', refs: ['verhaeghen', 'tullis'] },
  palais: { n: 2, nom: 'Méthode des lieux', court: 'La technique des champions de mémoire. Six semaines d’entraînement ont amélioré la mémoire de débutants.', texte: 'La technique des champions de mémoire. Six semaines d’entraînement chez des débutants ont amélioré la mémoire, avec un effet encore visible quatre mois plus tard.', refs: ['dresler'] },
  deja: { n: 2, nom: 'Tâche n-back', court: 'L’exercice le plus courant dans les études sur la mémoire de travail : 33 essais contrôlés.', texte: 'L’exercice le plus courant dans les études sur la mémoire de travail : 33 essais contrôlés. Le gain est réel sur ce type d’exercice, très faible ailleurs.', refs: ['soveri'] },
  jongleur: { n: 2, nom: 'Empan complexe', court: 'Retenir tout en calculant : cet entraînement améliore la mémoire de travail sur des exercices proches.', texte: 'Calculer en retenant : cet entraînement améliore la mémoire de travail sur des exercices proches, mais pas l’intelligence générale.', refs: ['harrison'] },
  visages: { n: 2, nom: 'Association visage et prénom', court: 'Retrouver un prénom de mémoire, à intervalles espacés, réduit l’oubli.', texte: 'Associer un visage et un prénom sert de test clinique de la mémoire. Espacer les moments où l’on s’oblige à retrouver le prénom réduit l’oubli.', refs: ['maddox'] },
  matrice: { n: 1, nom: 'Raisonnement relationnel', court: 'Ce raisonnement progresse avec l’entraînement, surtout chez les jeunes adultes : étude sur 633 personnes.', texte: 'S’entraîner au raisonnement relationnel fait progresser les adultes sur ce type d’exercice. Une seule étude retenue, sur 633 personnes de 11 à 33 ans.', refs: ['knoll'] },
  voisins: { n: 1, nom: 'Raisonnement déductif', court: 'S’exercer à des problèmes de plus en plus difficiles améliore la déduction : étude sur 301 personnes.', texte: 'Pratiquer des problèmes de déduction de difficulté croissante améliore la déduction. Une seule étude, sur 301 personnes.', refs: ['cortes'] },
  baratin: { n: 2, nom: 'Reconnaître les procédés de manipulation', court: 'Montrer les ficelles aide à les reconnaître. Les chercheurs ne sont pas d’accord sur tout, et ce jeu précis n’a pas été testé.', texte: 'Dans sept études, de courtes vidéos expliquant ces procédés (sauf la généralisation abusive) ont aidé à les reconnaître. Une analyse de 33 expériences trouve qu’après ce genre de préparation, on trie mieux le fiable et le douteux, sans devenir plus méfiant envers tout. Mais une réanalyse de cinq études conclut que deux de ces jeux rendaient surtout plus méfiant envers tout, le vrai comme le faux. Limite : les chercheurs ne sont pas d’accord, et ce jeu précis n’a pas été testé.', refs: ['roozenbeek', 'simchon', 'modirrousta'] },
  regle: { n: 1, nom: 'Chercher deux règles à la fois', court: 'Dans une étude, environ 20 % de réussite avec une règle à trouver, plus de 60 % avec deux : Dax et Med.', texte: 'Pour trouver une règle cachée, environ 20 % des personnes réussissaient quand on leur en demandait une, et plus de 60 % quand on leur demandait deux règles complémentaires. Dans une autre étude, inciter seulement à se contredire n’a pas suffi ; chercher deux règles, si. Un autre jeu, avec des corrections, a réduit des biais de jugement pendant au moins deux mois. Limite : les deux premières études testent une consigne, pas un entraînement, et la troisième un jeu différent.', refs: ['gale', 'tweney', 'morewedge'] },
  chemin: { n: 1, nom: 'Blocs de Corsi', court: 'Un test clinique de la mémoire visuelle, transformé en jeu.', texte: 'Reprend un test utilisé en clinique, les blocs de Corsi. Il mesure bien la mémoire visuelle, mais s’y entraîner améliore surtout ce type d’exercice.', refs: ['kessels', 'melby'] },
  chiffres: { n: 1, nom: 'Empan de chiffres', court: 'Un test classique de la mémoire immédiate, avec une longueur qui s’adapte à toi.', texte: 'Reprend l’empan de chiffres, un test classique de mémoire immédiate. S’y entraîner améliore surtout ce type d’exercice.', refs: ['woods', 'melby'] },
  sprint: { n: 1, nom: 'Calcul mental', court: 'Le calcul quotidien faisait partie d’un essai positif mené auprès de 124 personnes de 70 ans et plus.', texte: 'Un essai sur 124 personnes de 70 ans et plus associe chaque jour calcul simple et lecture, avec des effets positifs. On ne peut pas isoler la part du calcul.', refs: ['uchida'] },
};

/* ================= MESSAGE DU JOUR (rappel différé) ================= */
const RUES = ['rue des Tilleuls', 'rue du Moulin', 'avenue des Peupliers', 'place du Marché', 'rue de la Fontaine', 'quai des Brumes', 'rue des Lavandières', 'place de la Liberté', 'rue du Port', 'avenue Victor Hugo', 'rue de l’Horloge', 'quai des Orfèvres'];
const OBJETS = ['un parapluie', 'une lampe de poche', 'des gâteaux secs', 'un vieux dictionnaire', 'deux chaises pliantes', 'une pelote de laine', 'une corde à sauter', 'un appareil photo', 'une boîte de crayons', 'un jeu de cartes', 'un ballon', 'une couverture', 'des bottes', 'un réchaud'];
const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const COURSES = ['du beurre', 'des citrons', 'du riz', 'des piles', 'du savon', 'des noix', 'du café', 'des œufs', 'du miel', 'des bougies', 'du sel', 'des radis', 'du papier', 'des poires', 'du thym', 'des allumettes', 'de la farine', 'des olives', 'du chocolat', 'des carottes', 'du poivre', 'des serviettes', 'du fromage', 'des lentilles', 'du shampoing', 'des bananes', 'du vinaigre', 'des enveloppes'];
const OCCASIONS = ['le pique-nique', 'la soirée crêpes', 'le voisin', 'la fête du quartier', 'le week-end à la mer', 'le camping', 'l’atelier de Léa', 'le goûter', 'la randonnée', 'le dîner de samedi', 'la cabane', 'l’anniversaire de Tom', 'le barbecue', 'la kermesse', 'le ciné-club', 'le tournoi de cartes', 'le brunch du dimanche', 'la crémaillère', 'la chorale', 'le voyage scolaire'];
/* Dans chaque liste, deux éléments ne partagent aucun mot utile : sinon memeReponse les confondrait. */
const VILLES = ['Nantes', 'Lyon', 'Lille', 'Bordeaux', 'Dijon', 'Annecy', 'Brest', 'Grenoble', 'Toulouse', 'Rouen'];
const TABLES = ['la terrasse', 'la véranda', 'le petit salon', 'la salle du haut', 'le coin cheminée', 'la banquette rouge'];
const RESTOS = ['La Marmite', 'Le Vieux Four', 'Chez Colette', 'La Cigale', 'Les Trois Canards', 'Le Tire-Bouchon'];
const GARER = ['derrière la gare', 'sous le pont', 'au stade', 'près de l’hôpital', 'au cimetière', 'devant la piscine'];
const ANIMAUX = ['un chat', 'une tortue', 'un lapin', 'un perroquet', 'un hamster', 'une chèvre', 'un poisson rouge', 'un furet'];
const GAMELLES = ['sous l’évier', 'dans le placard rouge', 'derrière le rideau', 'dans le garage', 'au congélateur', 'près du radiateur'];
const RELAIS = ['à la boulangerie', 'au tabac', 'à la librairie', 'chez le fleuriste', 'à la pharmacie', 'au pressing', 'à la quincaillerie'];
const VISITES = [['le phare', 'du phare'], ['le moulin', 'du moulin'], ['la grotte', 'de la grotte'], ['le château', 'du château'], ['la brasserie', 'de la brasserie'], ['le jardin botanique', 'du jardin botanique'], ['la mine', 'de la mine']];
const POINTS = ['devant la fontaine', 'à l’arrêt de bus', 'sous le grand chêne', 'près du kiosque', 'au pied de la statue', 'au bord du lac'];
const heure = () => `${rnd(8, 20)} h ${pioche(['05', '10', '15', '20', '25', '35', '40', '45', '50'])}`;
/* Au restaurant, on dîne ou on déjeune. */
const heureRepas = () => heure().replace(/^\d+/, pioche([12, 13, 19, 20, 21]));
/* Le message suit lui aussi le niveau du joueur : 3 ou 4 informations au départ, 8 à la fin. */
/* rep : ce qui permet de reconnaître ce message parmi d'autres, des semaines plus tard. Jamais deux fois le même en cours. */
function creerMessage(j, n = 1) {
  const pris = new Set((S.archives || []).map(a => a.message.rep)); let m, k = 0;
  do m = unMessage(j, n); while (pris.has(m.rep) && k++ < 60);
  return m;
}
function unMessage(j, n) {
  const quatre = (bon, f) => { const o = new Set([bon]); while (o.size < 4) o.add(f()); return melange([...o]); };
  const q = (t, bon, f) => ({ t, bon, o: quatre(bon, f) });
  const code = () => String(rnd(1000, 9999)), voisin = c => { const a = [...c], i = rnd(0, 3); a[i] = String((+a[i] + rnd(1, 9)) % 10); if (a[0] === '0') a[0] = '1'; return a.join(''); };
  /* Sept modèles, un par jour, décalés d'un cran chaque semaine. */
  const nj = numeroJour(j), type = (nj + Math.floor(nj / 7)) % 7, plus = n > 3, max = n > 8;
  if (type === 0) {
    const nom = pioche(PRENOMS.flat()), jr = pioche(JOURS), hr = heure(), num = rnd(2, 98), rue = pioche(RUES), ob = pioche(OBJETS), et = rnd(2, 9), c = code();
    return { n, titre: 'Un rendez-vous', rep: `le rendez-vous avec ${nom}`, lignes: [`${nom} t’attend ${jr} à ${hr}${plus ? ',' : '.'}`, plus && `au ${num}, ${rue}.`, max && `Monte au ${et}e étage, le code est ${c}.`, `N’oublie pas d’apporter ${ob}.`].filter(Boolean),
      q: [{ ...q('Qui t’attend ?', nom, () => pioche(PRENOMS.flat())), cle: true }, q('Quel jour ?', jr, () => pioche(JOURS)), q('À quelle heure ?', hr, heure),
        plus && q('À quel numéro ?', num, () => borne(num + pioche([-20, -10, -2, 2, 10, 20, 9, -9]), 1, 120)), plus && q('Dans quelle rue ?', rue, () => pioche(RUES)),
        max && q('À quel étage ?', `${et}e`, () => `${rnd(2, 9)}e`), max && q('Quel est le code ?', c, () => voisin(c)), q('Que dois-tu apporter ?', ob, () => pioche(OBJETS))].filter(Boolean) };
  }
  if (type === 3) {
    const nom = pioche(PRENOMS.flat()), jr = pioche(JOURS), hr = heureRepas(), pl = pioche(TABLES), nb = rnd(3, 12), re = pioche(RESTOS), prix = rnd(18, 45), pk = pioche(GARER);
    return { n, titre: 'Une table réservée', rep: `la table au nom de ${nom}`, lignes: [`La table est au nom de ${nom}, ${jr} à ${hr}.`, `Demande ${pl}.`, plus && `Vous serez ${nb}, au restaurant ${re}.`, max && `Le menu est à ${prix} €. Gare-toi ${pk}.`].filter(Boolean),
      q: [{ ...q('À quel nom est la table ?', nom, () => pioche(PRENOMS.flat())), cle: true }, q('Quel jour ?', jr, () => pioche(JOURS)), q('À quelle heure ?', hr, heureRepas), q('Quelle place faut-il demander ?', pl, () => pioche(TABLES)),
        plus && q('Combien serez-vous ?', nb, () => rnd(3, 12)), plus && q('Dans quel restaurant ?', re, () => pioche(RESTOS)), max && q('Quel est le prix du menu, en euros ?', prix, () => rnd(18, 45)), max && q('Où faut-il se garer ?', pk, () => pioche(GARER))].filter(Boolean) };
  }
  if (type === 4) {
    const [nom, voisine] = tirer(PRENOMS.flat(), 2), an = pioche(ANIMAUX), li = pioche(GAMELLES), hr = heure(), jr = pioche(JOURS), c = code(), dose = rnd(2, 9);
    return { n, titre: 'Un animal à garder', rep: `l’animal confié par ${nom}`, lignes: [`${nom} te confie ${an}.`, `Son repas est à ${hr}. Sa nourriture est ${li}.`, plus && `Le double des clés est chez ${voisine}. Retour prévu ${jr}.`, max && `Le code de l’immeuble est ${c}. Donne ${dose} cuillerées, pas plus.`].filter(Boolean),
      q: [{ ...q('Qui te confie un animal ?', nom, () => pioche(PRENOMS.flat())), cle: true }, q('Quel animal gardes-tu ?', an, () => pioche(ANIMAUX)), q('À quelle heure est son repas ?', hr, heure), q('Où est sa nourriture ?', li, () => pioche(GAMELLES)),
        plus && q('Chez qui est le double des clés ?', voisine, () => pioche(PRENOMS.flat())), plus && q('Quel jour est prévu le retour ?', jr, () => pioche(JOURS)), max && q('Quel est le code de l’immeuble ?', c, () => voisin(c)), max && q('Combien de cuillerées ?', dose, () => rnd(2, 9))].filter(Boolean) };
  }
  if (type === 5) {
    const li = pioche(RELAIS), jr = pioche(JOURS), ob = pioche(OBJETS), num = rnd(101, 989), nom = pioche(PRENOMS.flat()), vi = pioche(VILLES), prix = rnd(3, 29), hr = heure();
    return { n, titre: 'Un colis à récupérer', rep: `le colis gardé ${li}`, lignes: [`Ton colis t’attend ${li}, jusqu’à ${jr}.`, `Il contient ${ob}. Son numéro est le ${num}.`, plus && `Il vient de ${vi}. Demande ${nom} au comptoir.`, max && `Il reste ${prix} € à payer. Fermeture à ${hr}.`].filter(Boolean),
      q: [{ ...q('Où t’attend le colis ?', li, () => pioche(RELAIS)), cle: true }, q('Jusqu’à quel jour ?', jr, () => pioche(JOURS)), q('Que contient-il ?', ob, () => pioche(OBJETS)), q('Quel est son numéro ?', num, () => borne(num + pioche([-100, -10, -9, -1, 1, 9, 10, 100]), 101, 999)),
        plus && q('De quelle ville vient-il ?', vi, () => pioche(VILLES)), plus && q('Qui faut-il demander ?', nom, () => pioche(PRENOMS.flat())), max && q('Combien reste-t-il à payer, en euros ?', prix, () => rnd(3, 29)), max && q('À quelle heure ferme-t-on ?', hr, heure)].filter(Boolean) };
  }
  if (type === 6) {
    const [vu, du] = pioche(VISITES), jr = pioche(JOURS), hr = heure(), pt = pioche(POINTS), nom = pioche(PRENOMS.flat()), prix = rnd(4, 19), ob = pioche(OBJETS), gr = rnd(2, 15);
    return { n, titre: 'Une visite guidée', rep: `la visite ${du}`, lignes: [`On visite ${vu} ${jr} à ${hr}.`, `Le groupe se retrouve ${pt}.`, plus && `Le guide s’appelle ${nom}. L’entrée coûte ${prix} €.`, max && `Tu es dans le groupe ${gr}. Apporte ${ob}.`].filter(Boolean),
      q: [{ ...q('Que va-t-on visiter ?', vu, () => pioche(VISITES)[0]), cle: true }, q('Quel jour ?', jr, () => pioche(JOURS)), q('À quelle heure ?', hr, heure), q('Où le groupe se retrouve-t-il ?', pt, () => pioche(POINTS)),
        plus && q('Comment s’appelle le guide ?', nom, () => pioche(PRENOMS.flat())), plus && q('Combien coûte l’entrée, en euros ?', prix, () => rnd(4, 19)), max && q('Dans quel groupe es-tu ?', gr, () => rnd(2, 15)), max && q('Que dois-tu apporter ?', ob, () => pioche(OBJETS))].filter(Boolean) };
  }
  if (type === 1) { const t = melange(COURSES), l = t.slice(0, 4 + Math.floor(n / 2)); const oc = pioche(OCCASIONS); return { n, titre: `Les courses pour ${oc}`, rep: `les courses pour ${oc}`, liste: l, choix: melange(t.slice(0, Math.max(10, l.length * 2))), q: [] }; }
  const c = code(), lieux = ['sous le pot bleu', 'derrière l’horloge', 'dans la boîte à thé', 'au fond du tiroir gauche', 'sous le paillasson', 'dans le sac à dos'], li = pioche(lieux), nom = pioche(PRENOMS.flat()), train = heure(), quai = String(rnd(1, 9)), v = VILLES, vi = pioche(v), voit = String(rnd(1, 18)), siege = String(rnd(11, 98));
  return { n, titre: 'Un départ en voyage', rep: `le départ pour ${vi}`, lignes: [plus && `Le code du cadenas est ${c}.`, `La clé est ${li}.`, `Le train pour ${vi} part à ${train}${plus ? `, quai ${quai}` : ''}.`, max && `Ta place : voiture ${voit}, siège ${siege}.`, plus && `Une fois sur place, appelle ${nom}.`].filter(Boolean),
    q: [plus && q('Quel est le code du cadenas ?', c, () => voisin(c)), q('Où est la clé ?', li, () => pioche(lieux)), { ...q('Où va le train ?', vi, () => pioche(v)), cle: true }, q('À quelle heure part-il ?', train, heure),
      plus && q('Sur quel quai ?', quai, () => String(rnd(1, 9))), max && q('Dans quelle voiture ?', voit, () => String(rnd(1, 18))), max && q('Quel est ton siège ?', siege, () => String(rnd(11, 98))), plus && q('Qui faut-il appeler ?', nom, () => pioche(PRENOMS.flat()))].filter(Boolean) };
}
async function memoriserMessage(p, msg, t, surVue) {
  const n = msg.n || 1;
  if (t) { p.consigne('Avant de lire le message'); vider(p.zone, h('div', { class: 'intro avant' }, h('p', { class: 'regle' }, 'Tu auras moins d’une minute pour le retenir. On te le redemandera à la fin de la séance.'), ampoule(t, 'rappel', false, surVue))); await p.continuer('Voir le message'); }
  p.manches(0); p.consigne('Retiens ce message. On te le redemandera à la toute fin.');
  vider(p.zone, h('div', { class: 'message' }, h('h2', {}, msg.titre), msg.liste ? h('ul', {}, msg.liste.map(x => h('li', {}, x))) : msg.lignes.map(l => h('p', {}, l))), msg.garde && h('p', { class: 'info' }, 'Celui-ci reviendra dans une semaine, puis dans un mois.'));
  await p.observer((n < 4 ? 30 : n < 9 ? 45 : n < 12 ? 40 : 30) * 1000, 'C’est retenu');
}
async function rappelerMessage(p, msg) {
  if (msg.liste) {
    const N = msg.liste.length; p.manches(0); p.consigne(citerTous(N, `Quels étaient les ${N} articles de la liste ?`));
    const cites = await citer(p, msg.liste, N + 1), reste = msg.liste.filter(x => !cites.includes(x));
    if (!reste.length) { await p.verdict(true, 'Liste complète, sans aide !', 1500); return { score: 100, detail: `${N} articles retrouvés sur ${N}` }; }
    /* Ce qui manque, on essaie de le reconnaître, pour la moitié des points. */
    p.consigne(`Il en manque ${reste.length}. ${reste.length > 1 ? 'Les reconnais-tu' : 'Le reconnais-tu'} ici ?`); p.solution = reste;
    const offre = melange([...reste, ...tirer(msg.choix.filter(x => !msg.liste.includes(x)), Math.max(4, reste.length))]);
    const pris = new Set(), bOK = h('button', { class: 'btn', disabled: true }, 'Valider'), info = h('p', { class: 'info' }, `0 sur ${reste.length}`);
    const bs = offre.map(x => h('button', { class: 'etiq', 'aria-pressed': 'false', onclick: () => {
      if (pris.has(x)) pris.delete(x); else if (pris.size < reste.length) pris.add(x);
      son.clic(); bs.forEach((b, i) => { const s = pris.has(offre[i]); b.classList.toggle('sel', s); b.setAttribute('aria-pressed', String(s)); });
      info.textContent = `${pris.size} sur ${reste.length}`; bOK.disabled = !pris.size;
    } }, x));
    vider(p.zone, h('div', { class: 'sac large' }, bs), info, bOK);
    await p.joueur(ok => { bOK.onclick = ok; });
    bs.forEach((b, i) => { b.disabled = true; const x = offre[i]; b.classList.remove('sel'); if (reste.includes(x)) b.classList.add(pris.has(x) ? 'ok' : 'manque'); else if (pris.has(x)) b.classList.add('non'); });
    const vus = [...pris].filter(x => reste.includes(x)).length; info.remove(); bOK.remove();
    await p.verdict(vus === reste.length, `${cites.length} trouvé${cites.length > 1 ? 's' : ''} de mémoire, ${vus} reconnu${vus > 1 ? 's' : ''}.${vus < reste.length ? ' Les oubliés sont en pointillés.' : ''}`, vus === reste.length ? 1700 : 0);
    return { score: Math.round((cites.length + vus / 2) / N * 100), detail: `${cites.length} articles retrouvés seul sur ${N}` };
  }
  const scores = []; p.manches(msg.q.length);
  for (const x of msg.q) {
    p.consigne('Souviens-toi du message du début.'); vider(p.zone, enonce(x.t));
    const s = await rappelLibre(p, { bon: x.bon, o: x.o, mieux: 'Exact !' }); scores.push(s); p.manche(s);
  }
  return { score: moyenne(scores), detail: `${scores.filter(s => s === 100).length} détails retrouvés seul sur ${msg.q.length}` };
}

/* Rappel espacé : quelques questions sur un message d'avant, à la séance suivante, puis une semaine et un mois après. */
async function interroger(p, msg, nb, titre, ancien) {
  const scores = [], hors = msg.liste ? msg.choix.filter(x => !msg.liste.includes(x)) : [], cites = [];
  const qs = msg.liste ? tirer(msg.liste, nb) : tirer(msg.q.filter(x => !ancien || !x.cle), nb); p.manches(qs.length);
  for (const x of qs) {
    p.consigne(titre); let s;
    if (msg.liste) {
      /* N'importe quel article de la liste convient, tant qu'il n'a pas déjà été cité. */
      vider(p.zone, enonce(cites.length ? 'Un autre article ?' : 'Un article de la liste ?'));
      const reste = msg.liste.filter(y => !cites.includes(y)), vise = reste.includes(x) ? x : reste[0]; p.solution = vise;
      const r = await p.ecrire(), y = reste.find(z => memeReponse(r, z));
      if (y) { cites.push(y); s = 100; await p.verdict(true, 'Encore là !', 800); }
      else { p.consigne('Lequel était dans la liste ?'); p.zone.lastChild.remove(); const c = await p.choix(melange([vise, ...tirer(hors, 3)]), vise); s = c === vise ? 50 : 0; cites.push(vise); await p.verdict(!!s, s ? 'C’est ça.' : `C’était : ${vise}.`, s ? 800 : 1900); }
    } else { vider(p.zone, enonce(x.t)); s = await rappelLibre(p, { bon: x.bon, o: x.o, mieux: 'Encore là !' }); }
    scores.push(s); p.manche(s);
  }
  return moyenne(scores);
}
async function finSouvenir(p, s, bravo, suite) {
  p.consigne(s === 100 ? 'Rien n’a bougé !' : 'Oublier un peu est normal, et utile.');
  vider(p.zone, h('p', { class: 'regle' }, s === 100 ? bravo : 'C’est l’effort de retrouver qui consolide. Cette étape ne compte pas dans tes points du jour.'));
  await p.continuer(suite); return { score: s };
}
async function rappelerAncien(p, msg, nb = 3) {
  const s = await interroger(p, msg, nb, `Le message de la dernière fois : ${msg.titre.toLowerCase()}`);
  return finSouvenir(p, s, 'Tu l’as gardé d’une séance à l’autre.', 'Continuer');
}
/* Messages gardés longtemps : un tous les quatre jours au plus, revu à 7 puis à 30 jours. */
const REVOIR = [7, 30], ARCHIVES = () => S.archives ||= [];
const messageDu = c => ARCHIVES().find(x => x.du <= c);
const aGarder = c => !S.garde || numeroJour(c) - numeroJour(S.garde) >= 4;
function archiver(c, message) { ARCHIVES().push({ j: c, message, tours: 0, du: decale(c, REVOIR[0]) }); S.garde = c; }
async function rappelerLoin(p, a, c) {
  const nb = numeroJour(c) - numeroJour(a.j), s = await interroger(p, a.message, 2, `Il y a ${nb} jours : ${a.message.rep || a.message.titre}`, true);
  /* Une révision en retard repousse la suivante, sans jamais la coller à celle-ci. */
  if (++a.tours >= REVOIR.length) S.archives = ARCHIVES().filter(x => x !== a);
  else a.du = [decale(a.j, REVOIR[a.tours]), decale(c, 14)].sort()[1];
  sauver(); return finSouvenir(p, s, `Toujours là après ${nb} jours. Bravo !`, 'Continuer');
}
