/* Joueur simulé, injecté dans la page par tester.mjs. Horloge virtuelle V : les attentes sont instantanées mais comptées.
   acc = part de bonnes réponses, lent = lenteur (1 = joueur moyen). */
window.simuler = (acc, lent) => {
  window.V = 0; window.DEBORDE = new Set();
  const reel = Date.now.bind(Date), t0 = reel(), P = Partie.prototype, file = [], canal = new MessageChannel();
  /* Plus rapide que setTimeout, que le navigateur ralentit dans les pages en arrière-plan. */
  const st = f => { file.push(f); canal.port2.postMessage(0); }; canal.port1.onmessage = () => file.shift()();
  Date.now = () => t0 + V;
  const ok = () => Math.random() < acc, plus = s => { V += s * 1000 * lent; };
  const mesurer = () => {
    const d = document.documentElement, l = d.scrollWidth - innerWidth, hh = d.scrollHeight - innerHeight;
    /* Rien de ce qui porte du texte ne doit être invisible : les indices des Voisins l'ont été sur téléphone. */
    const cache = [...document.querySelectorAll('.zone :is(ul, li, p, figcaption, .probleme, .message)')].find(e => e.textContent.trim() && !e.closest('[hidden]') && !e.getClientRects().length);
    if (cache) DEBORDE.add(`${window.JEU || 'séance'} : texte invisible « ${cache.textContent.slice(0, 40)} »`);
    /* Un bouton visible doit recevoir le clic : une liste a déjà recouvert ceux de l'atelier de mémoire. */
    const couvert = [...document.querySelectorAll('.zone button:not(:disabled)')].find(b => { const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (!r.width || y < 0 || y >= innerHeight || x < 0 || x >= innerWidth) return false; const e = document.elementFromPoint(x, y); for (let z = e; z; z = z.parentElement) if (/fixed|sticky/.test(getComputedStyle(z).position) || z.matches('button')) return false; return e && !b.contains(e); });
    if (couvert) DEBORDE.add(`${window.JEU || 'séance'} : bouton recouvert « ${couvert.textContent.slice(0, 30)} » (« ${document.querySelector('.consigne')?.textContent.slice(0, 40)} »)`);
    if (l > 0 || (innerWidth > 1000 && hh > 0)) DEBORDE.add(`${window.JEU || 'séance'} : ${l > 0 ? `largeur +${l}` : `hauteur +${hh}`} px (« ${document.querySelector('.consigne')?.textContent} »)`);
  };
  /* Les limites de temps longues ne tombent jamais ; les autres minuteurs sont immédiats. */
  P.minuteur = function (ms, f) { let vif = true; /* La limite de réponse du Baratin ne tombe pas non plus : le joueur simulé répond avant. */
    if (ms < 30000 && !this.zone.querySelector('.chargement-peintre') && !(this.zone.querySelector('.message-baratin') && !this.zone.querySelector('.corrige-baratin'))) { V += ms; st(() => vif && this.vivante && f(), 0); } return () => { vif = false; }; };
  P.eclair = P.attendre;
  const attendre = P.attendre;
  P.attendre = function (ms) { if (ms > 1000 && typeof this.solution === 'boolean' && this.zone.querySelector('.ecran-deja') && this.solution === ok()) this.zone.querySelector('.btn').click(); return attendre.call(this, ms); };
  /* Déjà vu : on appuie pendant que la gommette est montrée. */
  P.montrer = function (ms) { return P.attendre.call(this, ms).then(() => false); };
  P.observer = function (ms, bouton) { const b = bouton && h('button', { class: 'btn' }, bouton); if (b) this.zone.append(b); mesurer(); b?.remove(); V += ms * .75; return Promise.resolve(); };
  P.continuer = function (t = 'Continuer') { const b = h('button', { class: 'btn' }, t); this.zone.append(b); mesurer(); b.remove(); plus(4); return Promise.resolve(); };
  const choix = P.choix;
  P.choix = function (o, b, r, c) {
    const q = this.consigneEl.textContent; plus(/procédé/.test(q) ? 13 : /peint/.test(q) ? 7 : /grille/.test(q) ? 16 : /ensuite/.test(q) ? 12 : /feuille|figure/.test(q) ? 14 : /chance/.test(q) ? 16 : /juste/.test(q) ? 3.5 : /plus simple/.test(q) ? 9 : 4);
    if (!o.includes(b)) throw new Error('bonne réponse absente : ' + q); if (new Set(o.map(x => JSON.stringify(x))).size < o.length) throw new Error('choix en double : ' + q);
    const pr = choix.call(this, o, b, r, c), i = ok() ? o.indexOf(b) : Math.floor(Math.random() * o.length), t = this.touches; st(() => { mesurer(); t({ key: String(i + 1), preventDefault() {} }); }, 0); return pr;
  };
  const saisir = P.saisir; P.saisir = function (...a) { const pr = saisir.apply(this, a), s = String(this.solution), v = ok() ? s : '1', t = this.touches; plus(5); st(() => { mesurer(); for (const c of v) t({ key: c, preventDefault() {} }); t({ key: 'Enter', preventDefault() {} }); }, 0); return pr; };
  const ecrire = P.ecrire; P.ecrire = function (...a) { const pr = ecrire.apply(this, a), f = this.zone.querySelector('.saisie-mot'), s = this.solution, v = s && ok() ? String(s) : ''; plus(6); st(() => { mesurer(); if (v) { f.querySelector('input').value = v; f.requestSubmit(); } else f.querySelector('.btn.doux').click(); }, 0); return pr; };
  const joueur = P.joueur; P.joueur = function (f) { const pr = joueur.call(this, f); st(() => agir(this), 0); return pr; };
  function agir(p) {
    const z = p.zone, sol = p.solution, cl = e => e && !e.disabled && e.click(), tous = s => [...z.querySelectorAll(s)]; mesurer();
    if (z.querySelector('.explique textarea')) { plus(12); return cl(z.querySelector('.explique .btn')); }
    /* La règle secrète : quatre essais tapés au clavier, puis les six suites à ranger. */
    if (sol?.chercher) {
      for (let k = 0; k < 4 && p.touches; k++) { plus(7); for (const c of [String(k + 1), ' ', String(k * 3 + 2), ' ', String(30 - k), 'Enter']) p.touches({ key: c, preventDefault() {} }); mesurer(); }
      return cl(tous('.barre .btn').at(-1));
    }
    if (sol?.bons) { tous('.ranger li').forEach((li, i) => { plus(4); cl(li.querySelectorAll('.choix')[(ok() ? sol.bons[i] : !sol.bons[i]) ? 0 : 1]); }); mesurer(); return cl(z.querySelector('.barre .btn')); }
    if (z.querySelector('.dalles')) { const c = tous('.dalle'), rate = !ok(); for (const [k, i] of sol.entries()) { plus(.7); if (rate && k === sol.length - 1) return cl(c.find((x, j) => !sol.includes(j))); cl(c[i]); } return; }
    if (z.querySelector('.clavier')) { const l = ok() ? sol.l : [...sol.l].reverse(); for (const x of l) { plus(1); cl(tous('.clavier .tch').find(y => y.textContent === x)); } return cl(tous('.barre .btn').at(-1)); }
    if (z.querySelector('.eclair .deux')) { plus(1); return cl(tous('.deux button')[ok() ? sol.c : 1 - sol.c]); }
    if (z.querySelector('.cible-pt')) { plus(1.2); return cl(tous('.cible-pt')[ok() ? sol.o : (sol.o + 1) % 8]); }
    if (z.querySelector('.rue')) {
      const k = tous('.maison').length, deux = z.querySelectorAll('.maison:first-child .logis').length > 1; plus((deux ? 85 : k > 3 ? 55 : 35) * (.6 + Math.random() * .9));
      for (const x of Object.keys(sol)) { cl(tous('.sac .etiq').find(y => y.textContent === fr(x))); for (const g of tous('.maison')[sol[x]].querySelectorAll('.logis')) if (!g.classList.contains('plein')) { cl(g); if (!tous('.sac .etiq').some(y => y.textContent === fr(x))) break; } }
      return cl(tous('.btn').find(b => b.textContent === 'Vérifier'));
    }
    if (z.querySelector('.sac.large .etiq') && Array.isArray(sol)) { plus(8); for (const x of sol) cl(tous('.sac .etiq').find(y => y.textContent === fr(x))); return cl(tous('.btn').find(b => b.textContent === 'Valider')); }
  }
  window.jouerPartie = async (id, n) => { window.JEU = `${id} ${n}`; S.niveaux[id] = n; const a = V, r = await lancer(id, () => {}); bilanJeu(r.p, id, r); mesurer(); return { s: r.score, t: Math.round((V - a) / 1000) }; };
};
