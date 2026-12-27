// TOUCHER UN ACCORD NE FAIT PAS SAUTER LA PAGE.
// Retour d'origine : au téléphone, toucher un accord faisait défiler la page jusqu'au diagramme, loin de la case touchée. Depuis la refonte du séquenceur (points B et C, 11/11) un toucher
// choisit l'accord et le fait entendre, sans rien ouvrir ni rien déplacer ; à l'ordinateur, ouvrir un accord ne recentre plus rien non plus (« il recadre l'écran à chaque fois »).
//
// RÉÉCRIT LE 27/12 (lot h). Il n'imprimait pas de bilan, et son rouge était de son fait : il défilait jusqu'à cacher la case sous la barre du haut, et `page.click` la ramenait lui-même à
// l'écran avant de cliquer. Il touche maintenant une case VISIBLE, à ses coordonnées, avec le doigt ; et il joue aussi sur une partie du milieu d'un morceau long, là où un saut se voit.
const { chromium, devices } = require('playwright');
const { check, exiger, plan, bilan } = require('./_harness')('toucher un accord ne fait pas sauter la page');
const { estBruitReseau } = require('./_harness');
const { dblclickHorsNom } = require('./_geste_accord');
const BASE = process.env.HARMOHUB_URL || 'http://localhost:8934';

plan(12);

const graine = (n) => {
    const mk = (root, quality) => ({ root, quality, beats: 4, inversion: 0, drop: 'none', octave: 3, bass: null, playStyle: 'held' });
    localStorage.setItem('myProgression', JSON.stringify({ sections: Array.from({ length: n }, (_, i) => ({ title: 'Partie ' + (i + 1), chords: [mk('C', 'maj'), mk('D', 'min'), mk('E', 'min')] })) }));
    sessionStorage.setItem('cc_accueil_vu', '1');
};

(async () => {
    const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    const erreurs = [];
    const ouvrir = async (options, n) => {
        const p = await browser.newPage(options);
        p.on('pageerror', e => erreurs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !estBruitReseau(m.text()) && !/AudioContext/.test(m.text())) erreurs.push('console: ' + m.text()); });
        await p.goto(`${BASE}/index.html?nocache=` + Date.now(), { waitUntil: 'load' });
        await p.evaluate(graine, n);
        await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(600);
        return p;
    };
    // Où est la page, où est la case, et ce que le doigt touche vraiment à cet endroit.
    const lire = (p, s, i) => p.evaluate(([s, i]) => {
        const c = document.querySelector(`.grid-cell[data-section="${s}"][data-index="${i}"]`), r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, dessus = document.elementFromPoint(x, y);
        return { page: Math.round(scrollY), haut: Math.round(r.top), x, y, libre: !!dessus && dessus.closest('.grid-cell') === c, choisi: window.app.selectedIndex === i && window.app.activeSection === s, panneauFerme: document.getElementById('panneau-accord').hidden };
    }, [s, i]);

    for (const [nom, n, s, defil] of [['une seule partie', 1, 0, 60], ['six parties, celle du milieu', 6, 2, 300]]) {
        console.log(`\n=== Téléphone (iPhone X), ${nom} ===`);
        const p = await ouvrir({ ...devices['iPhone X'] }, n);
        await p.evaluate((y) => window.scrollTo(0, y), defil); await p.waitForTimeout(200);
        const avant = await lire(p, s, 0);
        exiger(avant.page === defil && avant.libre, `la page est défilée de ${avant.page} px et la case se voit (à ${avant.haut} px du haut)`);
        await p.touchscreen.tap(avant.x, avant.y); await p.waitForTimeout(700);
        const apres = await lire(p, s, 0);
        check(apres.choisi && apres.panneauFerme, 'un toucher choisit l\'accord sans rien ouvrir');
        check(apres.page === avant.page && apres.haut === avant.haut && apres.libre, `la page n'a pas bougé (${avant.page} → ${apres.page} px), ni la case sous le doigt (${avant.haut} → ${apres.haut} px)`);
        const voisine = await lire(p, s, 1);
        await p.touchscreen.tap(voisine.x, voisine.y); await p.waitForTimeout(700);
        const fin = await lire(p, s, 1);
        check(fin.choisi && fin.page === avant.page && fin.haut === voisine.haut, `la case voisine non plus (${fin.page} px)`);
        await p.close();
    }

    console.log('\n=== Ordinateur : ouvrir un accord ne recentre rien ===');
    const p = await ouvrir({ viewport: { width: 1280, height: 800 } }, 1);
    // On compte les appels à scrollIntoView sur TOUTE la page : le recentrage passait par lui, sur la carte du diagramme.
    await p.evaluate(() => { window.__recentrages = []; const o = Element.prototype.scrollIntoView; Element.prototype.scrollIntoView = function (...a) { window.__recentrages.push(this.id || this.className); return o.apply(this, a); }; });
    const place = () => p.evaluate(() => ({ grille: Math.round(document.getElementById('progression-sections').getBoundingClientRect().top), page: Math.round(scrollY) }));
    const a = await place();
    await dblclickHorsNom(p, '#progression-sections .grid-cell[data-index="1"]'); await p.waitForTimeout(500);
    const b = await place();
    exiger(await p.evaluate(() => { const z = document.getElementById('bulle-accord'); return !!z && !z.hidden; }), 'un double-clic ouvre bien la fenêtre de l\'accord');
    check(b.grille === a.grille && b.page === a.page, `la grille n'a pas bougé (${a.grille} → ${b.grille} px)`);
    const recentres = await p.evaluate(() => window.__recentrages);
    check(!recentres.some(x => /current-chord|accord-card|viz/.test(x)), `aucun recentrage sur le diagramme (${recentres.join(', ') || 'aucun appel'})`);
    await p.close();

    check(erreurs.length === 0, `aucune erreur JavaScript (${erreurs.slice(0, 3).join(' | ') || 'rien'})`);
    await browser.close();
    bilan();
})().catch(e => { console.error('FATAL', e); process.exit(2); });
