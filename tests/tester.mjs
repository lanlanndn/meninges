/* Tests de Méninges, sans rien installer : node tests/tester.mjs
   Il faut Node 22 ou plus et un navigateur de type Chromium (MENINGES_NAVIGATEUR=/chemin pour en imposer un).
   Profil temporaire et adresse à part : la vraie progression n'est jamais touchée. */
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, mkdtempSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..'), lire = f => readFileSync(join(RACINE, f), 'utf8');
let rates = 0; const verif = (ok, nom, detail = '') => { if (!ok) rates++; console.log(`${ok ? 'ok   ' : 'RATÉ '} ${nom}${detail ? ` : ${detail}` : ''}`); };

/* ---------- 1. fichiers ---------- */
const js = readdirSync(RACINE).filter(f => f.endsWith('.js')), charges = [...lire('index.html').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
for (const f of js) try { execFileSync(process.execPath, ['--check', join(RACINE, f)], { stdio: 'pipe' }); } catch (e) { verif(false, `syntaxe de ${f}`, String(e.stderr).split('\n')[0]); }
const ou = {}; for (const f of charges) for (const m of lire(f).matchAll(/^(?:async )?(?:const|let|function|class) (\w+)/gm)) (ou[m[1]] ||= []).push(f);
const doubles = Object.entries(ou).filter(([, l]) => l.length > 1); verif(!doubles.length, 'aucun nom global en double', doubles.join(' ; '));
const cache = lire('sw.js'), oublies = [...charges, 'style.css'].filter(f => !cache.includes(`'${f}'`)); verif(!oublies.length, 'tous les fichiers sont disponibles hors ligne', oublies.join());
const chrono = ['jeux.js', 'atelier.js', 'bilan.js'].filter(f => /Date\.now|setTimeout/.test(lire(f))); verif(!chrono.length, 'les jeux passent par horloge() et p.minuteur()', chrono.join());

/* ---------- navigateur ---------- */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const serveur = createServer((q, r) => { const f = join(RACINE, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(RACINE) || !existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'text/plain' }); r.end(readFileSync(f)); });
await new Promise(r => serveur.listen(0, '127.0.0.1', r)); const URL_JEU = `http://127.0.0.1:${serveur.address().port}/`;
const chemins = (process.env.PATH || '').split(':').flatMap(d => ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable', 'brave', 'brave-browser', 'microsoft-edge'].map(n => join(d, n)));
const binaire = process.env.MENINGES_NAVIGATEUR || [...chemins, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
if (!binaire) { console.error('Aucun navigateur trouvé.'); process.exit(2); }
const profil = mkdtempSync(join(tmpdir(), 'meninges-test-'));
const nav = spawn(binaire, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profil}`, '--no-first-run', '--disable-gpu', '--disable-extensions', '--renderer-process-limit=3', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const adresse = await new Promise((ok, non) => { let t = ''; nav.stderr.on('data', d => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); setTimeout(() => non(new Error('navigateur muet')), 20000).unref(); });
const ws = new WebSocket(adresse); await new Promise(r => { ws.onopen = r; });
let nid = 0; const attente = new Map(), pages = new Map();
const cmd = (method, params = {}, sessionId) => new Promise((ok, non) => { const id = ++nid; attente.set(id, [ok, non]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { const [ok, non] = attente.get(m.id); attente.delete(m.id); return m.error ? non(new Error(m.error.message)) : ok(m.result); }
  const p = pages.get(m.sessionId); if (!p) return;
  if (m.method === 'Runtime.exceptionThrown') p.erreurs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') p.erreurs.push(m.params.args.map(a => a.value).join(' '));
};
const dodo = ms => new Promise(r => setTimeout(r, ms));
async function ouvrir(l = 1366, ht = 768, contexte) {
  const ctx = contexte || (await cmd('Target.createBrowserContext')).browserContextId, { targetId } = await cmd('Target.createTarget', { url: 'about:blank', browserContextId: ctx }), { sessionId: s } = await cmd('Target.attachToTarget', { targetId, flatten: true });
  const p = { ctx, erreurs: [], cmd: (m, a) => cmd(m, a, s) }; pages.set(s, p);
  p.dire = async (f, ...a) => { const r = await Promise.race([p.cmd('Runtime.evaluate', { expression: `(${f})(...${JSON.stringify(a)})`, awaitPromise: true, returnByValue: true, userGesture: true }), dodo(25000).then(() => { throw new Error('bloqué'); })]); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] || r.exceptionDetails.text); return r.result.value; };
  await p.cmd('Runtime.enable'); await p.cmd('Page.enable'); await p.cmd('Network.enable'); await p.cmd('Network.setBypassServiceWorker', { bypass: true });
  await p.cmd('Emulation.setDeviceMetricsOverride', { width: l, height: ht, deviceScaleFactor: 1, mobile: false });
  await p.cmd('Emulation.setFocusEmulationEnabled', { enabled: true });
  p.aller = async () => { await p.cmd('Page.navigate', { url: URL_JEU }); for (let i = 0; i < 100; i++) { await dodo(50); if (await p.dire(() => document.readyState === 'complete' && typeof accueil === 'function' && !!document.querySelector('.accueil')).catch(() => false)) return; } throw new Error('le jeu ne démarre pas'); };
  await p.aller(); return p;
}
const joueur = readFileSync(join(RACINE, 'tests/joueur.js'), 'utf8');
const simule = async (acc, lent, l, ht) => { const p = await ouvrir(l, ht); await p.cmd('Runtime.evaluate', { expression: joueur }); await p.dire((a, b) => simuler(a, b), acc, lent); return p; };

/* ---------- 2. réponses devinables et listes de mots ---------- */
async function contenu() {
  const p = await ouvrir(), r = await p.dire(() => {
    const N = 2500, taux = f => { let k = 0; for (let i = 0; i < N; i++) k += f(); return Math.round(k / N * 100); }, out = [];
    const pire = (nom, fab, regles) => { for (const [quoi, f] of Object.entries(regles)) out.push([nom, quoi, taux(() => { const x = fab(); return f(x) === x.bon; })]); };
    const rang = i => x => [...x.o].sort((a, b) => a - b)[i], central = x => [...x.o].sort((a, b) => x.o.reduce((s, y) => s + Math.abs(y - a), 0) - x.o.reduce((s, y) => s + Math.abs(y - b), 0) || Math.random() - .5)[0];
    const nb = { 'rang 1': rang(0), 'rang 2': rang(1), 'rang 3': rang(2), 'rang 4': rang(3), central };
    for (const n of [1, 5, 8, 15]) {
      pire(`suite de nombres, niveau ${n}`, () => { const [s] = uneSuite(n), bon = s.pop(); return { bon, o: choixSuite(s, bon) }; }, nb);
      pire(`suite de lettres, niveau ${n}`, () => { const x = suiteLettres(n), c = l => l.charCodeAt(0); return { bon: c(x.bon), o: x.o.map(c) }; }, nb);
      const commun = (o, cles) => [...o].map(x => [o.reduce((s, y) => s + cles.filter(k => y[k] === x[k]).length, 0) + Math.random() * .1, x]).sort((a, b) => b[0] - a[0])[0][1];
      pire(`matrice, niveau ${n}`, () => matrice(n), { ressemblance: x => commun(x.o, ['f', 'c', 'k', 'b']) });
      pire(`gommettes, niveau ${n}`, () => { const x = suiteFormes(n); return { bon: x.bon, o: x.options }; }, { ressemblance: x => commun(x.o, ['f', 'c']) });
    }
    for (const n of [1, 2, 3, 5, 9, 13]) {
      const val = t => /%/.test(t) ? parseFloat(t) : t.split(' sur ')[0] / t.split(' sur ')[1], fab = () => chances(n), rg = i => x => [...x.o].sort((a, b) => val(a) - val(b))[i];
      pire(`chances, niveau ${n}`, fab, { 'rang 1': rg(0), 'rang 2': rg(1), 'rang 3': rg(2), 'rang 4': rg(3) });
      if (n < 12) {
        const den = t => +t.split(' sur ')[1], absents = x => { const c = x.o.filter(t => ![x.N, x.A, x.B].includes(den(t))); return c.length ? c : x.o; }, parDen = s => x => { const c = absents(x).sort((a, b) => s * (den(a) - den(b))); return pioche(c.filter(t => den(t) === den(c[0]))); };
        pire(`chances, niveau ${n}`, fab, { 'total absent de l’énoncé': x => pioche(absents(x)), 'plus petit total absent': parDen(1), 'plus grand total absent': parDen(-1) });
      }
    }
    const listes = { CHOSES, OBJETS, COURSES, ACHATS, RUES, VILLES, TABLES, RESTOS, GARER, ANIMAUX, GAMELLES, RELAIS, POINTS, visites: VISITES.map(x => x[0]), prénoms: PRENOMS.flat(), bilan: MOTS_BILAN, moments: MOMENTS.map(x => x[1]), italien: ITALIEN.map(x => x[1]), ...Object.fromEntries(ORDRES.map(o => [o[0], o.slice(1)])) };
    const confus = Object.entries(listes).flatMap(([k, l]) => l.flatMap(a => l.filter(b => a !== b && memeReponse(a, b)).map(b => `${k} : ${a} / ${b}`)));
    const vus = new Set([CHOSES, ACHATS, OBJETS, COURSES, MOTS.map(x => x.f), ITALIEN.map(x => x.slice(1)), LIEUX.map(x => x[0]), ANIMAUX, BETES, GAMELLES, VISITES, POINTS, GARER, RELAIS, CROCHETS, DESSINS, Object.values(EN_MOTS), METIERS, RUES, MOMENTS, EXPOSES, ORDRES, FAITS].flat(4).filter(x => typeof x === 'string').flatMap(motsUtiles));
    const communs = MOTS_BILAN.filter(m => { const x = sansAccent(m); return vus.has(x) || vus.has(x + 's'); });
    return { out, confus, communs, nbBilan: new Set(MOTS_BILAN).size };
  });
  const pires = [...r.out].sort((a, b) => b[2] - a[2]); verif(pires[0][2] <= 45, 'aucune réponse devinable par sa forme (45 % au plus)', pires.filter((x, i) => i < 3 || x[2] > 45).map(x => `${x[0]}, ${x[1]} ${x[2]} %`).join(' ; '));
  verif(!r.confus.length, 'aucun mot pris pour un autre', r.confus.slice(0, 5).join(' ; ')); verif(!r.communs.length && r.nbBilan >= 60, `les ${r.nbBilan} mots du bilan ne servent nulle part ailleurs`, r.communs.join());
}

/* ---------- 3. les jeux, à trois niveaux et sur deux écrans ---------- */
async function jeux(l, ht, nom) {
  const p = await simule(.85, 1, l, ht), ids = await p.dire(() => Object.keys(JEUX)), res = [];
  for (const id of ids) for (const n of [1, 8, 15]) try { const r = await p.dire(async (a, b) => { const o = []; for (let i = 0; i < 3; i++) o.push(await jouerPartie(a, b)); return o; }, id, n); res.push([id, n, Math.max(...r.map(x => x.t))]); if (r.some(x => !(x.s >= 0 && x.s <= 100))) verif(false, `${id} ${n}`, JSON.stringify(r)); } catch (e) { verif(false, `${id}, niveau ${n}, ${nom}`, e.message); await p.aller(); await p.cmd('Runtime.evaluate', { expression: joueur }); await p.dire(() => simuler(.85, 1)); }
  /* Les énigmes à cinq indices ou plus sont rares : on en force une, leur mise en page est différente. */
  await p.dire(async () => { const f = enigme; enigme = n => { let e; do e = f(n); while (e.indices.length < 5); return e; }; await jouerPartie('voisins', 15); enigme = f; }).catch(e => verif(false, `voisins à cinq indices, ${nom}`, e.message));
  const d = await p.dire(() => { delete window.JEU; for (const f of [accueil, tousLesJeux, techniques, progres, science]) { f(); const l = document.documentElement.scrollWidth - innerWidth; if (l > 0) DEBORDE.add(`${f.name} : largeur +${l} px`); } return [...DEBORDE]; });
  verif(!p.erreurs.length, `${ids.length} jeux aux niveaux 1, 8 et 15 sans erreur, ${nom}`, [...new Set(p.erreurs)].slice(0, 3).join(' ; ')); verif(!d.length, `rien ne déborde ni ne disparaît, ${nom}`, d.slice(0, 12).join(' ; '));
  console.log(`      parties les plus longues : ${res.sort((a, b) => b[2] - a[2]).slice(0, 4).map(x => `${x[0]} ${x[1]} ${x[2]} s`).join(', ')}`);
}

/* ---------- 4. séances entières ---------- */
async function seances(acc, lent, nb) {
  const p = await simule(acc, lent), d = [];
  await p.dire(() => { const R = Date, base = new R(2026, 11, 29, 9).getTime(); window.JOUR = 0; window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(base + JOUR * 864e5); } static now() { return R.now(); } }; });
  for (let i = 0; i < nb; i++) try { d.push(await p.dire(async i => { JOUR = i; const a = V; await seance(); if (!S.jours[cleJour()].fini) throw new Error('séance non terminée'); return (V - a) / 60000; }, i)); } catch (e) { verif(false, `séance du jour ${i}`, e.message); break; }
  const t = [...d].sort((a, b) => a - b), moy = d.reduce((a, b) => a + b, 0) / d.length;
  verif(d.length === nb && moy < 10 && t[Math.floor(nb * .9)] <= 10 && !p.erreurs.length, `${nb} séances, ${acc * 100} % de réussite, lenteur ${lent}`, `moyenne ${moy.toFixed(1)} min, 9 sur 10 sous ${t[Math.floor(nb * .9)]?.toFixed(1)}, maximum ${t.at(-1)?.toFixed(1)} ${p.erreurs.slice(0, 2).join(' ; ')}`);
}

/* ---------- 5. onglets, retour, pause, notes ---------- */
async function usage() {
  const p = await ouvrir(375, 667), q = await ouvrir(375, 667, p.ctx);
  await p.dire(() => { noter('sprint', 100, 9); }); await dodo(300); await q.dire(() => { S.son = false; sauver(); }); await dodo(300);
  verif(await p.dire(() => S.hist.length === 1 && S.son === false && JSON.parse(localStorage.getItem(CLE)).hist.length === 1), 'deux onglets : aucune partie perdue');
  await q.dire(() => { localStorage.setItem(CLE, JSON.stringify({ ...S, son: true })); S.son = false; sauver(); }); await dodo(200); verif(await q.dire(() => S.son === true), 'une sauvegarde plus récente n’est jamais écrasée');
  const jouer = (id = 'coup') => p.dire(id => { libre(id); document.querySelector('.zone > .btn').click(); }, id);
  await p.dire(() => tousLesJeux()); await p.dire(() => history.back()); await dodo(300); verif(await p.dire(() => document.body.className === 'p-jour'), 'Retour depuis une page ramène à l’accueil');
  await jouer(); await dodo(200); await p.dire(() => history.back()); await dodo(300);
  verif(await p.dire(() => !!document.querySelector('dialog[open]') && !!partie?.vivante && debutPause > 0), 'Retour en pleine partie demande confirmation');
  await p.dire(() => document.querySelector('dialog .btn').click()); verif(await p.dire(() => !document.querySelector('dialog') && partie.vivante && !debutPause), 'la partie continue');
  await p.dire(() => history.back()); await dodo(300); await p.dire(() => document.querySelector('dialog .btn.doux').click()); await dodo(100); verif(await p.dire(() => document.body.className === 'p-jeux' && !partie && !debutPause && !S.hist.some(x => x.id === 'coup')), 'Quitter arrête la partie sans la compter');
  /* Pause : un minuteur de 600 ms arrêté pendant une seconde. */
  const pause = await p.dire(async () => {
    const z = plateau('#2f55e0', accueil, 'Test'), d = ms => new Promise(r => setTimeout(r, ms)); let sonne = 0; const h0 = horloge(); z.minuteur(600, () => { sonne = 1; });
    await d(200); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); await d(1000); const pendant = sonne, dt = horloge() - h0; delete document.hidden; document.dispatchEvent(new Event('visibilitychange'));
    const ouverte = !!document.querySelector('dialog[open]'); document.querySelector('dialog .btn').click(); await d(200); const tot = sonne; await d(400); accueil(); return { pendant, dt, ouverte, tot, fin: sonne };
  });
  verif(!pause.pendant && pause.dt < 400 && pause.ouverte && !pause.tot && pause.fin === 1, 'le temps s’arrête quand le jeu passe en arrière-plan', JSON.stringify(pause));
  verif(await p.dire(() => { jourAffiche = '2000-01-01'; document.querySelector('.accueil').id = 'vieux'; document.dispatchEvent(new Event('visibilitychange')); return !document.getElementById('vieux'); }), 'l’accueil suit le changement de jour');
  verif(await p.dire(() => { for (let i = 1; i < 12; i++) S.jours[decale(cleJour(), -i)] = { etape: 5, scores: {}, fini: true, prog: [], total: 80 }; S.bilans = [{ j: cleJour(), memoire: 5, calcul: 5, logique: 5 }]; accueil(); const a = /Garder une copie/.test(app.textContent); S.exporte = cleJour(); accueil(); return a && !/Garder une copie/.test(app.textContent); }), 'rappel de copie après dix séances');
  verif(!p.erreurs.length && !q.erreurs.length, 'aucune erreur', [...p.erreurs, ...q.erreurs].slice(0, 3).join(' ; '));
}
async function notes() {
  const p = await simule(1, 1);
  const r = await p.dire(async () => {
    const m = async (id, n, k) => { const t = []; for (let i = 0; i < k; i++) t.push((await jouerPartie(id, n)).s); return moyenne(t); }, juste = await m('jongleur', 8, 4), choix = Partie.prototype.choix;
    /* Lettres parfaites, calculs au hasard. */
    Partie.prototype.choix = function (o, b, ...a) { const pr = choix.call(this, o, b, ...a), t = this.touches; t({ key: String(rnd(1, 2)), preventDefault() {} }); return pr; }; const hasard = await m('jongleur', 8, 40); Partie.prototype.choix = choix;
    /* Les voisins : temps de résolution croissant avec le niveau, joueur de force 8. */
    S = VIDE(); let tot = 0; const nv = [], pas = [], N = 3000;
    for (let i = 0; i < N; i++) { const n = niveauFin('voisins'), part = Math.exp(Math.log(.5) + (n - 8) * .12 + (Math.random() + Math.random() + Math.random() - 1.5) * .7), s = part < 1 ? pointsVoisins(part) : 15; if (S.hist.length > 50) S.hist = S.hist.slice(-5); noter('voisins', s, null, 0, n >= 7 ? .6 : 1); if (i > 100) { tot += s; nv.push(S.niveaux.voisins); pas.push(Math.abs(dernierPas)); } }
    nv.sort((a, b) => a - b); return { juste, hasard, voisins: Math.round(tot / nv.length), de: nv[Math.floor(nv.length * .1)], a: nv[Math.floor(nv.length * .9)], pas: Math.round(moyenneDe(pas) * 100) / 100 };
  });
  verif(r.juste === 100 && r.hasard < 70, 'Le jongleur : le hasard ne suffit plus', `tout juste ${r.juste}, calculs au hasard ${r.hasard}`);
  verif(r.voisins >= 70 && r.pas < 1, 'Les voisins : note moyenne d’un joueur stable', `${r.voisins} points, niveau entre ${r.de} et ${r.a}, pas moyen ${r.pas}`);
}
/* ---------- 6. défauts de l'audit du 30/12/2026, jeux de logique ---------- */
async function logique() {
  const p = await ouvrir(375, 667), r = await p.dire(() => {
    const regles = n => { const t = new Set(); for (let i = 0; i < 3000; i++) t.add(famille(uneSuite(n)[1])); return [...t].sort().join(); };
    const N = Array.from({ length: 15 }, (_, i) => regles(i + 1)), pareils = N.flatMap((x, i) => i && x === N[i - 1] ? [i + 1] : []);
    let seule = 0, absente = 0; for (const n of [2, 4, 8, 11, 15]) for (let i = 0; i < 1000; i++) { const x = suiteFormes(n); for (const k of ['f', 'c']) { if (x.options.filter(o => o[k] === x.bon[k]).length < 2) seule++; if (x.options.some(o => !x.montre.some(g => g[k] === o[k]))) absente++; } if (new Set(x.options.map(o => o.f + o.c)).size < 4) seule++; }
    for (let i = 0; i < 1000; i++) if (suiteFormes(1).options.length < 3) seule++;
    let grandit = 0; for (let i = 0; i < 3000; i++) if (/saut grandit/.test(suiteLettres(12).regle)) grandit++;
    const direct = [1, 2, 3, 4, 5, 6].map(n => { let k = 0; for (let i = 0; i < 300; i++) if (enigme(n).indices.some(t => / habite la /.test(t))) k++; return Math.round(k / 3); }), total = [1, 2, 3, 4, 5, 6, 7, 10].map(n => enigme(n).total);
    return { pareils, seule, absente, grandit, direct, total };
  });
  verif(!r.pareils.length, 'Et ensuite ? : chaque niveau change quelque chose', r.pareils.length ? `identiques au précédent : ${r.pareils.join()}` : '');
  verif(!r.seule && !r.absente, 'gommettes : il faut suivre la forme et la couleur', `une seule suffit ${r.seule} fois, valeur jamais montrée ${r.absente} fois`); verif(r.grandit > 0, 'lettres : le saut qui grandit existe aux niveaux élevés');
  verif(r.direct[0] >= 60 && r.direct[1] >= 60 && !r.direct[2] && !r.direct[3], 'Les voisins : un indice direct pour débuter, plus ensuite', `${r.direct.join(', ')} %`); verif(r.total.every((x, i) => !i || x >= r.total[i - 1]), 'Les voisins : jamais moins de possibilités qu’au niveau précédent', r.total.join(', '));

  const lance = (id, n) => p.dire(async (id, n) => { S.niveaux[id] = n; libre(id); document.querySelector('.zone > .btn').click(); await new Promise(r => setTimeout(r, 150)); }, id, n);
  await lance('matrice', 3);
  const m = await p.dire(async () => {
    const d = ms => new Promise(r => setTimeout(r, ms)), juste = () => [...document.querySelectorAll('.choix')].find(b => b.innerHTML === caseMat(partie.solution).outerHTML).click(), clic = t => [...document.querySelectorAll('.zone .btn')].find(b => b.textContent === t).click();
    juste(); await d(100); const placee = !document.querySelector('.mat .trou'); tempsPause -= 120000; clic('Voir la règle'); await d(100); clic('Continuer'); await d(100);
    for (let i = 0; i < 2; i++) { juste(); await d(1100); } return { placee, suite: !!document.querySelector('.mat .trou') };
  });
  verif(m.placee, 'La matrice : la case trouvée prend sa place'); verif(m.suite, 'écrire sa règle ne prend pas sur le temps de jeu');
  await p.dire(() => { partie.tuer(); accueil(); }); await lance('voisins', 5);
  const v = await p.dire(async () => {
    const d = ms => new Promise(r => setTimeout(r, ms)), sol = partie.solution, n = Object.keys(sol), pose = (x, i) => { [...document.querySelectorAll('.etiq')].find(e => e.textContent === x).click(); document.querySelectorAll('.maison')[i].querySelector('.logis').click(); }, bouton = () => [...document.querySelectorAll('.btn')].find(b => b.textContent === 'Vérifier');
    const avant = document.querySelector('.info').textContent; n.forEach(x => pose(x, (sol[x] + 1) % n.length)); bouton().click(); await d(50); const apres = document.querySelector('.info').textContent; bouton()?.click(); bouton()?.click(); await d(50); return { avant, apres, encore: !!bouton() };
  });
  verif(/3 essais/.test(v.avant) && /2 essais/.test(v.apres), 'Les voisins : les trois essais sont annoncés', `${v.avant} | ${v.apres}`); verif(v.encore, 'Les voisins : vérifier deux fois la même réponse ne coûte rien');
  await p.dire(() => { partie.tuer(); accueil(); }); const coupes = new Set(); let visible = true;
  for (let k = 0; k < 8; k++) {
    await lance('voisins', 12);
    const c = await p.dire(() => {
      const b = [...document.querySelectorAll('.btn')].find(b => b.textContent === 'Vérifier').getBoundingClientRect(), t = [], lire = () => document.querySelectorAll('.logis').forEach(e => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let x; (x = w.nextNode());) for (const m of x.data.matchAll(/\S+/g)) { const g = document.createRange(); g.setStart(x, m.index); g.setEnd(x, m.index + m[0].length); if (new Set([...g.getClientRects()].map(q => Math.round(q.top))).size > 1 || e.scrollWidth > e.clientWidth) t.push(m[0]); } });
      lire(); for (let e; (e = document.querySelector('.sac .etiq'));) { const an = /^le /.test(e.textContent); e.click(); [...document.querySelectorAll('.maison')].map(m => m.querySelectorAll('.logis')[an ? 1 : 0]).find(x => !x.classList.contains('plein')).click(); } lire(); partie.tuer(); accueil(); return { t, bas: b.bottom <= innerHeight };
    });
    c.t.forEach(x => coupes.add(x)); visible &&= c.bas;
  }
  verif(!coupes.size, 'Les voisins, téléphone : aucun mot coupé', [...coupes].join(', ')); verif(visible, 'Les voisins, téléphone : « Vérifier » toujours à l’écran'); verif(!p.erreurs.length, 'jeux de logique sans erreur', p.erreurs.slice(0, 2).join(' ; '));
}
/* ---------- 7. finitions de l'audit du 30/12/2026 ---------- */
async function finitions() {
  const p = await ouvrir(375, 667), touche = async k => { const c = { key: k, text: k === 'Enter' ? '\r' : k, code: k === 'Enter' ? 'Enter' : 'Digit' + k, windowsVirtualKeyCode: k === 'Enter' ? 13 : 48 + +k }; await p.cmd('Input.dispatchKeyEvent', { type: 'keyDown', ...c }); await p.cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...c, text: undefined }); await dodo(80); };
  const lance = (id, n) => p.dire(async (id, n) => { partie?.tuer(); accueil(); S.niveaux[id] = n; libre(id); document.querySelector('.zone > .btn').click(); await new Promise(r => setTimeout(r, 150)); }, id, n);
  const fautes = await p.dire(() => { const f = new Set(); for (let i = 0; i < 1500; i++) for (const t of enigme(1 + i % 9).indices) if (/\bque [AEIOUÉÈH]|\b[dD]e [AEIOUÉÈH]|[’']Ya/.test(t)) f.add(t); return [...f].slice(0, 3); });
  verif(!fautes.length, 'Les voisins : « qu’Agathe », « de Yasmine »', fautes.join(' | '));
  const chiffres = [];
  for (const id of ['matrice', 'suite']) { await lance(id, 3); await touche('1'); chiffres.push(await p.dire(() => document.querySelector('.phrase')?.value)); }
  verif(chiffres.every(x => x === ''), 'le chiffre de la réponse ne s’écrit pas dans la zone de texte', JSON.stringify(chiffres));
  await lance('voisins', 5); await p.dire(() => document.querySelector('.sac .etiq').focus()); const pas = [];
  for (let k = 0; k < 11; k++) { pas.push(await p.dire(() => { const e = document.activeElement; return e.matches('.etiq') ? 'e' : e.matches('.logis') ? 'm' : e.textContent === 'Vérifier' ? 'V' : '?'; })); await touche('Enter'); }
  verif(/^(em){5}V$/.test(pas.join('')), 'Les voisins : une énigme entière au clavier, avec Entrée seulement', pas.join(''));
  const r = await p.dire(() => {
    partie.tuer(); accueil(); const caches = [];
    for (const id of Object.keys(JEUX)) { libre(id); if (document.querySelector('.zone > .btn').getBoundingClientRect().bottom > innerHeight) caches.push(id); partie.tuer(); accueil(); }
    return { caches, barrer: /barrer/.test(JEUX.voisins.regle), rouge: gommette('etoile', C.vert).getAttribute('aria-label'), cas: caseMat({ f: 'rond', c: C.rouge, k: 3, b: '#ffe3a1' }).getAttribute('aria-label') };
  });
  verif(!r.caches.length, 'téléphone : le bouton « Jouer » est toujours à l’écran', r.caches.join()); verif(r.barrer, 'Les voisins : on dit qu’un indice se barre');
  verif(r.rouge === 'une étoile verte' && r.cas === '3 fois un rond rouge, fond jaune', 'lecteur d’écran : couleurs et fonds sont dits', `${r.rouge} ; ${r.cas}`);
  await lance('matrice', 15); const f = await p.dire(() => ({ q: document.querySelector('.consigne').textContent, c: getComputedStyle(document.querySelector('.mat .trou')).backgroundColor }));
  verif(/fond/.test(f.q) && f.c === 'rgb(255, 255, 255)', 'La matrice : le fond est annoncé, la case à trouver ne ressemble à aucun fond', `${f.q} ${f.c}`); verif(!p.erreurs.length, 'finitions sans erreur', p.erreurs.slice(0, 2).join(' ; '));
}
try {
  const lots = [contenu, logique, finitions, () => jeux(1366, 768, 'ordinateur'), () => jeux(375, 667, 'téléphone'), async () => { await usage(); await notes(); }, () => seances(.85, 1, 30), () => seances(.7, 1.3, 30)];
  /* Trois lots à la fois, dans un seul navigateur, pour ménager la mémoire. */
  await Promise.all([0, 1, 2].map(async () => { while (lots.length) await lots.shift()().catch(e => verif(false, 'test interrompu', e.stack.split('\n').slice(0, 3).join(' '))); }));
} finally { ws.close(); nav.kill(); serveur.close(); await new Promise(r => nav.exitCode !== null ? r() : nav.once('exit', r)); rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
console.log(rates ? `\n${rates} test(s) raté(s).` : '\nTout est bon.'); process.exit(rates ? 1 : 0);
