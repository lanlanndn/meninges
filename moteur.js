'use strict';
/* Outils communs : DOM, hasard, sons, sauvegarde, gommettes, contexte de partie. */

/* Espaces insécables à la française : jamais de « ? » ou de « % » seul en début de ligne. */
const fr = x => typeof x === 'string' ? x.replace(/ ([:;?!%»])/g, '\u00a0$1').replace(/« /g, '«\u00a0') : x;
const propres = t => t.flat(9).filter(x => x != null && x !== false).map(fr);
function h(tag, attrs, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...propres(enfants));
  return e;
}
const vider = (e, ...c) => { e.replaceChildren(...propres(c)); return e; };

/* ---------- hasard ---------- */
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pioche = t => t[rnd(0, t.length - 1)];
const melange = t => { t = [...t]; for (let i = t.length - 1; i > 0; i--) { const j = rnd(0, i); [t[i], t[j]] = [t[j], t[i]]; } return t; };
const tirer = (t, n) => melange(t).slice(0, n);
const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const moyenne = t => t.length ? Math.round(t.reduce((a, b) => a + b, 0) / t.length) : 0;
const nf = new Intl.NumberFormat('fr-FR');
const minutes = ms => { const m = Math.max(1, Math.round(ms / 60000)); return `${m} minute${m > 1 ? 's' : ''}`; };

/* ---------- dates ---------- */
const cleJour = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const depuisCle = c => { const [a, m, j] = c.split('-').map(Number); return new Date(a, m - 1, j, 12); };
const decale = (c, n) => { const d = depuisCle(c); d.setDate(d.getDate() + n); return cleJour(d); };
const numeroJour = c => { const d = depuisCle(c); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };

/* ---------- sauvegarde ---------- */
const CLE = 'meninges.v1';
const VIDE = () => ({ version: 1, son: true, niveaux: {}, jours: {}, hist: [] });
/* Anciennes sauvegardes : la difficulté se choisissait à la main. On repart du niveau 1
   et on met l'ancien historique de côté, ses niveaux ne se comparent pas aux nouveaux. */
function adapter(b) {
  const s = Object.assign(VIDE(), b);
  /* La ligne a été remplacée par L'atelier : les séances déjà programmées suivent. */
  for (const j of Object.values(s.jours)) {
    if (j.prog) j.prog = j.prog.map(x => x === 'ligne' ? 'atelier' : x);
    if (j.scores && 'ligne' in j.scores) { j.scores.atelier = j.scores.ligne; delete j.scores.ligne; }
  }
  delete s.niveaux.ligne;
  if ('difficulte' in s) { delete s.difficulte; s.ancien = s.hist; s.hist = []; s.niveaux = {}; }
  return s;
}
let S = VIDE();
let stockageOK = true;
/* dernierBrut : ce que cet onglet a lu ou écrit en dernier. S'il a changé, un autre onglet a joué entre-temps :
   on relit sa progression (reprendre, dans ecrans.js) au lieu de l'écraser. force : import d'un fichier. */
let dernierBrut = null;
function charger() {
  try { dernierBrut = localStorage.getItem(CLE); const b = JSON.parse(dernierBrut); S = b && b.version === 1 ? adapter(b) : VIDE(); } catch (e) { stockageOK = false; }
}
const autreOngletAEcrit = () => { try { const t = localStorage.getItem(CLE); return t !== null && t !== dernierBrut; } catch (e) { return false; } };
function sauver(force) {
  if (force !== true && autreOngletAEcrit()) return reprendre();
  try { const t = JSON.stringify(S); localStorage.setItem(CLE, t); dernierBrut = t; } catch (e) { stockageOK = false; }
}
charger();
/* Difficulté adaptative, réglée pour viser environ 85 % de réussite. Le niveau est un nombre à virgule :
   il monte au-dessus de 85 points, descend en dessous, d'autant plus que le résultat s'en éloigne. */
const NIVEAU_MAX = 15, CIBLE = 85;
const niveauFin = id => borne(S.niveaux[id] || 1, 1, NIVEAU_MAX);
const niveau = id => Math.floor(niveauFin(id) + 1e-9);
/* À 4,6, six énigmes sur dix sont de niveau 5 et les autres de niveau 4 : pas de marche brutale. */
const nuance = id => { const x = niveauFin(id), b = niveau(id); return Math.min(NIVEAU_MAX, b + (Math.random() < x - b ? 1 : 0)); };
const pasNiveau = score => borne((score - CIBLE) / 10, -2, 1.2);
/* Tant que tout réussit, on ne traîne pas dans les niveaux faciles : une 2e puis une 3e partie d'affilée à 90 points
   ou plus comptent double, puis deux fois et demie. Une partie moins bonne remet le pas normal. */
const PAS_MAX = 3, REUSSI = 90;
function elan(id, score) {
  if (score < REUSSI) return 1;
  let n = 0; for (let i = S.hist.length - 1; i >= 0 && n < 2; i--) if (S.hist[i].id === id) { if (S.hist[i].s < REUSSI) break; n++; }
  return [1, 2, 2.5][n];
}
/* Difficulté pendant la partie : dès `des` bonnes réponses d'affilée, chaque réussite durcit la question suivante ;
   une erreur l'allège. durci() = l'écart moyen avec le niveau du joueur, pour juger la partie à sa vraie difficulté. */
function rythme(id, saut = 1, des = 2) {
  let serie = 0, plus = 0; const ecarts = [];
  return {
    niveau() { ecarts.push(borne(niveauFin(id) + plus, 1, NIVEAU_MAX) - niveauFin(id)); return borne(nuance(id) + plus, 1, NIVEAU_MAX); },
    noter(s) { if (s >= CIBLE) { if (++serie >= des) plus += saut; } else { serie = 0; if (s < 50) plus -= saut; } plus = borne(plus, -2, 4); },
    durci: () => ecarts.length ? ecarts.reduce((a, b) => a + b, 0) / ecarts.length : 0,
  };
}
let dernierPas = 0;
/* poids : moins de 1 quand la note repose sur une seule question. C'est trop peu pour bouger beaucoup, ni pour accélérer. */
function noter(id, score, m, durci = 0, poids = 1) {
  const fin = niveauFin(id), avant = niveau(id);
  S.niveaux[id] = Math.round(borne(fin + borne(pasNiveau(score) * (poids < 1 ? poids : elan(id, score)) + durci, -2, PAS_MAX), 1, NIVEAU_MAX) * 100) / 100; dernierPas = S.niveaux[id] - fin;
  S.hist.push({ j: cleJour(), id, s: score, n: Math.round((fin + durci) * 10) / 10, ...(m == null ? {} : { m }) });
  if (S.hist.length > 12000) S.hist.splice(0, S.hist.length - 12000);
  sauver();
  return niveau(id) - avant;
}
function serie() {
  let c = cleJour(), n = 0;
  if (!S.jours[c]?.fini) c = decale(c, -1);
  while (S.jours[c]?.fini) { n++; c = decale(c, -1); }
  return n;
}

/* ---------- sons ---------- */
let audio;
function note(f, t = 0, d = .12, type = 'triangle', v = .12) {
  if (!S.son) return;
  try {
    audio = audio || new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const o = audio.createOscillator(), g = audio.createGain(), m = audio.currentTime + t;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, m); g.gain.linearRampToValueAtTime(v, m + .01); g.gain.exponentialRampToValueAtTime(.0001, m + d);
    o.connect(g).connect(audio.destination); o.start(m); o.stop(m + d + .02);
  } catch (e) { /* pas de son : le jeu continue */ }
}
const son = {
  clic: () => note(520, 0, .06),
  bon: () => { note(660, 0, .1); note(880, .08, .16); },
  faux: () => { note(220, 0, .16, 'sine', .16); note(185, .1, .2, 'sine', .16); },
  colle: () => { note(180, 0, .07, 'square', .05); note(784, .07, .12); },
  fin: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * .1, .28)),
  ton: i => note([392, 440, 494, 523, 587, 659, 698, 784, 880, 988][i % 10], 0, .2),
};

/* ---------- gommettes ---------- */
const C = { bleu: '#2f55e0', rouge: '#e0402b', vert: '#0f9a58', jaune: '#ffc72c', rose: '#ff8fbd', violet: '#7443c9', orange: '#ff8522', cyan: '#1fb4c9' };
const FORMES = {
  rond: ['un rond', '<circle cx="50" cy="50" r="38"/>', C.rouge],
  carre: ['un carré', '<rect x="15" y="15" width="70" height="70" rx="7"/>', C.bleu],
  triangle: ['un triangle', '<path d="M50 14 88 82H12Z"/>', C.vert],
  etoile: ['une étoile', '<path d="M50 8 62 36 93 39 69.500 59.500 77 90 50 73.500 23 90 30.500 59.500 7 39 38 36Z"/>', C.jaune],
  coeur: ['un cœur', '<path d="M50 87C20 64 10 50 10 34 10 20 20 12 31 12c9 0 16 5 19 13 3-8 10-13 19-13 11 0 21 8 21 22 0 16-10 30-40 53Z"/>', C.rose],
  lune: ['une lune', '<path d="M62 10A41 41 0 1 0 90 68 34 34 0 0 1 62 10Z"/>', C.violet],
  goutte: ['une goutte', '<path d="M50 8C66 32 80 46 80 62A30 30 0 0 1 20 62C20 46 34 32 50 8Z"/>', C.cyan],
  fleur: ['une fleur', '<path d="M50 10a17 17 0 0 1 16.500 21A17 17 0 1 1 73 62.500 17 17 0 1 1 50 79 17 17 0 1 1 27 62.500 17 17 0 1 1 33.500 31 17 17 0 0 1 50 10Z"/>', C.orange],
};
const NOMS_FORMES = Object.keys(FORMES);
/* Masculin et féminin de chaque couleur, pour les lecteurs d'écran. */
const NOM_COULEUR = { [C.bleu]: ['bleu', 'bleue'], [C.rouge]: ['rouge', 'rouge'], [C.vert]: ['vert', 'verte'], [C.jaune]: ['jaune', 'jaune'], [C.rose]: ['rose', 'rose'], [C.violet]: ['violet', 'violette'], [C.orange]: ['orange', 'orange'], [C.cyan]: ['turquoise', 'turquoise'] };
const nomGommette = (forme, couleur) => { const [nom, , c] = FORMES[forme], x = NOM_COULEUR[couleur || c]; return x ? `${nom} ${x[+nom.startsWith('une ')]}` : nom; };
/* La gommette a un liseré blanc prédécoupé, comme sur la planche. */
function gommette(forme, couleur, cls = '') {
  const [, trace, c] = FORMES[forme];
  const e = h('span', { class: 'gom ' + cls, role: 'img', 'aria-label': nomGommette(forme, couleur) });
  e.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="${couleur || c}" stroke="#fff" stroke-width="7" stroke-linejoin="round" paint-order="stroke">${trace}</g></svg>`;
  return e;
}
function empreinte(forme, cls = '') {
  const e = h('span', { class: 'gom vide ' + cls, 'aria-hidden': 'true' });
  e.innerHTML = `<svg viewBox="0 0 100 100"><g fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="7 7" stroke-linejoin="round" stroke-linecap="round">${FORMES[forme][1]}</g></svg>`;
  return e;
}
const ICONES = {
  fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
  pause: '<path d="M8.500 5.500v13M15.500 5.500v13"/>',
  son: '<path d="M4 9.500v5h4l5 4v-13l-5 4zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>',
  muet: '<path d="M4 9.500v5h4l5 4v-13l-5 4zM17 9.500l5 5M22 9.500l-5 5"/>',
  efface: '<path d="M9 5h11v14H9l-6-7zM12 9.500l5 5M17 9.500l-5 5"/>',
  fleche: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  ampoule: '<path d="M9 18h6M10 21.500h4M8.500 14.500a6.500 6.500 0 1 1 7 0c-.6.5-.9 1.300-1 3.500h-5c-.1-2.200-.4-3-1-3.500z"/>',
  annuler: '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H8"/>',
};
const icone = n => { const s = h('span', { class: 'ico', 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICONES[n]}</svg>`; return s; };
/* Sur un clavier français, la rangée du haut donne & é " ' ( sans Maj : on lit alors la position de la touche. */
const chiffre = e => /^\d$/.test(e.key) ? e.key : (/^Digit(\d)$/.exec(e.code || '') || [])[1] || '';
const annonce = t => { document.getElementById('annonce').textContent = t; };

/* ---------- temps de jeu : il s'arrête pendant une pause ---------- */
let tempsPause = 0, debutPause = 0;
const horloge = () => (debutPause || Date.now()) - tempsPause;

/* ---------- contexte d'une partie ----------
   Quitter = tuer le contexte : les attentes ne se résolvent plus, le jeu s'arrête net. */
class Partie {
  constructor(zone, consigne, pions, jauge) {
    Object.assign(this, { zone, consigneEl: consigne, pionsEl: pions, jaugeEl: jauge, vivante: true, engagee: true, touches: null, minuteurs: new Set() });
    this.ecoute = e => { if (this.vivante && !debutPause && this.touches && !e.ctrlKey && !e.metaKey && !e.altKey) this.touches(e); };
    document.addEventListener('keydown', this.ecoute);
  }
  tuer() { this.vivante = false; this.touches = null; document.removeEventListener('keydown', this.ecoute); this.minuteurs.forEach(m => clearTimeout(m.id)); this.minuteurs.clear(); }
  /* Tout ce qui est chronométré passe par ici : jamais setTimeout ni Date.now() dans un jeu, sinon la pause ne les arrête pas.
     Renvoie de quoi annuler. engagee : la quitter ferait perdre quelque chose, on demande donc confirmation. */
  minuteur(ms, f) {
    const m = { reste: ms, f }; this.minuteurs.add(m); if (!debutPause) this.armer(m);
    return () => { clearTimeout(m.id); this.minuteurs.delete(m); };
  }
  armer(m) { m.t = Date.now(); m.id = setTimeout(() => { this.minuteurs.delete(m); if (this.vivante) m.f(); }, m.reste); }
  pauser() { if (debutPause) return; debutPause = Date.now(); this.minuteurs.forEach(m => { clearTimeout(m.id); m.reste = Math.max(0, m.reste - (debutPause - m.t)); }); }
  relancer() { if (!debutPause) return; tempsPause += Date.now() - debutPause; debutPause = 0; if (this.vivante) { this.minuteurs.forEach(m => this.armer(m)); this.coupe?.(); } }
  attendre(ms) { return new Promise(r => this.minuteur(ms, r)); }
  /* Comme attendre, pour ce qu'il faut mémoriser. Renvoie vrai si une pause l'a coupé : le joueur a pu répéter ou noter
     ce qu'il avait vu, il faut alors montrer autre chose. */
  montrer(ms) { return new Promise(r => { const fin = v => { this.coupe = null; r(v); }, annuler = this.minuteur(ms, () => fin(false)); this.coupe = () => { annuler(); fin(true); }; }); }
  /* Promesse résolue par le joueur, ignorée si la partie est quittée. */
  joueur(f) { return new Promise(r => f(v => { if (this.vivante) { this.touches = null; r(v); } })); }
  /* Tirage sans répétition dans une même partie. cles(x) liste ce qui ne doit pas revenir, du plus important
     au moins important : quand le choix manque, on renonce d'abord aux dernières clés. */
  inedit(fab, cles) {
    const vus = this.vus ||= new Set();
    for (let k = 0; ; k++) {
      const x = fab(), c = cles(x), n = c.length - Math.floor(k / 60);
      if (n < 1 || c.slice(0, n).every(y => !vus.has(y))) { c.forEach(y => vus.add(y)); return x; }
    }
  }
  consigne(t) { this.consigneEl.textContent = fr(t); }
  /* Barre de temps en haut de la feuille. */
  jauger(ms) { this.jaugeEl.innerHTML = '<i></i>'; this.jaugeEl.className = 'jauge active'; this.jaugeEl.firstChild.style.animationDuration = ms + 'ms'; }
  manches(n) { vider(this.pionsEl, Array.from({ length: n }, () => h('i'))); this.n = 0; }
  manche(score) { const p = this.pionsEl.children[this.n++]; if (p) p.className = score >= 85 ? 'ok' : score >= 40 ? 'moyen' : 'non'; }
  /* Affichage très bref, calé sur les images de l'écran : setTimeout serait trop imprécis. */
  eclair(ms) { return new Promise(r => { let t0; const f = t => { t0 ??= t; if (t - t0 >= ms - 4) { this.vivante && r(); } else requestAnimationFrame(f); }; requestAnimationFrame(f); }); }
  /* Temps d'observation, avec possibilité de passer plus tôt. */
  observer(ms, bouton) {
    return this.joueur(fini => {
      let clos = false;
      const stop = () => { if (clos) return; clos = true; annuler(); this.jaugeEl.className = 'jauge'; b?.remove(); fini(); };
      this.jauger(ms);
      const annuler = this.minuteur(ms, stop);
      let b = null;
      if (bouton) { b = h('button', { class: 'btn', onclick: stop }, bouton); this.zone.append(b); }
    });
  }
  async verdict(bon, texte, ms) {
    bon ? son.bon() : son.faux();
    const v = h('p', { class: 'verdict ' + (bon ? 'ok' : 'non') }, texte);
    this.zone.append(v); annonce(texte);
    if (ms || bon) await this.attendre(ms || 1000);
    else await this.continuer();
    v.remove();
  }
  continuer(t = 'Continuer') {
    return this.joueur(ok => {
      const b = h('button', { class: 'btn', onclick: () => { b.remove(); ok(); } }, t);
      this.zone.append(b); b.focus({ preventScroll: true });
    });
  }
  /* Choix multiple ; renvoie la valeur choisie après avoir coloré la bonne réponse. */
  choix(options, bonne, rendu = x => String(x), cls = '') {
    return this.joueur(ok => {
      const bs = options.map((o, i) => h('button', { class: 'choix', onclick: () => valider(i) }, rendu(o)));
      const boite = h('div', { class: 'choixs ' + cls }, bs);
      const valider = i => {
        if (boite.classList.contains('fait')) return;
        boite.classList.add('fait');
        bs.forEach((b, k) => { b.disabled = true; if (options[k] === bonne) b.classList.add('ok'); else if (k === i) b.classList.add('non'); });
        ok(options[i]);
      };
      this.touches = e => { const i = Number(chiffre(e)) - 1; if (bs[i]) { /* Sinon le chiffre s'écrit dans la zone de texte qui suit. */ e.preventDefault(); valider(i); } };
      this.zone.append(boite);
    });
  }
  /* Réponse tapée au clavier. Renvoie '' si le joueur préfère passer. */
  ecrire(passer = 'Je ne sais plus', lang = 'fr') {
    return this.joueur(ok => {
      const champ = h('input', { class: 'champ', lang, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Ta réponse' });
      const fin = v => { f.querySelectorAll('button,input').forEach(b => { b.disabled = true; }); ok(v); };
      const f = h('form', { class: 'saisie-mot', onsubmit: e => { e.preventDefault(); if (champ.value.trim()) fin(champ.value.trim()); } }, champ,
        h('div', { class: 'barre' }, h('button', { class: 'btn doux', type: 'button', onclick: () => fin('') }, passer), h('button', { class: 'btn' }, 'Valider')));
      this.zone.append(f); champ.focus({ preventScroll: true });
    });
  }
  /* Pavé numérique, souris et clavier. auto = longueur à laquelle la réponse part seule. */
  saisir(max, auto) {
    return this.joueur(ok => {
      let v = '', envoye = false;
      const ecran = h('output', { class: 'saisie' });
      const maj = () => { ecran.textContent = v || '\u00a0'; ecran.classList.toggle('longue', max > 8); bOK.disabled = !v; };
      const envoyer = () => { if (!v || envoye) return; envoye = true; pave.querySelectorAll('button').forEach(b => { b.disabled = true; }); ok(v); };
      const mettre = c => { if (envoye || v.length >= max) return; v += c; son.clic(); maj(); if (auto && v.length >= auto) envoyer(); };
      const oter = () => { if (envoye) return; v = v.slice(0, -1); maj(); };
      const bOK = h('button', { class: 'tch valide', onclick: envoyer }, 'OK');
      const pave = h('div', { class: 'pave' }, ecran,
        [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => h('button', { class: 'tch', onclick: () => mettre(String(n)) }, String(n))),
        h('button', { class: 'tch', onclick: oter, 'aria-label': 'Effacer' }, icone('efface')),
        h('button', { class: 'tch', onclick: () => mettre('0') }, '0'), bOK);
      this.touches = e => {
        if (chiffre(e)) mettre(chiffre(e));
        else if (e.key === 'Backspace') { e.preventDefault(); oter(); }
        else if (e.key === 'Enter') { e.preventDefault(); envoyer(); }
      };
      maj(); this.zone.append(pave);
    });
  }
}
