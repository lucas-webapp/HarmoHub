// RETRAIT DE L'ANCIEN SÉQUENCEUR (refonte du séquenceur, D, dernier sous-lot — docs/refonte-sequenceur.md, section D et « Ce qui disparaît »).
//
// Décision de l'utilisateur, 12/11 (« Réécriture courte ») : un banc qui éprouvait une fonction de l'ancien séquenceur qui DISPARAÎT (éditeur de notes, loupe,
// zooms H / V, calque Voix, chemin des voix, poignée du volet) n'est pas supprimé : il devient une vérification courte — l'ancienne porte n'existe plus, ET le
// geste du nouveau séquenceur (sequenceur.js) qui la remplace fonctionne. Ce module réunit ces gestes pour que chaque banc réécrit les joue de la même façon.
//
// Tout se fait par de VRAIS gestes (souris, clavier) ; window.app et loadProgressionSections ne servent qu'à relire l'état.
// Chaque fonction rend { ok, detail } : le banc appelle check(r.ok, `… (${r.detail})`) — pas de vérification cachée ici (meta_suite).

const centre = async (p, sel) => {
    const b = await p.locator(sel).first().boundingBox();
    if (!b) throw new Error(`élément introuvable ou invisible : ${sel}`);
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
// Un toucher au doigt si la page le permet (contexte hasTouch), sinon un vrai clic au centre : les assistants « Tel » servent aussi aux bancs joués sous 900 px
// à la souris.
const toucher = async (p, sel) => { if (await p.evaluate(() => navigator.maxTouchPoints > 0)) await p.tap(sel); else { const q = await centre(p, sel); await p.mouse.click(q.x, q.y); } };
const cliquer = async (p, sel, ms = 300) => { const q = await centre(p, sel); await p.mouse.click(q.x, q.y); await p.waitForTimeout(ms); };

// L'ancienne porte (« Éditeur de notes », #grid-zoom) a disparu de l'ordinateur ; le bouton « Séquenceur » est là. RÉÉCRIT À L5b (14/11) : il n'est plus dans le bloc « Vues » de la
// barre de lecture mais à l'extrémité droite de l'en-tête de la grille (à gauche de « Voicing »).
async function porteAbsente(p) {
    const r = await p.evaluate(() => {
        const vis = (id) => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; };
        return { ancienne: vis('grid-zoom'), nouveau: vis('vue-sequenceur'), dansEntete: !!document.getElementById('vue-sequenceur').closest('.grid-head-sticky') && !document.getElementById('vue-sequenceur').closest('#bl-vues') };
    });
    return { ok: !r.ancienne && r.nouveau && r.dansEntete, detail: `« Éditeur de notes » visible : ${r.ancienne}, « Séquenceur » de l'en-tête de la grille : ${r.nouveau}` };
}

// ÉTAPE 4b : le petit séquenceur de l'inspecteur (#arp-sequencer) et sa porte « Séquenceur » (#seq-zoom) ont disparu de l'ordinateur — la fenêtre d'accord
// n'a « pas de ligne Rythme » (docs/refonte-sequenceur.md, 3 bis). L'inspecteur est ouvert par le vrai geste (double-clic, « Réglages du son »), puis on relève.
async function porteInspecteurAbsente(p, section = 0, index = 0) {
    const G = require('./_geste_accord');
    await G.ouvrirSon(p, section, index);
    const r = await p.evaluate(() => {
        const vis = (id) => { const e = document.getElementById(id); return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; };
        return { inspecteur: window.app.editingIndex != null, porte: vis('seq-zoom'), petit: vis('arp-sequencer'), nouveau: vis('vue-sequenceur') };
    });
    return { ok: r.inspecteur && !r.porte && !r.petit && r.nouveau,
        detail: `inspecteur ouvert ${r.inspecteur}, porte « Séquenceur » visible ${r.porte}, petit séquenceur visible ${r.petit}, « Séquenceur » de l'en-tête de la grille ${r.nouveau}` };
}

// Ouvre le nouveau séquenceur par son bouton (vrai clic), s'il ne l'est pas déjà.
async function ouvrirNouveau(p) {
    const ouvert = await p.evaluate(() => !document.getElementById('sequenceur').hidden);
    if (!ouvert) await cliquer(p, '#vue-sequenceur', 500);
    const r = await p.evaluate(() => ({ ouvert: !document.getElementById('sequenceur').hidden, cases: document.querySelectorAll('#sq-grille .sq-case[data-r]').length }));
    return { ok: r.ouvert && r.cases > 0, detail: `ouvert ${r.ouvert}, ${r.cases} cases` };
}

// Ce qui remplace la loupe, les zooms et les défilements : TOUTE la partie à l'écran, sans défilement de côté (cahier : « pas de zoom, pas de loupe »).
// RÉÉCRIT À L1c (14/11) : le séquenceur ne montre plus TOUTE la partie mais LA LIGNE de la grille où se trouve l'accord choisi (au nombre de mesures de la Vue). Ce que le
// helper garde : tout ce qu'il montre tient à l'écran, sans zoom ni défilement de côté — et il montre exactement les accords de la ligne de la grille (relus sur la grille,
// pas sur le séquenceur).
async function toutePartie(p) {
    const r = await p.evaluate(() => {
        const sq = window.app.sequenceur, sec = loadProgressionSections()[sq._s];
        const grille = document.querySelector(`#progression-sections .chord-grid[data-section="${sq._s}"]`);
        const ref = grille && grille.querySelector(`.grid-cell[data-index="${sq._i}"]`);
        const ligne = new Set();
        if (ref) { const haut = ref.getBoundingClientRect().top; grille.querySelectorAll('.grid-cell[data-index]').forEach(c => { if (Math.abs(c.getBoundingClientRect().top - haut) < 3) ligne.add(+c.dataset.index); }); }
        const g = document.getElementById('sq-grille'), s = document.getElementById('sequenceur').getBoundingClientRect();
        const noms = [...g.querySelectorAll('.sq-nom')];
        const dedans = noms.every(n => { const b = n.getBoundingClientRect(); return b.left >= s.left - 1 && b.right <= s.right + 1; });
        const memes = JSON.stringify(noms.map(n => +n.dataset.c)) === JSON.stringify([...ligne].sort((a, b) => a - b));
        return { accords: ligne.size, partie: sec ? sec.chords.length : 0, noms: noms.length, memes, dedans, deborde: g.scrollWidth - g.clientWidth };
    });
    return { ok: r.accords > 0 && r.noms === r.accords && r.memes && r.dedans && r.deborde <= 1, detail: `${r.noms} accords montrés, ${r.accords} sur la ligne de la grille (${r.partie} dans la partie), tous à l'écran ${r.dedans}, débord ${r.deborde}` };
}

// La voix (index) d'une position (0 = basse) d'un accord, et ses croches, relues dans le morceau enregistré.
const lire = (p, c) => p.evaluate((c) => {
    const s = window.app.activeSection || 0, d = loadProgressionSections()[s].chords[c];
    const e = SequenceurHarmo.lireAccord(d);
    const par = (v) => { const r = []; for (let k = 0; k < e.info.croches; k++) if (e.on.has(v + ':' + k)) r.push(k); return r.join(','); };
    return { positions: e.info.positions, pos: e.info.positions.map(par), motif: SequenceurHarmo.motifActuel(d), niveaux: [...e.niveaux.entries()].map(x => x.join('=')).join(' ') };
}, c);

// RÉÉCRIT À L1c (14/11) : le séquenceur ne montre que LA LIGNE de la grille de l'accord choisi. Choisir un accord par son nom dans la règle du séquenceur marche s'il est sur
// cette ligne ; sinon on le choisit où l'utilisateur le ferait, dans la grille (un vrai clic au milieu de sa case).
async function choisirAccord(p, c, ms = 400) {
    if (await p.locator(`#sq-grille .sq-nom[data-c="${c}"]`).count()) { await cliquer(p, `#sq-grille .sq-nom[data-c="${c}"]`, ms); return; }
    const s = await p.evaluate(() => window.app.sequenceur._s);
    const cellule = p.locator(`#progression-sections .chord-grid[data-section="${s}"] .grid-cell[data-index="${c}"]`).first();
    await cellule.scrollIntoViewIfNeeded();   // la grille défile sous le séquenceur : on amène la case à l'écran, comme on le ferait à la molette
    await p.waitForTimeout(150);
    const b = await cellule.boundingBox();
    await p.mouse.click(b.x + b.width / 2, b.y + b.height * 0.35);
    await p.waitForTimeout(ms);
}

// Poser puis enlever une note au clic (remplace le crayon, la gomme, la pipette, le déplacement de note) : un clic pose, Ctrl+Z l'enlève.
// `n` : la longueur ATTENDUE, en croches. Depuis le 23/12 (EF-07) un clic reprend la longueur de la dernière note tracée ou étirée : une croche au chargement de la page (n = 1), cinq
// croches après `peindre`, qui en trace cinq. Le banc dit ce qu'il attend ; on ne le relit pas dans l'appli, sinon un défaut de cette longueur se validerait lui-même.
async function poserCroche(p, c = 0, n = 1) {
    await choisirAccord(p, c); // choisir l'accord visé (Effacer agit sur l'accord choisi)
    await cliquer(p, '#sq-effacer');
    const e0 = await lire(p, c);
    const v = e0.positions[e0.positions.length - 1];
    await cliquer(p, `#sq-grille .sq-case[data-c="${c}"][data-v="${v}"][data-k="3"]`);
    const e1 = await lire(p, c);
    await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
    const e2 = await lire(p, c);
    const attendu = Array.from({ length: n }, (_, j) => 3 + j).join(',');
    const ok = e0.pos.every(x => x === '') && e1.pos[e1.pos.length - 1] === attendu && e2.pos.every(x => x === '');
    return { ok, detail: `vide → aiguë « ${e1.pos[e1.pos.length - 1]} » → Ctrl+Z « ${e2.pos.join('|')} »` };
}

// Revenir à la croche après une note longue (EF-07) : un court trait DANS une case (10 px, au-delà des 8 qui distinguent un trait d'une main qui tremble) pose une croche et la retient.
async function retourCroche(p, c = 0) {
    await choisirAccord(p, c);
    await cliquer(p, '#sq-effacer');
    const e0 = await lire(p, c), v = e0.positions[e0.positions.length - 1];
    const q = await centre(p, `#sq-grille .sq-case[data-c="${c}"][data-v="${v}"][data-k="3"]`);
    await p.mouse.move(q.x - 5, q.y); await p.mouse.down(); await p.mouse.move(q.x + 5, q.y, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(300);
    const e1 = await lire(p, c);
    return { ok: e1.pos[e1.pos.length - 1] === '3', detail: `aiguë « ${e1.pos[e1.pos.length - 1]} »` };
}

// Intensité (remplace le mode studio et la bande d'intensité) : allumée, un clic sur une note la passe en « fort ».
// À l'ordinateur il n'y a plus de mode Intensité depuis le 23/12 (EF-08) : on choisit la note, puis p · mf · f ('doux', 'normal', 'fort').
async function forcer(p, sel, niveau) {
    await cliquer(p, sel);
    await cliquer(p, `#sq-niveau-${niveau}`);
}
async function intensite(p, c = 0) {
    await choisirAccord(p, c);
    const e0 = await lire(p, c);
    const v = e0.positions[0];
    const k0 = e0.pos[0] ? +e0.pos[0].split(',')[0] : null;
    if (k0 == null) return { ok: false, detail: 'la basse ne joue pas : rien à régler' };
    await forcer(p, `#sq-grille .sq-case[data-c="${c}"][data-v="${v}"][data-k="${k0}"]`, 'fort');
    const e1 = await lire(p, c);
    return { ok: / ?\d+:\d+=fort/.test(' ' + e1.niveaux), detail: `niveaux « ${e1.niveaux} »` };
}

// Note libre (remplace le « + » note libre et la pose au clavier) : la bande, « Ajouter C4 », une ligne en pointillés.
async function noteLibre(p) {
    await cliquer(p, '#sq-grille .sq-libre-btn');
    await cliquer(p, '#sq-libre-ajouter', 400);
    const r = await p.evaluate(() => ({ ligne: document.querySelectorAll('#sq-grille .sq-etiq.libre').length, partie: (loadProgressionSections()[window.app.activeSection || 0].notesLibres || []).length }));
    return { ok: r.ligne >= 1 && r.partie >= 1, detail: `${r.ligne} ligne(s) libre(s), ${r.partie} retenue(s) par la partie` };
}

// Plage à boucler (remplace la plage tracée dans l'ancien séquenceur) : tirer sur la règle du premier au deuxième accord ; un clic sur la bande la retire.
async function plageBoucle(p) {
    const a = await centre(p, '#sq-grille .sq-temps[data-c="0"][data-k="0"]');
    const b = await centre(p, '#sq-grille .sq-temps[data-c="1"][data-k="4"]');
    await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400);
    const r1 = await p.evaluate(() => ({ plage: window.app.loopRange && [window.app.loopRange.startIndex, window.app.loopRange.endIndex].join('-'), bande: !!document.querySelector('#sq-grille .sq-boucle') }));
    await cliquer(p, '#sq-grille .sq-boucle', 400);
    const r2 = await p.evaluate(() => ({ plage: window.app.loopRange, bande: !!document.querySelector('#sq-grille .sq-boucle') }));
    return { ok: r1.plage === '0-1' && r1.bande && !r2.plage && !r2.bande, detail: `tirée ${r1.plage} (bande ${r1.bande}), retirée ${!r2.plage && !r2.bande}` };
}

// Lecture (remplace la lecture propre au séquenceur et ses repères) : la barre de lecture de l'appli joue, la croche qui sonne s'allume au séquenceur.
async function teteLecture(p) {
    await cliquer(p, '#play-prog', 100);
    const vu = await p.waitForFunction(() => !!document.querySelector('#sq-grille .sq-case.tete'), null, { timeout: 5000 }).then(() => true, () => false);
    await cliquer(p, '#stop', 300);
    const eteint = await p.evaluate(() => !document.querySelector('#sq-grille .tete'));
    return { ok: vu && eteint, detail: `tête vue ${vu}, éteinte au Stop ${eteint}` };
}

// Couleurs des rôles (remplace le calque Voix et le chemin des voix, supprimés le 11/11) : la fondamentale, la tierce et la quinte ont trois couleurs.
async function couleursRoles(p, c = 0) {
    const r = await p.evaluate((c) => [...new Set([...document.querySelectorAll(`#sq-grille .sq-case[data-c="${c}"] .sq-note`)].map(n => n.style.getPropertyValue('--sq-rgb')))], c);
    return { ok: r.length >= 3, detail: `${r.length} couleurs : ${r.join(' / ')}` };
}

// Le séquenceur suit la sélection : un clic sur une autre case de la grille la choisit dans le séquenceur.
async function suitSelection(p, i = 1) {
    await cliquer(p, `#progression-sections .grid-cell[data-section="0"][data-index="${i}"]`, 400);
    const r = await p.evaluate(() => { const n = document.querySelector('#sq-grille .sq-nom.choisi'); return n ? +n.dataset.c : null; });
    return { ok: r === i, detail: `accord choisi au séquenceur : ${r}` };
}

// Un motif (remplace les rythmes types de l'inspecteur) : « Arpège ↑ » sur l'accord choisi. (RÉÉCRIT À L3, 14/11 : plus de choix « Toute la partie | Cet accord » à l'ordinateur ;
// le motif agit sur l'accord choisi.)
async function motif(p) {
    await choisirAccord(p, 0);
    await cliquer(p, '#sq-motif-monte', 400);
    const m = await lire(p, 0);
    return { ok: m.motif === 'monte', detail: `motif suivi : ${m.motif}` };
}

// Le glissé PEINT plusieurs croches d'un coup, d'une seule annulation (remplace la pose fluide « comme GarageBand » et le glisser-déposer de notes).
async function peindre(p, c = 0) {
    await choisirAccord(p, c);
    await cliquer(p, '#sq-effacer');
    const e0 = await lire(p, c);
    const v = e0.positions[e0.positions.length - 1];
    const u0 = await p.evaluate(() => window.app.undoStack.length);
    const a = await centre(p, `#sq-grille .sq-case[data-c="${c}"][data-v="${v}"][data-k="1"]`);
    const b = await centre(p, `#sq-grille .sq-case[data-c="${c}"][data-v="${v}"][data-k="5"]`);
    await p.mouse.move(a.x, a.y); await p.mouse.down();
    for (let s = 1; s <= 8; s++) await p.mouse.move(a.x + (b.x - a.x) * s / 8, a.y, { steps: 2 });
    await p.mouse.up(); await p.waitForTimeout(400);
    const e1 = await lire(p, c);
    const u1 = await p.evaluate(() => window.app.undoStack.length);
    return { ok: e1.pos[e1.pos.length - 1] === '1,2,3,4,5' && u1 === u0 + 1, detail: `aiguë « ${e1.pos[e1.pos.length - 1]} », ${u1 - u0} annulation(s)` };
}

// Les repères (remplace le quadrillage et les étiquettes de l'ancien séquenceur) : un trait à chaque temps, un plus marqué à chaque mesure, les numéros de temps
// dans la règle, le nom de chaque note à gauche, toujours visible.
async function reperes(p) {
    const r = await p.evaluate(() => {
        const g = document.getElementById('sq-grille');
        const temps = [...g.querySelectorAll('.sq-temps')].map(x => x.textContent).filter(Boolean);
        const etiq = [...g.querySelectorAll('.sq-etiq')].filter(e => e.textContent.trim() && e.getBoundingClientRect().width > 0);
        return { mesures: g.querySelectorAll('.sq-case.mesure').length, traits: g.querySelectorAll('.sq-case.temps').length, temps: temps.slice(0, 4).join(''), etiq: etiq.length, lignes: new Set([...g.querySelectorAll('.sq-case[data-r]')].map(x => x.dataset.r)).size };
    });
    return { ok: r.mesures > 0 && r.traits > r.mesures && r.temps === '1234' && r.etiq === r.lignes, detail: `${r.mesures} débuts de mesure, ${r.traits} temps, règle « ${r.temps} », ${r.etiq} noms de notes pour ${r.lignes} lignes` };
}

// Effacer le rythme d'un accord (remplace la suppression de notes du plein écran) : il se vide, Ctrl+Z le rend.
async function effacerAccord(p, c = 0) {
    await choisirAccord(p, c);
    const e0 = await lire(p, c);
    await cliquer(p, '#sq-effacer');
    const e1 = await lire(p, c);
    await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
    const e2 = await lire(p, c);
    return { ok: e0.pos.some(Boolean) && e1.pos.every(x => x === '') && e2.pos.join('|') === e0.pos.join('|'), detail: `« ${e0.pos.join('|')} » → vide → Ctrl+Z « ${e2.pos.join('|')} »` };
}

// Une ligne par VOIX, pas par demi-ton (remplace les deux séquenceurs d'avant, chromatique et simplifié).
async function lignesParVoix(p) {
    const r = await p.evaluate(() => {
        const sec = loadProgressionSections()[window.app.activeSection || 0];
        const max = Math.max(...sec.chords.map(d => SequenceurHarmo.voixDe(d).positions.length));
        return { max, lignes: new Set([...document.querySelectorAll('#sq-grille .sq-case[data-r]')].map(x => x.dataset.r)).size };
    });
    return { ok: r.lignes === r.max, detail: `${r.lignes} lignes pour un accord le plus riche de ${r.max} sons` };
}

// Pas de Lecture / Stop propres au séquenceur (décision du 11/11) : c'est la barre de lecture de l'appli qui joue.
async function sansLecturePropre(p) {
    const r = await p.evaluate(() => ({ propre: !!document.querySelector('#sequenceur #seq-play, #sequenceur #seq-stop, #sequenceur [aria-label="Lecture"]'), barre: document.querySelectorAll('.transport').length }));
    return { ok: !r.propre && r.barre === 1, detail: `bouton de lecture dans le séquenceur : ${r.propre}, transports : ${r.barre}` };
}

// RÉÉCRIT À L1a (14/11) : la poignée ne règle plus la hauteur des BARRES (Paramètres › Affichage, 22 à 48 px, 26 par défaut) mais le NOMBRE de lignes visibles :
// tirée vers le bas, le séquenceur en montre moins (la grille défile en interne, les barres gardent leur hauteur) ; double-clic = toutes les lignes.
async function poigneeLignes(p) {
    const m = () => p.evaluate(() => ({ barre: Math.round(document.querySelector('#sq-grille .sq-case[data-r]').getBoundingClientRect().height - 3), grille: Math.round(document.getElementById('sq-grille').getBoundingClientRect().height), visibles: window.app.sequenceur._visibles }));
    const m0 = await m();
    const q = await centre(p, '#sq-poignee');
    await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x, q.y + 60, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(300);
    const m1 = await m();
    const q2 = await centre(p, '#sq-poignee');
    await p.mouse.dblclick(q2.x, q2.y); await p.waitForTimeout(300);
    const m2 = await m();
    return { ok: m1.grille < m0.grille && m1.barre === m0.barre && !m2.visibles && m2.grille >= m0.grille - 1, detail: `grille ${m0.grille} → ${m1.grille} px (barres ${m0.barre} → ${m1.barre} px), double-clic ${m2.grille} px` };
}

// Un clic sur le NOM d'un accord voisin, dans la règle du séquenceur, le choisit (et la grille le sélectionne).
async function choisirParNom(p, c = 2) {
    await choisirAccord(p, c, 400);
    const r = await p.evaluate(() => { const n = document.querySelector('#sq-grille .sq-nom.choisi'); return { choisi: n ? +n.dataset.c : null, sel: window.app.selectedIndex }; });
    return { ok: r.choisi === c && r.sel === c, detail: `choisi ${r.choisi}, sélection de la grille ${r.sel}` };
}

// ÉTAPE 4c : au TÉLÉPHONE aussi, l'ancien séquenceur a perdu ses portes — « Séq. » de la rangée d'affichage (#grid-zoom), « Séquenceur » de la carte Accord
// dans l'onglet Son (#seq-zoom) et le petit séquenceur (#arp-sequencer). Le seul séquenceur du téléphone est celui de l'onglet Rythme du panneau d'accord.
// On ouvre l'onglet Son par le vrai geste (toucher deux fois une case, puis l'onglet « Son ») avant de relever ; le panneau est refermé (×) en sortant.
async function porteTelephoneAbsente(p, index = 0) {
    const vis = () => p.evaluate(() => {
        const v = (id) => { const e = document.getElementById(id); return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; };
        return { seq: v('grid-zoom'), porte: v('seq-zoom'), petit: v('arp-sequencer'), secours: v('dock-rythme') };
    });
    const r0 = await vis();
    const cel = `#progression-sections .grid-cell[data-section="0"][data-index="${index}"]`;
    await toucher(p, cel); await p.waitForTimeout(350); await toucher(p, cel); await p.waitForTimeout(600);
    const son = await p.evaluate(() => !!document.querySelector('#pa-quel [data-bulle="onglet"][data-valeur="son"]'));
    if (son) { await toucher(p, '#pa-quel [data-bulle="onglet"][data-valeur="son"]'); await p.waitForTimeout(600); }
    const r1 = await vis();
    const carte = await p.evaluate(() => document.getElementById('accord-card').parentElement.id);
    if (await p.evaluate(() => !document.getElementById('panneau-accord').hidden)) { await toucher(p, '#panneau-accord [data-bulle="fermer"]'); await p.waitForTimeout(400); }
    const ok = !r0.seq && son && carte === 'pa-son' && !r1.porte && !r1.petit && !r1.secours;
    return { ok, detail: `« Séq. » visible ${r0.seq}, onglet Son ${son} (carte dans ${carte}), porte « Séquenceur » ${r1.porte}, petit séquenceur ${r1.petit}, « Rythme » du dock ${r1.secours}` };
}

// Ouvre le séquenceur du téléphone par sa porte : ⋯ de la barre de lecture, puis « Séquenceur » du panneau Lecture → panneau d'accord, onglet Rythme.
async function ouvrirRythmeTel(p) {
    await toucher(p, '#bl-plus'); await p.waitForTimeout(400);
    await toucher(p, '#pl-notes'); await p.waitForTimeout(700);
    const r = await p.evaluate(() => { const z = window.app._bulle, sq = document.getElementById('sequenceur'); return { rythme: !!(z && z.rythme), parent: sq.parentElement.id, cases: document.querySelectorAll('#sq-grille .sq-case[data-r]').length }; });
    return { ok: r.rythme && r.parent === 'pa-rythme' && r.cases > 0, detail: `onglet Rythme ${r.rythme}, séquenceur dans ${r.parent}, ${r.cases} cases` };
}

// Au téléphone, toucher une case de l'onglet Rythme pose une croche, la retoucher la choisit, « Effacer » l'enlève (24/12 ; remplace le crayon et la gomme de la feuille « Séq. »).
async function poserCrocheTel(p) {
    const c = await p.evaluate(() => window.app._bulle.index);
    await toucher(p, '#sq-effacer'); await p.waitForTimeout(300);
    const e0 = await lire(p, c);
    const v = e0.positions[e0.positions.length - 1], sel = `#sq-grille .sq-case[data-c="${c}"][data-v="${v}"][data-k="2"]`;
    await toucher(p, sel); await p.waitForTimeout(300);
    const e1 = await lire(p, c);
    await toucher(p, sel); await p.waitForTimeout(300);
    const gardee = (await lire(p, c)).pos[e1.pos.length - 1];
    await toucher(p, '#sq-note-effacer'); await p.waitForTimeout(300);
    const e2 = await lire(p, c);
    const ok = e0.pos.every(x => x === '') && e1.pos[e1.pos.length - 1] === '2' && gardee === '2' && e2.pos.every(x => x === '');
    return { ok, detail: `vide → aiguë « ${e1.pos[e1.pos.length - 1]} » → retouchée « ${gardee} » → effacée « ${e2.pos.join('|')} »` };
}

// Au téléphone, onglet Rythme ouvert : « Lecture » de la barre de lecture joue, la croche qui sonne s'allume dans le séquenceur du panneau, « Stop » l'éteint
// (remplace la lecture vue dans la feuille « Séq. »). Le panneau reste sur Rythme.
async function teteLectureTel(p) {
    await toucher(p, '#play-prog'); await p.waitForTimeout(100);
    const vu = await p.waitForFunction(() => !!document.querySelector('#pa-rythme #sq-grille .sq-case.tete'), null, { timeout: 5000 }).then(() => true, () => false);
    await toucher(p, '#stop'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => ({ eteint: !document.querySelector('#sq-grille .tete'), rythme: !!(window.app._bulle && window.app._bulle.rythme) }));
    return { ok: vu && r.eteint && r.rythme, detail: `tête vue ${vu}, éteinte au Stop ${r.eteint}, panneau toujours sur Rythme ${r.rythme}` };
}

// Au téléphone, onglet Rythme ouvert : toucher une note qui joue puis « f » la passe en « fort » (remplace la bande d'intensité de la feuille).
async function intensiteTel(p) {
    const c = await p.evaluate(() => window.app._bulle.index);
    const e0 = await lire(p, c);
    const v = e0.positions[0], k0 = e0.pos[0] ? +e0.pos[0].split(',')[0] : null;
    if (k0 == null) return { ok: false, detail: 'la basse ne joue pas : rien à régler' };
    await toucher(p, `#sq-grille .sq-case[data-c="${c}"][data-v="${v}"][data-k="${k0}"]`); await p.waitForTimeout(300);
    await toucher(p, '#sq-niveau-fort'); await p.waitForTimeout(300);
    const e1 = await lire(p, c);
    await toucher(p, '#sq-note-fini'); await p.waitForTimeout(300);
    return { ok: / ?\d+:\d+=fort/.test(' ' + e1.niveaux), detail: `niveaux « ${e1.niveaux} »` };
}

// Au téléphone : × referme le panneau, le séquenceur retourne à sa place (caché) ; la grille n'a pas changé d'affichage.
async function fermerRythmeTel(p) {
    await toucher(p, '#panneau-accord [data-bulle="fermer"]'); await p.waitForTimeout(500);
    const r = await p.evaluate(() => ({ ferme: document.getElementById('panneau-accord').hidden, place: document.getElementById('sequenceur').parentElement === document.getElementById('vues-tiroir').parentElement, cache: document.getElementById('sequenceur').getBoundingClientRect().height === 0 }));
    return { ok: r.ferme && r.place && r.cache, detail: `panneau fermé ${r.ferme}, séquenceur à sa place ${r.place}, caché ${r.cache}` };
}

// Au téléphone, onglet Rythme ouvert : les outils du séquenceur (copier, coller, effacer) en icônes de 44 px sans mot (remplace la barre d'outils
// de la feuille « Séq. » : sélection, crayon, gomme, corbeille).
async function outilsTel(p) {
    const r = await p.evaluate(() => ['sq-copier', 'sq-coller', 'sq-effacer'].map(id => { const b = document.getElementById(id), q = b.getBoundingClientRect(); return { id, h: Math.round(q.height), w: Math.round(q.width), mot: b.innerText.trim() }; }));
    return { ok: r.every(b => b.h === 44 && b.w === 44 && b.mot === ''), detail: r.map(b => `${b.id} ${b.w}×${b.h}${b.mot ? ' « ' + b.mot + ' »' : ''}`).join(', ') };
}

// Au téléphone, onglet Rythme ouvert : le glissé (souris : Playwright ne sait pas glisser au doigt) PEINT plusieurs croches, d'une seule annulation
// (remplace l'étirement de note, le déplacement, la pose « clic puis glisse » de la feuille « Séq. »).
async function peindreTel(p) {
    const c = await p.evaluate(() => window.app._bulle.index);
    await toucher(p, '#sq-effacer'); await p.waitForTimeout(300);
    const e0 = await lire(p, c);
    const v = e0.positions[e0.positions.length - 1];
    const u0 = await p.evaluate(() => window.app.undoStack.length);
    const a = await centre(p, `#sq-grille .sq-case[data-c="${c}"][data-v="${v}"][data-k="1"]`);
    const b = await centre(p, `#sq-grille .sq-case[data-c="${c}"][data-v="${v}"][data-k="5"]`);
    await p.mouse.move(a.x, a.y); await p.mouse.down();
    for (let s = 1; s <= 8; s++) await p.mouse.move(a.x + (b.x - a.x) * s / 8, a.y, { steps: 2 });
    await p.mouse.up(); await p.waitForTimeout(400);
    const e1 = await lire(p, c);
    const u1 = await p.evaluate(() => window.app.undoStack.length);
    await toucher(p, '#sq-note-fini'); await p.waitForTimeout(300);   // la note tracée reste choisie (24/12) : × rend les outils de l'accord
    return { ok: e1.pos[e1.pos.length - 1] === '1,2,3,4,5' && u1 === u0 + 1, detail: `aiguë « ${e1.pos[e1.pos.length - 1]} », ${u1 - u0} annulation(s)` };
}

// Au téléphone, onglet Rythme ouvert : l'accord seul, ses huit croches et une ligne par voix tiennent dans la largeur, des cases de 44 px — rien à zoomer,
// à pincer ni à faire défiler de côté (remplace les zooms, le pincement, les défilements et la loupe de la feuille « Séq. »).
async function tientTel(p) {
    // 13/11, PLEIN ÉCRAN : « Toute la partie » montre tous les accords et la grille défile de côté ; ce qui doit tenir, c'est l'accord DU PANNEAU : huit croches par ligne, une ligne
    // par voix, des lignes de 40 px (36 sur un écran court), dans la largeur de la grille (elle l'a fait défiler jusqu'à lui). Les autres accords sont à un glissé de côté.
    const r = await p.evaluate(() => {
        const g = document.getElementById('sq-grille'), idx = window.app._bulle.index;
        const cs = [...g.querySelectorAll(`.sq-case[data-r][data-c="${idx}"]`)];
        const d = loadProgressionSections()[window.app.activeSection || 0].chords[idx];
        const gr = g.getBoundingClientRect();
        return { n: cs.length, lignes: new Set(cs.map(x => x.dataset.r)).size, voix: SequenceurHarmo.voixDe(d).positions.length, h: Math.round(cs[0].getBoundingClientRect().height - 3),   // sans les 3 px qui la joignent à la suivante (25/12)
            gauche: Math.round(Math.min(...cs.map(x => x.getBoundingClientRect().left)) - gr.left), droite: Math.round(Math.max(...cs.map(x => x.getBoundingClientRect().right)) - gr.right), larg: window.innerWidth };
    });
    return { ok: r.lignes === r.voix && r.n === r.lignes * 8 && (r.h === 40 || r.h === 36) && r.gauche >= -1 && r.droite <= 1,
        detail: `${r.lignes} lignes pour ${r.voix} voix, ${r.n} cases de ${r.h} px, l'accord du panneau dans la grille (gauche ${r.gauche}, droite ${r.droite})` };
}

// Au téléphone, onglet Rythme ouvert : « Effacer » vide le rythme de l'accord, Ctrl+Z le rend (remplace la corbeille et la suppression de notes de la feuille).
async function effacerTel(p) {
    const c = await p.evaluate(() => window.app._bulle.index);
    const e0 = await lire(p, c);
    await toucher(p, '#sq-effacer'); await p.waitForTimeout(300);
    const e1 = await lire(p, c);
    await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
    const e2 = await lire(p, c);
    return { ok: e0.pos.some(Boolean) && e1.pos.every(x => x === '') && e2.pos.join('|') === e0.pos.join('|'), detail: `« ${e0.pos.join('|')} » → vide → Ctrl+Z « ${e2.pos.join('|')} »` };
}

// Au téléphone, onglet Rythme ouvert : › passe à l'accord suivant, ‹ revient, le panneau reste sur Rythme et le séquenceur montre l'accord seul (remplace les
// zones d'accord voisin et la règle des voisins de la feuille « Séq. »).
async function suivantTel(p) {
    // 13/11, PLEIN ÉCRAN : le séquenceur montre toute la partie (« Toute la partie », le choix de l'appareil) ; › / ‹ déplacent l'accord CHOISI (le nom en surbrillance) et font défiler la
    // grille jusqu'à lui. Avant, la grille ne montrait que l'accord du panneau (une seule colonne). On relit donc la colonne choisie et le défilement, plus « toutes les colonnes présentes ».
    const lireTel = () => p.evaluate(() => {
        const g = document.getElementById('sq-grille'), ch = g.querySelector('.sq-nom.choisi');
        return { i: window.app._bulle.index, rythme: !!window.app._bulle.rythme, choisi: ch ? +ch.dataset.c : null, sl: Math.round(g.scrollLeft),
                 col: [...new Set([...g.querySelectorAll('.sq-case[data-r]')].map(x => x.dataset.c))].join(',') };
    });
    const a = await lireTel();
    await toucher(p, '#pa-quel [data-bulle="suiv"]'); await p.waitForTimeout(500);
    const b = await lireTel();
    await toucher(p, '#pa-quel [data-bulle="prec"]'); await p.waitForTimeout(500);
    const c = await lireTel();
    return { ok: b.i === a.i + 1 && b.rythme && b.choisi === b.i && b.sl >= a.sl && c.i === a.i && c.rythme && c.choisi === a.i && c.col === a.col,
        detail: `${a.i} → › ${b.i} (accord choisi ${b.choisi}, défilement de ${a.sl} à ${b.sl} px (la grille ne défile que si la partie dépasse la largeur : banc sequenceur_telephone), colonnes ${b.col}) → ‹ ${c.i} (accord choisi ${c.choisi})` };
}

// Au téléphone, onglet Rythme ouvert : glisser le NOM de l'accord vers la gauche passe au suivant, vers la droite au précédent (24/12 ; la grille n'y montre qu'un accord, on ne peut donc plus
// toucher le nom d'un voisin). De vrais évènements tactiles (CDP) : Playwright ne sait pas glisser au doigt.
async function glisserNomTel(p, dx) {
    const lu = () => p.evaluate(() => { const z = window.app._bulle, ch = document.querySelector('#sq-grille .sq-nom.choisi'); return { i: z ? z.index : null, rythme: !!(z && z.rythme), choisi: ch ? +ch.dataset.c : null, ouvert: !document.getElementById('panneau-accord').hidden }; });
    const a = await lu(), q = await centre(p, `#sq-grille .sq-nom[data-c="${a.i}"]`);
    const cdp = await p.context().newCDPSession(p);
    const doigt = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: q.y }] });
    await doigt('touchStart', q.x);
    for (let j = 1; j <= 8; j++) { await doigt('touchMove', q.x + dx * j / 8); await p.waitForTimeout(16); }
    await doigt('touchEnd'); await p.waitForTimeout(600);
    await cdp.detach();
    const b = await lu();
    return { ok: b.ouvert && b.rythme && b.i === a.i + (dx < 0 ? 1 : -1) && b.choisi === b.i, detail: `accord ${a.i} → ${b.i} (choisi dans le séquenceur ${b.choisi}, panneau ouvert ${b.ouvert}, sur Rythme ${b.rythme})` };
}

module.exports = { glisserNomTel, retourCroche, forcer, choisirAccord, suivantTel, peindreTel, tientTel, effacerTel, outilsTel, teteLectureTel, intensiteTel, fermerRythmeTel, porteTelephoneAbsente, ouvrirRythmeTel, poserCrocheTel, porteInspecteurAbsente, choisirParNom, peindre, reperes, effacerAccord, lignesParVoix, sansLecturePropre, poigneeLignes, centre, cliquer, porteAbsente, ouvrirNouveau, toutePartie, poserCroche, intensite, noteLibre, plageBoucle, teteLecture, couleursRoles, suitSelection, motif, lire };
