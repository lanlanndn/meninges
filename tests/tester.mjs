/* Tests de Méninges, sans rien installer : node tests/tester.mjs
   Il faut Node 22 ou plus et un navigateur de type Chromium (MENINGES_NAVIGATEUR=/chemin pour en imposer un).
   Profil temporaire et adresse à part : la vraie progression n'est jamais touchée. */
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, mkdtempSync, rmSync, existsSync, readdirSync, statSync } from 'node:fs';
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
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

/* ---------- 9. L'œil du peintre ---------- */
async function peintre() {
  const poids = readdirSync(join(RACINE, 'tableaux')).reduce((t, f) => t + statSync(join(RACINE, 'tableaux', f)).size, 0), p = await simule(.85, 1);
  const d = await p.dire(() => Object.values(PEINTRES).flatMap(P => P.toiles.map(t => ({ id: t[0], role: t[1], titre: t[2], page: t[4], licence: t[5], nom: P.nom }))));
  const absents = d.filter(t => !existsSync(join(RACINE, 'tableaux', `${t.id}.webp`))), horsLigne = d.filter(t => !lire('sw.js').includes(`'tableaux/${t.id}.webp'`));
  verif(d.length === 120 && new Set(d.map(t => t.id)).size === 120 && !absents.length && !horsLigne.length, 'L’œil du peintre : 120 images présentes et disponibles hors ligne', `${d.length} tableaux, ${absents.length} absentes, ${horsLigne.length} hors de sw.js`);
  verif(poids <= 4e6 && readdirSync(join(RACINE, 'tableaux')).length === 120, 'les tableaux pèsent 4 Mo au plus', `${(poids / 1e6).toFixed(2)} Mo`);
  const credits = await p.dire(() => { science(); const l = [...document.querySelectorAll('.credits li')].map(li => [li.textContent, li.querySelector('a').href]); accueil(); return l; });
  verif(credits.length === 120 && d.every(t => credits.some(([x, u]) => u.endsWith(t.page) && x.includes(t.titre.replace(/ ([:;?!%»])/g, '\u00a0$1')) && x.includes(t.nom) && x.includes(t.licence))), 'chaque tableau est crédité : œuvre, peintre, source, licence', `${credits.length} lignes`);
  const r = await p.dire(async () => {
    const fautes = new Set(), idDe = img => img.getAttribute('src').slice(9, -5), toile = id => Object.entries(PEINTRES).flatMap(([k, P]) => P.toiles.map(t => ({ k, id: t[0], role: t[1] }))).find(t => t.id === id);
    const observer = Partie.prototype.observer, choix = Partie.prototype.choix; let lecon = [], test = [], montres = new Set();
    const noter_ = z => { const img = z.querySelector('.cadre-toile img'); if (!img || z.querySelector('.corrige-toile')) return; const t = toile(idDe(img)), question = /Qui a peint/.test(document.querySelector('.consigne').textContent);
      (question ? test : lecon).push(t);
      if (question) { if (img.alt !== 'Tableau à attribuer') fautes.add('le texte alternatif donne la réponse'); if (t.role !== 'T') fautes.add('tableau d’apprentissage au test'); } else if (t.role !== 'A') fautes.add('tableau réservé montré à l’apprentissage'); };
    Partie.prototype.observer = function (...a) { noter_(this.zone); return observer.apply(this, a); };
    Partie.prototype.choix = function (...a) { noter_(this.zone); return choix.apply(this, a); };
    for (let n = 1; n <= 15; n++) for (let i = 0; i < 12; i++) {
      S = VIDE(); if (i % 3) S.peintre = { vus: [], p: Object.fromEntries(ORDRE_PEINTRES.slice(0, i % 8).map(k => [k, { b: 3, j: '2999-01-01' }])) };
      lecon = []; test = []; await jouerPartie('peintre', n);
      const [k, ouverts, paires, ex, , q] = PLAN_PEINTRE[n], suite = lecon.map(t => t.k);
      if (suite.some((x, j) => x === suite[j - 1])) fautes.add(`niveau ${n} : deux tableaux d’un peintre à la suite`);
      if (new Set(suite).size !== k) fautes.add(`niveau ${n} : ${new Set(suite).size} peintres au lieu de ${k}`);
      if (suite.some(x => !ORDRE_PEINTRES.slice(0, ouverts).includes(x))) fautes.add(`niveau ${n} : peintre pas encore ouvert`);
      if (i % 3 === 0 && [...new Set(suite)].filter(x => suite.includes(PEINTRES[x].proche)).length / 2 < paires) fautes.add(`niveau ${n} : paires proches absentes`);
      if (test.length !== q || test.some(t => !suite.includes(t.k))) fautes.add(`niveau ${n} : questions ${test.length}`);
      if (new Set([...lecon, ...test].map(t => t.id)).size !== lecon.length + test.length) fautes.add(`niveau ${n} : répétition`);
    }
    /* Parties enchaînées : un tableau n'est « jamais vu » qu'une fois, puis la réserve s'épuise et la mesure le dit. */
    S = VIDE(); const vus = new Set(), bilans = [];
    for (let i = 0; i < 45; i++) {
      lecon = []; test = []; const hist = S.hist.length; await jouerPartie('peintre', 9);
      const neufs = test.filter(t => !vus.has(t.id)), h = S.hist[hist];
      const libres = ORDRE_PEINTRES.flatMap(k => PEINTRES[k].toiles.filter(t => t[1] === 'T' && !vus.has(t[0])).map(() => k));
      test.forEach(t => vus.add(t.id)); bilans.push({ neufs: neufs.length, total: test.length, m: h.m });
      if (!neufs.length && h.m != null) fautes.add('un tableau déjà vu compté comme nouveau');
      if (neufs.length && h.m == null) fautes.add('mesure absente avec des tableaux nouveaux');
    }
    if (vus.size !== 80) fautes.add(`réserve : ${vus.size} tableaux de test montrés sur 80`);
    /* Une image manquante : la partie va au bout. */
    const I = window.Image; let k = 0; window.Image = function () { const i = new I(), d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'); if (k++ % 5 === 0) Object.defineProperty(i, 'src', { set: v => d.set.call(i, 'absent-' + k + '.webp'), get: () => d.get.call(i) }); return i; };
    S = VIDE(); lecon = []; test = []; const manque = await jouerPartie('peintre', 8);
    window.Image = function () { const i = new I(), d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'); Object.defineProperty(i, 'src', { set: () => d.set.call(i, 'absent.webp') }); return i; };
    S = VIDE(); S.niveaux.peintre = 6; const rien = await jouerPartie('peintre', 6), reste = S.niveaux.peintre;
    window.Image = I; Partie.prototype.observer = observer; Partie.prototype.choix = choix;
    /* Une journée commencée garde son programme, et une ancienne sauvegarde ne perd rien. */
    const c = cleJour(); S = adapter({ version: 1, niveaux: { sprint: 3 }, jours: { [c]: { etape: 1, scores: {}, fini: false, atelier: 'x', prog: ['memo', 'coup', 'suite'] } }, hist: [{ j: c, id: 'sprint', s: 80, n: 3 }] });
    jourCourant(); const garde = S.jours[c].prog.join() === 'memo,coup,suite'; choisirPeintres(1); const intact = S.hist.length === 1 && !!S.jours[c] && S.niveaux.sprint === 3;
    /* Retour espacé : un peintre reconnu attend, un peintre raté revient dès demain. */
    const plans = new Set(PLAN_PEINTRE.slice(1).map(x => x.join())).size;
    return { fautes: [...fautes], premier: bilans[0], dernier: bilans.at(-1), manque: manque.s, rien: rien.s, reste, garde, intact, plans };
  });
  verif(!r.fautes.length, 'apprentissage mélangé, test sur tableaux jamais montrés, aucune répétition', r.fautes.slice(0, 5).join(' ; '));
  verif(r.premier.neufs === r.premier.total && r.dernier.neufs === 0 && r.dernier.m == null, 'réserve épuisée : plus rien ne s’ajoute à la courbe', JSON.stringify([r.premier, r.dernier]));
  verif(r.manque >= 0 && r.rien === 85 && r.reste === 6, 'une image manquante ne bloque pas la partie', `${r.manque}, ${r.rien}, niveau ${r.reste}`);
  verif(r.garde && r.intact && r.plans === 15, 'séance commencée inchangée, ancienne sauvegarde intacte, 15 niveaux différents', `${r.garde} ${r.intact} ${r.plans}`);
  verif(!p.erreurs.filter(e => !/absent/.test(e)).length, 'L’œil du peintre sans erreur', p.erreurs.slice(0, 2).join(' ; '));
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
  for (let i = 0; i < nb; i++) try { d.push(await p.dire(async i => { JOUR = i; const a = V, m0 = JSON.parse(JSON.stringify(S.mots || {})); await seance(); for (const k in m0) if (S.mots[k].j !== m0[k].j) (window.RETARDS ||= []).push(numeroJour(cleJour()) - numeroJour(m0[k].j)); if (!S.jours[cleJour()].fini) throw new Error('séance non terminée'); return (V - a) / 60000; }, i)); } catch (e) { verif(false, `séance du jour ${i}`, e.message); break; }
  const ret = (await p.dire(() => window.RETARDS || [])).sort((a, b) => a - b), jour = Math.round(ret.filter(x => x <= 0).length / ret.length * 100); verif(jour >= 60 && ret.at(-1) <= 4, `Le carnet : les mots reviennent à la bonne date, ${acc * 100} % de réussite`, `${jour} % le jour prévu, retard au plus ${ret.at(-1)} j, ${ret.length} révisions`);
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
/* ---------- 8. défauts moyens de l'audit n° 2, calcul et vitesse ---------- */
async function calcul() {
  const p = await ouvrir(375, 667), essai = async (nom, f) => { try { await f(); } catch (e) { verif(false, nom, e.message); } };
  await essai('Le jongleur : chaque niveau change les lettres ou les calculs', async () => {
    const r = await p.dire(() => { const N = Array.from({ length: 15 }, (_, i) => JSON.stringify(jongle(i + 1))); let faux = 0; for (let i = 0; i < 6000; i++) { const vrai = i % 2 === 0, e = egalite(1 + i % 15, vrai), m = e.t.match(/(\d+) × (\d+) ([+−]) (\d+) = (\d+) /), v = m[1] * m[2] + (m[3] === '+' ? 1 : -1) * m[4]; if ((v === +m[5]) !== vrai) faux++; } return { pareils: N.flatMap((x, i) => i && x === N[i - 1] ? [i + 1] : []), lettres: N.map(x => JSON.parse(x).k), faux }; });
    verif(!r.pareils.length && !r.faux && r.lettres.every((k, i) => !i || k >= r.lettres[i - 1]), 'Le jongleur : chaque niveau change les lettres ou les calculs', `identiques ${r.pareils.join() || 'aucun'}, calculs faux ${r.faux}, lettres ${r.lettres.join(' ')}`);
  });
  await essai('L’atelier de calcul : calculs, étapes et choix justes', async () => {
    const r = await p.dire(() => {
      const val = s => { let m = s.match(/^(\d+) % de (\d+)$/); if (m) return m[1] * m[2] / 100; m = s.match(/^(\d+) ([+−×÷]) (\d+)$/); const [a, b] = [+m[1], +m[3]]; return { '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[m[2]]; };
      const fautes = new Set(), taux = {}, moy = [], peu = new Set(), rang = i => o => [...o].sort((a, b) => val(a) - val(b))[i], nbs = s => s.match(/\d+/g);
      const regles = { 'rang 1': rang(0), 'rang 2': rang(1), 'rang 3': rang(2), 'rang 4': rang(3), 'reprend un nombre': (o, q) => { const c = o.filter(s => nbs(s).some(z => nbs(q).includes(z))); return pioche(c.length ? c : o); }, 'aucun nombre repris': (o, q) => { const c = o.filter(s => !nbs(s).some(z => nbs(q).includes(z))); return pioche(c.length ? c : o); } };
      for (let n = 1; n <= 15; n++) { for (const u of Object.keys(TOURS)) { const vus = new Set(); for (let i = 0; i < 150; i++) {
        const x = calculPour(u, n), c = simplifier(u, x); vus.add(x.t);
        if (val(x.t) !== x.r || x.pas.at(-1)[1] !== x.r || x.r > 99999 || x.pas.some(([q, v]) => !Number.isInteger(v) || (/^\d+( % de| [+−×÷]) \d+$/.test(q) && val(q) !== v))) fautes.add(`${u} ${n} : ${x.t}`);
        if (!c.o.includes(c.bon) || new Set(c.o).size !== 4 || c.o.filter(y => val(y) === x.r).length !== 1 || val(c.bon) !== x.r) fautes.add(`${u} ${n}, choix : ${c.o.join(' | ')}`);
        for (const [nom, f] of Object.entries(regles)) { const z = taux[nom] ||= [0, 0]; z[1]++; if (f(c.o, x.t) === c.bon) z[0]++; }
      } if (vus.size < 7) peu.add(`${u} ${n}`); }
        /* Hasard bloqué au maximum : le plus grand calcul possible à ce niveau. */
        const hasard = Math.random; Math.random = () => .999999; moy.push(Object.values(TOURS).reduce((s, T) => s + Math.log(T.gen(n).r), 0) / 15); Math.random = hasard; }
      return { fautes: [...fautes].slice(0, 4), peu: [...peu], taux: Object.entries(taux).map(([a, [b, c]]) => [a, Math.round(b / c * 100)]), moy: moy.map(x => Math.round(Math.exp(x))), sansPourquoi: Object.keys(TOURS).filter(u => !TOURS[u].pq) };
    });
    verif(!r.fautes.length && !r.peu.length, 'L’atelier de calcul : calculs, étapes et choix justes', [...r.fautes, ...r.peu].join(' ; '));
    verif(r.taux.every(x => x[1] <= 45), 'L’atelier de calcul : le choix ne se devine pas (45 % au plus)', r.taux.map(x => x.join(' ')).join(' %, ') + ' %');
    verif(r.moy.every((x, i) => !i || x > r.moy[i - 1]), 'L’atelier de calcul : les nombres grandissent à chaque niveau', r.moy.join(', ')); verif(!r.sansPourquoi.length, 'L’atelier de calcul : chaque technique est expliquée', r.sansPourquoi.join());
  });
  await essai('L’atelier de calcul : l’exemple explique', async () => {
    const r = await p.dire(async () => { const out = []; for (const t of Object.keys(TOURS)) { S.niveaux.atelier = 15; libre('atelier', t); const d = () => new Promise(r => setTimeout(r, 20)), clic = () => document.querySelector('.zone > .btn').click(); clic(); await d(); const geste = app.textContent.includes(fr(TECH[t].geste)); for (let i = 0; i < 9 && document.querySelector('.zone > .btn').textContent !== 'À moi'; i++) { clic(); await d(); } if (!geste || !document.querySelector('.pourquoi') || document.querySelector('.zone > .btn').getBoundingClientRect().bottom > innerHeight) out.push(t); partie.tuer(); accueil(); } return out; });
    verif(!r.length, 'L’atelier de calcul : l’exemple explique, et tient sur un téléphone', r.join());
  });
  await essai('clavier français', async () => {
    const touche = async (k, code, vk) => { for (const type of ['keyDown', 'keyUp']) await p.cmd('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk, ...(type === 'keyDown' ? { text: k } : {}) }); await dodo(80); };
    const lance = (id, n) => p.dire(async (id, n) => { partie?.tuer(); accueil(); S.niveaux[id] = n; libre(id); document.querySelector('.zone > .btn').click(); await new Promise(r => setTimeout(r, 100)); }, id, n);
    await lance('sprint', 1); const txt = await p.dire(() => app.textContent); await p.dire(() => { document.querySelector('.zone > .btn').click(); }); await dodo(80); await p.dire(() => { document.querySelector('.saisie').textContent = ''; });
    const rep = await p.dire(() => partie.solution); for (const c of rep) await touche('à&é"\'(-è_ç'[c], 'Digit' + c, 48 + +c); const sprint = await p.dire(() => /1 bonne réponse/.test(app.textContent));
    await lance('jongleur', 1); await touche('&', 'Digit1', 49); const choix = await p.dire(() => !!document.querySelector('.choixs.fait')); await p.dire(() => { partie.tuer(); accueil(); });
    verif(sprint && choix, 'clavier français : la rangée de chiffres marche sans Maj', `Sprint ${sprint}, choix ${choix}`);
    const j = await p.dire(() => { libre('jongleur'); const a = app.textContent; partie.tuer(); libre('coup'); document.querySelector('.zone > .btn').click(); return a; }); await dodo(80); const c = await p.dire(() => { const a = app.textContent; partie.tuer(); accueil(); return a; });
    verif(/dans l’ordre/.test(j), 'Le jongleur : l’ordre est annoncé avant de jouer'); verif(/retire 4/.test(txt) && /points/.test(j) && /40/.test(c), 'Sprint, jongleur, Coup d’œil : les points sont annoncés');
  });
  /* Un joueur qui retient toujours 5 lettres et rate toujours 6 : au niveau 5, il ne doit pas redescendre. */
  const q = await simule(1, 1), r = await q.dire(async () => {
    const span = 5, clic = Partie.prototype.joueur; Partie.prototype.joueur = function (f) { const l = this.solution?.l; if (l && this.consigneEl.textContent.includes('Redonne') && l.length > span) this.solution = { l: [...l.slice(0, -1), [...'FHJKLNPQRSTY'].find(x => !l.includes(x))] }; return clic.call(this, f); };
    const nv = []; for (const n of [3, 5]) { S = VIDE(); S.niveaux.jongleur = n; await lancer('jongleur', () => {}); nv.push(S.niveaux.jongleur - n); } S = VIDE(); for (let i = 0; i < 40; i++) { await lancer('jongleur', () => {}); if (i > 10) nv.push(S.niveaux.jongleur); } Partie.prototype.joueur = clic; return nv;
  }).catch(e => [e.message]);
  const fin = r.slice(2), stable = fin.reduce((a, b) => a + b, 0) / fin.length; verif(r[0] > 0 && r[1] > 0 && stable > 5 && stable < 10, 'Le jongleur : dépasser son niveau ne fait pas redescendre', `${r.slice(0, 2).map(x => typeof x === 'number' ? x.toFixed(1) : x).join(' et ')}, puis niveau ${stable.toFixed(1)} pour cinq lettres`);
  verif(!p.erreurs.length && !q.erreurs.length, 'jeux de calcul sans erreur', [...p.erreurs, ...q.erreurs].slice(0, 2).join(' ; '));
}
/* ---------- 9. défauts gênants et moyens de l'audit n° 3 : Les chances, Le chemin, Aller-retour, Déjà vu ---------- */
async function memoire() {
  const p = await ouvrir(375, 667), essai = async (nom, f) => { try { const [ok, d] = await f(); verif(ok, nom, d); } catch (e) { verif(false, nom, e.message); } };
  /* Temps accéléré vingt fois, mais vrais minuteurs : la pause fonctionne comme dans une vraie partie. */
  await p.dire(() => { S.son = false; const m = Partie.prototype.minuteur; Partie.prototype.minuteur = function (ms, f) { return m.call(this, ms / 20, f); }; window.pret = async f => { for (let i = 0; i < 1500; i++) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 5)); } throw new Error('attente trop longue'); }; window.demarrer = (id, n) => { partie?.tuer(); accueil(); S.niveaux[id] = n; libre(id); document.querySelector('.zone > .btn').click(); }; });
  await essai('Déjà vu : appuyer une fois l’oubli signalé ne rapporte rien', async () => {
    const r = await p.dire(async () => { demarrer('deja', 1); await pret(() => document.querySelector('.exemple')); document.querySelector('.zone > .btn').click(); let n = 0; const o = new MutationObserver(() => { const e = document.querySelector('.ecran-deja.oubli:not(.ok)'); if (e && !e.dataset.vu) { e.dataset.vu = 1; n++; document.querySelector('.ecran-deja + .btn').click(); setTimeout(() => delete e.dataset.vu, 40); } }); o.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] }); await pret(() => document.querySelector('.points')); o.disconnect(); return [n, +document.querySelector('.points b').textContent]; });
    return [r[0] > 0 && r[1] === 0, `${r[0]} appuis tardifs, ${r[1]} points`];
  });
  await essai('Le chemin, Aller-retour : une pause pendant l’affichage change la suite', async () => {
    const r = await p.dire(async () => { const out = []; for (const [id, vu] of [['chemin', () => document.querySelector('.dalle.lit')], ['chiffres', () => document.querySelector('.gros')?.textContent]]) for (let k = 0; k < 4; k++) { demarrer(id, 8); await pret(vu); const a = String(partie.solution); mettreEnPause('x', 'y'); fermerPause(); await pret(() => document.querySelector('.dalle:not(:disabled), .pave')); out.push(String(partie.solution) !== a); } return out; });
    return [r.every(Boolean), r.join()];
  });
  await essai('Déjà vu : après une pause, les premières gommettes sont redonnées', async () => {
    const r = await p.dire(async () => { demarrer('deja', 5); await pret(() => document.querySelector('.exemple')); document.querySelector('.zone > .btn').click(); const info = () => document.querySelector('.ecran-deja ~ .info')?.textContent || ''; await pret(() => /^5 sur 20/.test(info())); mettreEnPause('x', 'y'); fermerPause(); await pret(() => /On reprend/.test(info())); await pret(() => /Retiens…/.test(info())); let vus = new Set(); await pret(() => { const m = info().match(/^(\d+) sur 20/); if (m) vus.add(+m[1]); return document.querySelector('.points'); }); return [Math.min(...vus), Math.max(...vus), document.querySelector('.points ~ .info').textContent]; });
    return [r[0] <= 6 && r[1] === 20 && /sur 6,/.test(r[2]), r.join(' ; ')];
  });
  await essai('Bouton pause : arrête le temps, en partie comme avant le jeu, puis reprend', async () => {
    const r = await p.dire(async () => {
      const d = ms => new Promise(r => setTimeout(r, ms)), appui = () => document.querySelector('[aria-label="Mettre en pause"]').click(), out = [];
      const cycle = async () => { appui(); const p0 = partie, t = horloge(); await d(120); out.push(!!document.querySelector('dialog[open]') && debutPause > 0 && horloge() === t); document.querySelector('dialog .btn').click(); await d(30); out.push(!document.querySelector('dialog') && !debutPause && partie === p0 && p0.vivante && horloge() > t); };
      partie?.tuer(); accueil(); libre('sprint'); await cycle(); document.querySelector('.zone > .btn').click(); (await pret(() => [...document.querySelectorAll('.zone > .btn')].find(b => /parti/.test(b.textContent)))).click(); await pret(() => document.querySelector('.pave')); await cycle(); return out;
    });
    return [r.length === 4 && r.every(Boolean), r.join()];
  });
  await essai('Le chemin : jouable avec les flèches et Entrée', async () => {
    await p.dire(async () => { demarrer('chemin', 8); await pret(() => document.querySelector('.dalle:not(:disabled)')); }); const t = async (k, vk) => { for (const type of ['keyDown', 'keyUp']) await p.cmd('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: vk, ...(k === 'Enter' && type === 'keyDown' ? { text: '\r' } : {}) }); };
    const s = await p.dire(() => partie.solution); let n = 0;
    for (const c of s) { for (let i = 0; i < 9; i++) { const d = await p.dire(() => [...document.querySelectorAll('.dalle')].indexOf(document.activeElement)); if (d < 0) throw new Error('aucune case sélectionnée'); if (d === c) break; const dx = c % 5 - d % 5, dy = Math.floor(c / 5) - Math.floor(d / 5); n++; await (dx > 0 ? t('ArrowRight', 39) : dx < 0 ? t('ArrowLeft', 37) : dy > 0 ? t('ArrowDown', 40) : t('ArrowUp', 38)); } await t('Enter', 13); }
    const v = await p.dire(() => pret(() => document.querySelector('.verdict')?.textContent)); return [/Parfait/.test(v) && n < 25, `${n} flèches pour ${s.length} cases, ${v}`];
  });
  await essai('Les chances, téléphone : les quatre réponses restent à l’écran', async () => {
    const r = await p.dire(async () => { const out = [], tous = [...CAS_CHANCES]; for (const n of [1, 4, 5, 6, 7, 9, 13]) for (const c of tous) { CAS_CHANCES.splice(0, 9, c, c, c, c); demarrer('chances', n); for (let i = 0; i < 6; i++) { const e = await pret(() => document.querySelector('.choixs') ? 'choix' : document.querySelector('.pave button:not(:disabled)') && 'pave'); if (e === 'choix') break; const q = document.querySelector('.consigne').textContent; for (const x of partie.solution) partie.touches({ key: x, preventDefault() {} }); partie.touches({ key: 'Enter', preventDefault() {} }); await pret(() => document.querySelector('.consigne').textContent !== q); } const b = Math.max(...[...document.querySelectorAll('.choix')].map(x => x.getBoundingClientRect().bottom)); if (b > innerHeight) out.push(`${c.cas} ${n} : ${Math.round(b)}`); } CAS_CHANCES.splice(0, 9, ...tous); partie.tuer(); accueil(); return out; });
    return [!r.length, r.slice(0, 5).join(' ; ')];
  });
  await essai('Les quatre jeux : les points sont annoncés avant de jouer', async () => { const r = await p.dire(() => ['chances', 'chemin', 'chiffres', 'deja'].filter(id => { libre(id); const t = document.querySelector('.points-jeu')?.textContent || ''; partie.tuer(); accueil(); return !/points/.test(t); })); return [!r.length, r.join()]; });
  await essai('Les chances, Le chemin, Aller-retour : chaque niveau change quelque chose', async () => {
    const r = await p.dire(() => [planChemin, planChiffres, n => PLAN_CHANCES[n]].map(f => { const N = Array.from({ length: 15 }, (_, i) => { const x = { ...f(i + 1) }; delete x.ms; return JSON.stringify(x); }); return N.flatMap((x, i) => i && x === N[i - 1] ? [i + 1] : []); })); return [r.every(x => !x.length), JSON.stringify(r)];
  });
  await essai('Les chances : calculs justes, une seule bonne réponse, choix non devinables', async () => {
    const r = await p.dire(() => { let faux = 0, pire = ['', 0], peu = []; const val = t => /%/.test(t) ? parseFloat(t) / 100 : t.split(' sur ')[0] / t.split(' sur ')[1];
      for (let n = 1; n <= 15; n++) { const st = {}, vus = new Set(), M = 1500; for (let i = 0; i < M; i++) { const x = chances(n), A = x.N * x.r / 100, a = A * x.s / 100, b = (x.N - A) * x.f / 100, t = a / (a + b); vus.add([x.r, x.s, x.f].join()); if (Math.abs(val(x.bon) - t) > .0051 || a % 1 || b % 1 || x.a !== a || x.b !== b || new Set(x.o).size < 4 || x.o.filter(o => Math.abs(val(o) - t) < .0051).length !== 1) faux++;
        const o = x.o.map(t => ({ t, v: val(t), nu: +t.split(' sur ')[0], de: +t.split(' sur ')[1] })), note = (k, c) => { st[k] = (st[k] || 0) + (c.some(y => y.t === x.bon) ? 1 / c.length : 0); }; [...o].sort((p, q) => p.v - q.v).forEach((y, i) => note('rang ' + (i + 1), [y]));
        if (n < 12) for (const m of ['min', 'max']) { const c = o.filter(y => y.nu === Math[m](...o.map(z => z.nu))), abs = c.filter(y => ![x.N, x.A, x.B, a, b].includes(y.de)); note(m + ' absent', abs.length ? abs : c); for (const d of ['min', 'max']) note(`${m} ${d}`, c.filter(y => y.de === Math[d](...c.map(z => z.de)))); } }
        for (const k in st) if (st[k] / M * 100 > pire[1]) pire = [`${k}, niveau ${n}`, Math.round(st[k] / M * 100)]; if (vus.size < 20) peu.push(`${n} : ${vus.size}`); } return { faux, pire, peu }; });
    return [!r.faux && r.pire[1] <= 45 && !r.peu.length, `${r.faux} faux, au pire ${r.pire.join(' ')} %${r.peu.length ? `, trop peu d’énigmes ${r.peu}` : ''}`];
  });
  /* Tout réussir à son niveau et rater seulement ce qui est plus dur ne doit jamais faire redescendre. */
  const q = await simule(1, 1);
  try {
    const r = await q.dire(async () => { const out = [], P = Partie.prototype, joueur = P.joueur, saisir = P.saisir, choix = P.choix, R = rythme; let cap = 0, m = 0, k = 0, n = 0;
      P.joueur = function (f) { return new Promise(r => { f(r); const c = [...this.zone.querySelectorAll('.dalle')], s = this.solution; if (!c.length) return r(''); if (s.length > cap) c.find((x, i) => i !== s[0]).click(); else s.forEach(i => c[i].click()); }); };
      P.saisir = function () { const s = String(this.solution); return Promise.resolve(window.JEU.startsWith('chiffres') && s.length > cap ? [...s].reverse().join('') : s); };
      P.choix = function (o, b) { return Promise.resolve(k >= n + 2 ? o.find(x => x !== b) : b); }; rythme = (...a) => { const r = R(...a), f = r.niveau; r.niveau = () => k = f(); return r; };
      for (n = 1; n <= 14; n++) for (const id of ['chemin', 'chiffres', 'chances']) { S.hist = []; cap = id === 'chemin' ? Math.max(...planChemin(n).long) : planChiffres(n).endroit; const r = await jouerPartie(id, n), d = S.niveaux[id] - n; if (d < 0) out.push(`${id} ${n} : ${r.s} points, ${d.toFixed(2)}`); }
      Object.assign(P, { joueur, saisir, choix }); rythme = R; return out; });
    verif(!r.length, 'Les chances, Le chemin, Aller-retour : dépasser son niveau ne fait pas redescendre', r.slice(0, 6).join(' ; '));
  } catch (e) { verif(false, 'Les chances, Le chemin, Aller-retour : dépasser son niveau ne fait pas redescendre', e.message); }
  verif(!p.erreurs.length && !q.erreurs.length, 'jeux de l’audit n° 3 sans erreur', [...p.erreurs, ...q.erreurs].slice(0, 2).join(' ; '));
}
/* ---------- 9. atelier de mémoire, palais, présentations, carnet (audit n° 4) ---------- */
async function souvenirs() {
  const p = await ouvrir(), r = await p.dire(() => {
    const o = {}, mal = (l, v, f) => l.filter(([a, b]) => f(a, b) !== v).map(x => x.join(' / '));
    o.refus = mal([['grand-père', 'la grand-mère'], ['mère', 'la grand-mère'], ['grandpère', 'la grand-mère'], ['sur Mars', 'sur la Lune'], ['pôle Sud', 'au pôle Nord'], ['tour de Pise', 'la tour Eiffel'], ['fermer la porte', 'fermer le gaz'], ['fermer', 'fermer le gaz'], ['appeler ma cousine', 'appeler le dentiste'], ['réserver le restaurant', 'réserver le train'], ['une rose', 'un flamant rose'], ['manteau', 'un marteau'], ['Lucie Nora Agathe', 'Nora'], ['homard trompette cactus', 'un cactus'], ['gris blanc rose', 'gris'], ['derrière', 'derrière la gare'], ['', 'un cactus']], false, memeReponse);
    o.accord = mal([['Hguo', 'Hugo'], ['nroa', 'Nora'], ['grand mere', 'la grand-mère'], ['Eiffel', 'la tour Eiffel'], ['la lune', 'sur la Lune'], ['gaz', 'fermer le gaz'], ['téléphoner au dentiste', 'appeler le dentiste'], ['le nord', 'au pôle Nord'], ['c’est le miel', 'le miel'], ['hopital', 'près de l’hôpital'], ['lampe', 'une lampe de poche'], ['tirebouchon', 'Le Tire-Bouchon'], ['flamant', 'un flamant rose'], ['piscine', 'devant la piscine'], ['l est', 'l’est'], ['giscard', 'Giscard d’Estaing'], ['les piles', 'vérifier les piles du détecteur'], ['8h15', '8 h 15']], true, memeReponse);
    /* Chaque réponse du jeu, telle quelle, sans accent, puis avec deux lettres inversées. */
    const tout = [CHOSES, PRENOMS, ACHATS, OBJETS, COURSES, RUES, VILLES, TABLES, RESTOS, GARER, ANIMAUX, GAMELLES, RELAIS, POINTS, VISITES.map(x => x[0]), MOMENTS.map(x => x[1]), ITALIEN.map(x => x[1]), ORDRES.map(x => x.slice(1)), FAITS.map(x => x[2])].flat(9);
    o.elles = tout.filter(x => !memeReponse(x, x) || !memeReponse(sansAccent(x), x));
    let ok = 0, nb = 0; const rate = new Set(); for (const x of tout) { const m = motsUtiles(x)[0]; if (motsUtiles(x).length > 1 || m.length < 4) continue; for (let i = 1; i < m.length - 1; i++) if (m[i] !== m[i + 1]) { nb++; if (memeReponse(m.slice(0, i) + m[i + 1] + m[i] + m.slice(i + 2), x)) ok++; else rate.add(x); } }
    o.inverses = [Math.round(ok / nb * 100), [...rate].join()];
    o.motRefus = mal([['ojo', 'el ajo'], ['oreja', 'la oveja'], ['hermana', 'el hermano'], ['hija', 'el hijo'], ['fuego', 'el juego'], ['arena', 'la araña'], ['manzana', 'mañana'], ['cabello', 'el caballo'], ['noche', 'el coche'], ['', 'el ojo']], false, memeMot);
    o.motAccord = mal([['prregunta', 'la pregunta'], ['ventna', 'la ventana'], ['vetnana', 'la ventana'], ['pajaro', 'el pájaro'], ['ANO', 'el año'], ['la mesa', 'la mesa']], true, memeMot);
    o.motSoi = MOTS.filter(x => MOTS.some(y => y !== x && memeMot(y.es, x.es))).map(x => x.es);
    /* Niveaux : deux voisins ne sont jamais pareils. */
    o.niveaux = []; for (let n = 2; n <= 15; n++) { if (String(PLAN_VISAGES[n]) === String(PLAN_VISAGES[n - 1])) o.niveaux.push('visages ' + n); if (String(PLAN_CARNET[n]) === String(PLAN_CARNET[n - 1])) o.niveaux.push('carnet ' + n); for (const t in MEMO) if (TAILLE[t](n) === TAILLE[t](n - 1) && tempsSeul(t, n) >= tempsSeul(t, n - 1)) o.niveaux.push(`${t} ${n}`); }
    /* Le détour : ni la longueur ni les mots repris de l'énoncé ne donnent la réponse. */
    const regles = { longue: (q, x) => x.length, courte: (q, x) => -x.length, reprise: (q, x) => { const m = motsUtiles(q); return motsUtiles(x).filter(y => m.some(z => z.slice(0, 4) === y.slice(0, 4))).length; } }, tous = Object.values(CAS).flat();
    o.detour = Object.entries(regles).map(([k, f]) => [k, Math.round(tous.reduce((s, [q, ...c]) => { const v = c.map(x => f(q, x)), m = Math.max(...v); return s + (v[0] === m ? 1 / v.filter(y => y === m).length : 0); }, 0) / tous.length * 100)]);
    o.cas = Object.keys(MEMO).filter(t => CAS[t]?.length < 3 || !CAS[t] || CAS[t].some(x => new Set(x).size !== 4)); const objets = new Set(ACHATS.flatMap(motsUtiles)); o.brouille = tous.flat().filter(x => motsUtiles(x).some(y => objets.has(y)));
    o.points = ['palais', 'visages', 'carnet', 'memo'].filter(id => { const x = JEUX[id].points; return !(typeof x === 'function' ? x(8) : x); });
    return o; });
  verif(!r.refus.length, 'réponses écrites : une mauvaise réponse, ou plusieurs à la fois, est refusée', r.refus.join(' ; ')); verif(!r.accord.length && !r.elles.length, 'réponses écrites : une bonne réponse abrégée est acceptée', [...r.accord, ...r.elles].join(' ; '));
  verif(r.inverses[0] >= 97, 'réponses écrites : deux lettres inversées sont pardonnées', r.inverses.join(' % '));
  verif(!r.motRefus.length && !r.motSoi.length, 'Le carnet : un autre mot espagnol est refusé', [...r.motRefus, ...r.motSoi].join(' ; ')); verif(!r.motAccord.length, 'Le carnet : une faute de frappe est pardonnée', r.motAccord.join(' ; '));
  verif(!r.niveaux.length, 'Présentations, carnet, atelier de mémoire : chaque niveau change quelque chose', r.niveaux.join(', ')); verif(!r.points.length, 'Les quatre jeux de l’audit n° 4 annoncent leurs points', r.points.join());
  verif(r.detour.every(x => x[1] <= 45), 'L’atelier de mémoire : le détour ne se devine pas (45 % au plus)', r.detour.map(x => x.join(' ')).join(' %, ') + ' %'); verif(!r.cas.length && !r.brouille.length, 'L’atelier de mémoire : cas du détour complets, sans objet de la liste', [...r.cas, ...r.brouille].join(' ; '));
  /* Aucune liste ne recouvre un bouton, à chaque technique, au plus haut niveau. */
  for (const [l, ht] of [[1366, 768], [375, 667]]) { const q = await simule(1, 1, l, ht); await q.dire(async () => { for (const t in MEMO) { const f = choisirAtelier; choisirAtelier = () => t; for (const n of [3, 15]) await jouerPartie('memo', n); choisirAtelier = f; } }); const d = await q.dire(() => [...DEBORDE]); verif(!d.length && !q.erreurs.length, `L’atelier de mémoire, ${l} px : les 12 techniques, boutons libres`, [...d, ...q.erreurs].slice(0, 4).join(' ; ')); }
}
/* ---------- 10. Le pliage ---------- */
async function pliage() {
  const p = await ouvrir(375, 667), somme = {}, erreurs = new Set();
  /* Un appel par niveau : les quinze d'un coup dépassent le délai d'une évaluation. */
  for (let niv = 1; niv <= 15; niv++) { const x = await p.dire(n => {
    const N = 400, fautes = new Set(), taux = {}, cle = t => clePoints(t);
    const note = (nom, o, bon, f) => { const v = o.map(f), m = Math.max(...v), c = o.filter((x, i) => v[i] === m), z = taux[nom] ||= [0, 0]; z[1]++; if (c.includes(bon)) z[0] += 1 / c.length; };
    for (let i = 0; i < N; i++) {
      const x = feuille(n), [nb, k, pas] = PLAN_FEUILLE[n];
      /* Juge indépendant : on plie chaque point de la feuille ouverte et on regarde s'il tombe sous l'emporte-pièce. */
      const perces = new Set(x.q.map(y => cle([y]))), vrai = [];
      for (let a = pas / 2; a < 8; a += pas) for (let b = pas / 2; b < 8; b += pas) { let z = [a, b]; for (const l of x.plis) if (l.cote * ecartDroite(l.l, z) > 1e-6) z = miroir(l.l, z); if (perces.has(cle([z]))) vrai.push([a, b]); }
      if (x.o.filter(o => cle(o.trous) === cle(vrai)).length !== 1 || cle(x.bon.trous) !== cle(vrai)) fautes.add(`feuille ${n} : bonne réponse fausse ou double`);
      if (new Set(x.o.map(o => cle(o.trous))).size !== 4) fautes.add(`feuille ${n} : choix en double`);
      if (x.plis.length !== nb || vrai.length !== k * 2 ** nb || x.o.some(o => o.trous.length !== vrai.length || new Set(o.trous.map(y => cle([y]))).size !== vrai.length)) fautes.add(`feuille ${n} : nombre de plis ou de trous`);
      const commun = o => x.o.reduce((s, a) => s + a.trous.filter(y => o.trous.some(z => cle([y]) === cle([z]))).length, 0);
      const sym = o => SYMETRIES.filter(f => cle(o.trous.map(f)) === cle(o.trous)).length, haut = o => o.trous.reduce((s, y) => s + y[1], 0), gauche = o => o.trous.reduce((s, y) => s + y[0], 0), serre = o => o.trous.reduce((s, y) => s + Math.hypot(y[0] - 4, y[1] - 4), 0);
      for (const [nom, f] of Object.entries({ 'le plus ressemblant': commun, 'le moins ressemblant': o => -commun(o), 'le plus symétrique': sym, 'le moins symétrique': o => -sym(o), 'le plus haut': o => -haut(o), 'le plus à gauche': o => -gauche(o), 'le plus au centre': o => -serre(o), 'le plus au bord': serre })) note(`feuille, ${nom}`, x.o, x.bon, f);
      const y = figureTournee(n), formes = y.o.map(o => formeDe(o.cases));
      if (y.o.filter(o => normer(o.cases) === normer(y.f)).length !== 1 || normer(y.bon.cases) !== normer(y.f)) fautes.add(`figure ${n} : bonne réponse fausse ou double`);
      if (new Set(formes).size !== 4) fautes.add(`figure ${n} : deux choix superposables`);
      if (y.o.some(o => !chirale(o.cases) || !dUnBloc(o.cases) || o.cases.length !== PLAN_FIGURE[n][0] || !(o.a % 360))) fautes.add(`figure ${n} : figure symétrique, coupée ou non tournée`);
      const etendue = o => rayon(o.cases), voisins = o => o.cases.reduce((s, a) => s + o.cases.filter(b => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1).length, 0);
      for (const [nom, f] of Object.entries({ 'la plus compacte': o => -etendue(o), 'la plus étendue': etendue, 'la plus soudée': voisins, 'la moins soudée': o => -voisins(o), 'le petit angle': o => -Math.min(o.a, 360 - o.a), 'le grand angle': o => Math.min(o.a, 360 - o.a) })) note(`figure, ${nom}`, y.o, y.bon, f);
    }
    return { fautes: [...fautes], taux };
  }, niv); x.fautes.forEach(y => erreurs.add(y)); for (const [k, [b, c]] of Object.entries(x.taux)) { const z = somme[k] ||= [0, 0]; z[0] += b; z[1] += c; } }
  const r = await p.dire(() => ({ plans: new Set(PLAN_FEUILLE.slice(1).map((x, i) => JSON.stringify([x, PLAN_FIGURE[i + 1]]))).size, premier: feuille(1).plis.length === 1 && feuille(1).q.length === 1 }));
  r.fautes = [...erreurs].slice(0, 5); r.taux = Object.entries(somme).map(([a, [b, c]]) => [a, Math.round(b / c * 100)]).sort((a, b) => b[1] - a[1]);
  verif(!r.fautes.length, 'Le pliage : 400 énigmes de chaque sorte par niveau, une seule bonne réponse', r.fautes.join(' ; '));
  verif(r.taux[0][1] <= 32, 'Le pliage : la réponse ne se devine pas en comparant les choix (32 % au plus)', r.taux.slice(0, 3).map(x => `${x[0]} ${x[1]} %`).join(' ; '));
  verif(r.plans === 15 && r.premier, 'Le pliage : quinze niveaux différents, un pli et un trou au premier', `${r.plans} réglages`);

  /* De vraies parties : rien ne revient, les deux sortes alternent, et même lentement on tient en deux minutes et demie. */
  const q = await simule(.85, 1), s = await q.dire(async () => {
    const choix = Partie.prototype.choix, vus = []; let fautes = 0;
    Partie.prototype.choix = function (o, b, ...a) { vus.push(b.trous ? `f ${clePoints(b.trous)}` : `g ${formeDe(b.cases)}`); return choix.call(this, o, b, ...a); };
    for (let n = 1; n <= 15; n++) for (let i = 0; i < 20; i++) { vus.length = 0; await jouerPartie('pliage', n); if (new Set(vus).size !== vus.length || vus.some((v, k) => v[0] !== 'fg'[k % 2]) || vus.length < 3 || vus.length > 5) fautes++; }
    Partie.prototype.choix = choix; return fautes;
  });
  verif(!s && !q.erreurs.length, 'Le pliage : aucune répétition dans une partie, feuille et figure en alternance', `${s} parties fautives ${q.erreurs.slice(0, 2).join(' ; ')}`);
  const t = await simule(1, 30 / 14), lent = await t.dire(async () => { let m = 0; for (const n of [1, 8, 15]) for (let i = 0; i < 5; i++) m = Math.max(m, (await jouerPartie('pliage', n)).t); return m; });
  verif(lent <= 150, 'Le pliage : deux minutes et demie au plus, à 30 secondes par manche', `${lent} s`);

  const g = await p.dire(() => {
    const L = ['suite', 'chances', 'voisins', 'matrice', 'pliage', 'regle', 'baratin'], der = {}; let pire = 0; const nb = {};
    for (let i = 0; i < 400; i++) { const c = decale('2027-01-01', i), l = programme(c)[2]; nb[l] = (nb[l] || 0) + 1; if (l in der) pire = Math.max(pire, i - der[l]); der[l] = i; }
    /* Une séance ouverte avant la mise à jour garde ses jeux. */
    /* Sur un an : avec combien de jeux de logique chaque autre jeu tombe-t-il ? */
    const avec = {}; for (let i = 0; i < 400; i++) { const [, x, l] = programme(decale('2027-01-01', i)); (avec[x] ||= new Set()).add(l); }
    const moins = Math.min(...Object.values(avec).map(s => s.size)), longues = ['jongleur', 'chemin', 'peintre'].filter(x => avec[x].has('voisins'));
    const c = cleJour(), avant = ['memo', 'sprint', 'matrice']; S.jours[c] = { etape: 0, scores: {}, fini: false, prog: [...avant], atelier: 'histoire' }; const a = String(jourCourant()[1].prog); S.jours[c].etape = 2; S.jours[c].scores = { memo: 80 }; const b = String(jourCourant()[1].prog); delete S.jours[c];
    return { pire, moins, longues, jeux: L.filter(x => nb[x]).length, garde: a === String(avant) && b === String(avant) };
  });
  verif(g.jeux === 7 && g.pire <= 8, 'programme : les sept jeux de logique reviennent en huit jours au plus', `${g.jeux} jeux, au pire ${g.pire} j`); verif(g.moins >= 3, 'programme : chaque autre jeu tombe avec au moins trois jeux de logique', `${g.moins} au moins`); verif(!g.longues.length, 'programme : Les voisins jamais avec Le jongleur, Le chemin ni L’œil du peintre', g.longues.join()); verif(g.garde, 'une séance déjà commencée ne change pas');

  /* Temps écoulé, mouvement réduit et pause : vrais minuteurs, accélérés vingt fois. */
  await p.cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const f = await p.dire(async () => {
    const d = ms => new Promise(r => setTimeout(r, ms)), pret = async g => { for (let i = 0; i < 1500; i++) { const v = g(); if (v) return v; await d(5); } throw new Error('attente trop longue'); }, $ = s => document.querySelector(s), m = Partie.prototype.minuteur, out = [];
    Partie.prototype.minuteur = function (ms, g) { return m.call(this, ms / 20, g); };
    S.son = false; S.niveaux.pliage = 15; libre('pliage'); $('.zone > .btn').click();
    for (let k = 0; k < 2; k++) {
      await pret(() => $('.choixs.pli')); const attendues = k ? 3 : 4;
      if ($('.choixs').getBoundingClientRect().bottom > innerHeight) out.push(`manche ${k + 1} : réponses sous l’écran`);
      await pret(() => /Temps écoulé/.test($('.consigne').textContent) && $('.zone > .btn'));
      if (partie.zone.querySelector('.choixs') || partie.zone.querySelectorAll('.enonce-pli figure').length !== attendues || document.getAnimations().some(a => a.effect.target.closest?.('.dessin'))) out.push(`manche ${k + 1} : ${partie.zone.querySelectorAll('.enonce-pli figure').length} étapes`);
      if ($('.zone > .btn').getBoundingClientRect().bottom > innerHeight || document.documentElement.scrollWidth > innerWidth) out.push(`manche ${k + 1} : « Continuer » hors écran`);
      $('.zone > .btn').click();
    }
    await pret(() => $('.choixs.pli')); const avant = partie.pionsEl.querySelectorAll('.non').length; mettreEnPause('x', 'y'); await d(2500); if (!$('.choixs.pli') || partie.pionsEl.querySelectorAll('.non').length !== avant) out.push('le temps court pendant la pause'); fermerPause();
    partie.tuer(); accueil(); Partie.prototype.minuteur = m; return out;
  });
  verif(!f.length, 'Le pliage : temps écoulé, étapes fixes sans mouvement, pause qui arrête le temps', f.join(' ; ')); verif(!p.erreurs.length, 'Le pliage sans erreur', p.erreurs.slice(0, 2).join(' ; '));
}
/* ---------- 11. La règle secrète ---------- */
async function regleSecrete() {
  const p = await ouvrir(375, 667), lot = (de, a) => p.dire((de, a) => {
    const R = REGLES_SECRETES, pool = Array.from({ length: 6000 }, tripletSecret), out = { nb: new Set(R.map(x => x.texte)).size, depart: [], rares: [], fautes: [], plans: new Set(PLAN_REGLE.slice(1).map(String)).size, pire: 0 };
    R.slice(de, a).forEach((x, j) => {
      const i = de + j;
      if (!x.vrai(...x.depart)) out.depart.push(i + 1);
      const part = pool.filter(t => x.vrai(...t)).length / pool.length; if (part < .04 || part > .96) out.rares.push(`${i + 1} : ${Math.round(part * 100)} % de Dax`);
      const nbs = new Set(), h = [0, 0, 0];
      for (let k = 0; k < 300; k++) {
        const vues = [x.depart, ...Array.from({ length: 10 }, tripletSecret)].map(t => t.join()), s = suitesSecretes(x, vues), bons = s.map(t => x.vrai(...t)), nb = bons.filter(Boolean).length; nbs.add(nb);
        const faute = s.length !== 6 ? 'pas six suites' : new Set(s.map(String)).size < 6 ? 'suite répétée' : s.some(t => vues.includes(t.join())) ? 'suite déjà proposée' : s.flat().some(v => !(Number.isInteger(v) && v >= 0 && v <= 99)) ? 'nombre hors 0-99' : nb < 2 || nb > 4 ? `${nb} Dax` : x.pistes.some((f, k) => s.filter((t, j) => f(...t) !== bons[j]).length < x.seuils[k]) ? 'fausse piste non séparée' : '';
        if (faute && !out.fautes.includes(`règle ${i + 1} : ${faute}`)) out.fautes.push(`règle ${i + 1} : ${faute}`);
        [() => Math.random() < .5, () => true, () => false].forEach((f, j) => { h[j] += POINTS_REGLE[bons.filter(b => b === f()).length]; });
      }
      if (nbs.size < 3) out.fautes.push(`règle ${i + 1} : nombre de Dax peu varié`);
      out.pire = Math.max(out.pire, ...h.map(v => Math.round(v / 300)));
    });
    return out;
  }, de, a);
  /* Par petits paquets : en une fois, la page resterait muette trop longtemps. */
  const r = await lot(0, 4);
  for (let i = 4; i < 37; i += 4) { const x = await lot(i, i + 4); for (const k of ['depart', 'rares', 'fautes']) r[k].push(...x[k]); r.pire = Math.max(r.pire, x.pire); }
  verif(r.nb >= 30 && r.plans === 15, 'La règle secrète : au moins 30 règles, 15 niveaux différents', `${r.nb} règles, ${r.plans} niveaux`);
  verif(!r.depart.length, 'La règle secrète : chaque règle accepte sa suite de départ', r.depart.join());
  verif(!r.rares.length, 'La règle secrète : chaque règle a assez de suites Dax et Med', r.rares.join(' ; '));
  verif(!r.fautes.length, 'La règle secrète : 2 à 4 Dax, aucune répétition, fausses pistes séparées', r.fautes.slice(0, 6).join(' ; '));
  verif(r.pire < 30, 'La règle secrète : au hasard ou d’une seule famille, mauvaise note (moins de 30)', `au plus ${r.pire} points en moyenne`);

  /* En jouant : essais épuisés, doublon, deux règles différentes, temps écoulé. Vrais minuteurs, accélérés. */
  const f = await p.dire(async () => {
    const d = ms => new Promise(r => setTimeout(r, ms)), pret = async g => { for (let i = 0; i < 1500; i++) { const v = g(); if (v) return v; await d(5); } throw new Error('attente trop longue : ' + g); }, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], m = Partie.prototype.minuteur, out = [], vues = [];
    const touche = k => partie.touches({ key: k, preventDefault() {} }), bouton = t => $$('.zone button').find(b => b.textContent.startsWith(t)), clic = t => { const b = bouton(t); if (!b) throw new Error(`pas de bouton « ${t} » : ${partie.zone.textContent.slice(0, 80)}`); b.click(); };
    S.son = false; S.niveaux.regle = 15; libre('regle'); $('.zone > .btn').click();
    await pret(() => $('.saisie-regle')); const essais = partie.solution.essais;
    for (const t of [['1', '1', '1'], ['1', '1', '1']]) { for (const c of t) { touche(c); touche(' '); } touche('Enter'); }
    if ($$('.vues li').length !== 2 || !/déjà/.test($('.reste').textContent)) out.push('un doublon coûte un essai');
    for (let k = 1; k < essais; k++) { for (const c of [String(k), '40', '7'].join(' ')) touche(c); touche('Enter'); }
    if (!$$('.vues li').some(e => e.textContent.startsWith('1 · 40 · 7'))) out.push('un « suivant » après deux chiffres saute une case');
    if ($('.saisie-regle') || $$('.vues li').length !== essais + 1 || bouton('Tester') || !bouton('Ranger')) out.push('essais épuisés : la saisie reste');
    clic('Ranger'); await pret(() => $('.ranger')); if (!bouton('Valider').disabled) out.push('Valider actif sans réponse');
    for (let i = 0; i < 6; i++) touche('1'); if (bouton('Valider').disabled) out.push('les touches 1 et 2 ne rangent pas'); vues.push(partie.solution.suites);
    clic('Valider'); await pret(() => $('.explique')); clic('Voir la règle'); (await pret(() => bouton('Continuer'))).click();
    await pret(() => $('.corrige') && bouton('Continuer')); partie.tuer(); accueil();
    Partie.prototype.minuteur = function (ms, g) { return m.call(this, ms / 100, g); };
    S.niveaux.regle = 1; libre('regle'); $('.zone > .btn').click();
    await pret(() => $('.ranger')); await pret(() => $('.explique')); clic('Voir la règle'); (await pret(() => bouton('Continuer'))).click();
    await pret(() => $('.corrige')); if ($$('.corrige small').filter(e => e.textContent === 'sans réponse').length !== 6 || !/^0 sur 6/.test($('.consigne').textContent)) out.push('temps écoulé mal compté');
    partie.tuer(); accueil(); Partie.prototype.minuteur = m; return out;
  });
  verif(!f.length, 'La règle secrète : doublon, essais épuisés, clavier et temps écoulé', f.join(' ; '));
  const q = await simule(1, .6), g = await q.dire(async () => {
    const f = suitesSecretes; let textes, fautes = 0, deux = 0, notes = [];
    suitesSecretes = (R, v) => { textes.push(R.texte); return f(R, v); };
    for (let n = 1; n <= 15; n++) for (let i = 0; i < 6; i++) { textes = []; notes.push((await jouerPartie('regle', n)).s); if (new Set(textes).size !== textes.length) fautes++; if (textes.length === 2) deux++; }
    suitesSecretes = f; return { fautes, deux, mini: Math.min(...notes) };
  });
  verif(!g.fautes && g.deux > 0 && g.mini === 100 && !q.erreurs.length, 'La règle secrète : deux règles différentes, tout juste vaut 100', `${g.fautes} répétitions, ${g.deux} parties à deux règles, note mini ${g.mini} ${q.erreurs.slice(0, 2).join(' ; ')}`);
  /* Le pire cas chronométré : une première règle tout juste sous le seuil, puis une seconde jusqu'au bout des deux délais. */
  const pire = await p.dire(() => (DEUXIEME_REGLE + TEMPS_CHERCHER + TEMPS_CLASSER) / 1000);
  verif(pire <= 180, 'La règle secrète : 3 minutes chronométrées au plus', `${pire} s, sans compter la règle à écrire ni les corrections à lire`);
}
/* ---------- 12. Le baratin ---------- */
async function baratin() {
  const p = await ouvrir(), c = await p.dire(() => {
    const M = messagesBaratin(), H = M.filter(m => m.proc === 'honnete'), T = M.filter(m => m.proc !== 'honnete'), mots = m => m.texte.split(/\s+/).filter(x => /[\p{L}\p{N}]/u.test(x)).length;
    const moy = (l, f) => l.reduce((s, x) => s + f(x), 0) / l.length, part = c => [moy(H, m => +m.texte.includes(c)), moy(T, m => +m.texte.includes(c))].map(x => Math.round(x * 100));
    /* Ce que chaque niveau peut tirer : assez d'honnêtes et de trompeurs pour une partie entière, à chaque procédé. */
    const niveaux = PLAN_BARATIN.slice(1).map(([nb, ...d]) => { const procs = Object.keys(PROCEDES).slice(0, nb), ici = m => d[m.d - 1]; return { T: d[0] + d[1] + d[2], h: H.filter(ici).length, t: T.filter(m => ici(m) && procs.includes(m.proc)).length, vides: procs.filter(x => !T.some(m => m.proc === x && ici(m))).length }; });
    return { h: H.length, t: T.length, procs: Object.keys(PROCEDES).map(x => T.filter(m => m.proc === x).length), niveaux, plans: new Set(PLAN_BARATIN.slice(1).map(String)).size,
      doubles: M.length - new Set(M.map(m => m.texte)).size + M.length - new Set(M.map(m => m.id)).size,
      longueurs: [Math.min(...M.map(mots)), Math.max(...M.map(mots)), moy(H, mots), moy(T, mots), moy(H, m => m.texte.length), moy(T, m => m.texte.length)], excl: part('!'), inter: part('?'),
      absents: T.filter(m => !m.passage || !m.texte.includes(m.passage)).length, sans: M.filter(m => !m.pourquoi || !GENRES[m.g]).length,
      pire: (BUDGET_BARATIN + Math.max(...M.map(m => tempsBaratin(m.texte))) + TEMPS_CORRIGE) / 1000 };
  });
  verif(c.h >= 60 && c.t >= 60 && c.procs.every(n => n >= 10) && !c.doubles && !c.sans, 'Le baratin : 60 honnêtes, 60 trompeurs, dix par procédé, sans doublon', `${c.h} honnêtes, ${c.t} trompeurs (${c.procs.join(', ')}), ${c.doubles} doublons`);
  verif(c.plans === 15 && c.niveaux.every(x => x.h >= x.T && x.t >= Math.ceil(x.T / 2) + 1 && !x.vides && x.T >= 6 && x.T <= 8), 'Le baratin : 15 niveaux différents, chacun assez fourni', c.niveaux.map((x, i) => `${i + 1}:${x.h}/${x.t}`).join(' '));
  const [mini, maxi, mh, mt, ch, ct] = c.longueurs;
  verif(mini >= 15 && maxi <= 45 && Math.abs(mh - mt) <= 2 && Math.abs(ch - ct) <= 10 && Math.abs(c.excl[0] - c.excl[1]) <= 10 && Math.abs(c.inter[0] - c.inter[1]) <= 8, 'Le baratin : longueur et ponctuation ne trahissent pas la réponse', `${mini} à ${maxi} mots, moyennes ${mh.toFixed(1)} et ${mt.toFixed(1)}, « ! » ${c.excl.join(' et ')} %, « ? » ${c.inter.join(' et ')} %`);
  verif(!c.absents, 'Le baratin : chaque passage surligné est dans son message', `${c.absents} absents`);
  verif(c.pire <= 150, 'Le baratin : deux minutes et demie au plus', `${c.pire} s au pire`);

  const s = await p.dire(() => {
    const out = { toujours: 0, jamais: 0, parfait: 100, choix: {}, fautes: 0, redites: 0 }, procs = Object.keys(PROCEDES);
    for (let n = 1; n <= 15; n++) for (let i = 0; i < 300; i++) {
      S.baratin = []; const l = tirageBaratin({ inedit: Partie.prototype.inedit }, n), h = l.filter(m => m.proc === 'honnete').length;
      for (const debut of [l, l.slice(0, 6)]) { const k = debut.filter(m => m.proc === 'honnete').length; if (k < 2 || debut.length - k < 2) out.fautes++; }
      if (new Set(l.map(m => m.id)).size !== l.length || h < 2) out.fautes++;
      for (const x of [l, l.slice(0, 6)]) {
        const note = f => noteBaratin(x.map(m => ({ proc: m.proc, r: f(m) })));
        out.toujours = Math.max(out.toujours, note(() => 'honnete')); out.jamais = Math.max(out.jamais, note(m => pioche(reponsesBaratin(m.proc, n).slice(1))), note(m => m.proc === 'honnete' ? procs[0] : m.proc)); out.parfait = Math.min(out.parfait, note(m => m.proc));
      }
      for (const m of l) { const o = reponsesBaratin(m.proc, n); if (o.length !== 4 || o[0] !== 'honnete' || !o.includes(m.proc) || new Set(o).size !== 4) out.fautes++; }
    }
    /* Devinable à partir des seuls choix ? Part des bonnes réponses parmi les procédés proposés, selon que le message l'est ou non. */
    for (const proc of ['honnete', 'attaque']) { const k = {}; for (let i = 0; i < 6000; i++) { const o = reponsesBaratin(proc === 'honnete' ? proc : pioche(procs), 15); for (const x of o.slice(1)) k[x] = (k[x] || 0) + 1; } out.choix[proc] = Object.values(k).map(v => Math.round(v / 60)); }
    /* Partie après partie au même niveau, rien ne revient avant que la sorte soit épuisée ; ancienne sauvegarde sans le champ. */
    for (const n of [1, 8, 15]) {
      delete S.baratin; const [nb, ...d] = PLAN_BARATIN[n], tous = messagesBaratin().filter(m => d[m.d - 1] && (m.proc === 'honnete' || procs.slice(0, nb).includes(m.proc))), vus = { true: new Set(), false: new Set() };
      for (let i = 0; i < 40; i++) for (const m of tirageBaratin({ inedit: Partie.prototype.inedit }, n)) {
        const h = m.proc === 'honnete', total = tous.filter(x => (x.proc === 'honnete') === h).length;
        if (vus[h].has(m.id)) { if (vus[h].size < total - 5) out.redites++; vus[h].clear(); }
        vus[h].add(m.id); (S.baratin ||= []).push(m.id);
      }
    }
    delete S.baratin; return out;
  });
  verif(s.toujours <= 30 && s.jamais <= 30 && s.parfait === 100, 'Le baratin : mauvaise note pour qui répond toujours « Honnête » ou jamais', `toujours ${s.toujours} au mieux, jamais ${s.jamais} au mieux, tout juste ${s.parfait}`);
  verif(!s.fautes && Object.values(s.choix).every(l => l.every(x => x > 45 && x < 55)), 'Le baratin : quatre réponses, deux messages de chaque sorte au moins, choix muets', `${s.fautes} fautes, ${Object.values(s.choix).map(l => `${Math.min(...l)} à ${Math.max(...l)} %`).join(' ; ')}`);
  verif(!s.redites, 'Le baratin : un message vu ne revient qu’après les autres', `${s.redites} redites trop tôt`);
  /* Temps écoulé et pause : vrais minuteurs, accélérés vingt fois. */
  const f = await p.dire(async () => {
    const d = ms => new Promise(r => setTimeout(r, ms)), pret = async g => { for (let i = 0; i < 1500; i++) { const v = g(); if (v) return v; await d(5); } throw new Error('attente trop longue'); }, $ = s => document.querySelector(s), m = Partie.prototype.minuteur, out = [];
    Partie.prototype.minuteur = function (ms, g) { return m.call(this, ms / 20, g); };
    S.son = false; S.niveaux.baratin = 15; libre('baratin'); $('.zone > .btn').click();
    await pret(() => $('.corrige-baratin')); if (!/Temps écoulé/.test($('.corrige-baratin').textContent) || !$('.choixs .ok')) out.push('temps écoulé non signalé');
    await pret(() => $('.choixs:not(.fait)')); mettreEnPause('x', 'y'); await d(1500); if (!$('.choixs:not(.fait)')) out.push('le temps court pendant la pause'); fermerPause();
    partie.tuer(); accueil(); Partie.prototype.minuteur = m; return out;
  });
  verif(!f.length && !p.erreurs.length, 'Le baratin : temps écoulé, pause qui arrête le temps', [...f, ...p.erreurs.slice(0, 2)].join(' ; '));
}
try {
  const lots = [peintre, baratin, regleSecrete, pliage, contenu, logique, finitions, calcul, memoire, souvenirs, () => jeux(1366, 768, 'ordinateur'), () => jeux(375, 667, 'téléphone'), async () => { await usage(); await notes(); }, () => seances(.85, 1, 30), () => seances(.7, 1.3, 30)];
  /* Trois lots à la fois, dans un seul navigateur, pour ménager la mémoire. */
  await Promise.all([0, 1, 2].map(async () => { while (lots.length) await lots.shift()().catch(e => verif(false, 'test interrompu', e.stack.split('\n').slice(0, 3).join(' '))); }));
} finally { ws.close(); nav.kill(); serveur.close(); await new Promise(r => nav.exitCode !== null ? r() : nav.once('exit', r)); rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
console.log(rates ? `\n${rates} test(s) raté(s).` : '\nTout est bon.'); process.exit(rates ? 1 : 0);
