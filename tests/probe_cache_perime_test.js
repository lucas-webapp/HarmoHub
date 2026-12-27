// UNE PAGE PÉRIMÉE AVEC LE CODE DU JOUR : index.html ne porte pas de ?v= sur lui-même, un navigateur peut donc en servir une version ANTÉRIEURE avec le script.js à jour. Un élément que le
// code attend manque alors, et renommer #grid-zoom avait suffi à tout figer : getElementById null en plein setupEventListeners, window.app jamais construite, page morte, pas seulement ce bouton.
// La parade est `_cabler` (script.js) : un élément absent laisse sa fonction muette, l'appli démarre.
//
// RÉÉCRIT LE 27/12 (lot h) : il ne servait plus aucune page périmée (le dossier mix/ a disparu) et n'imprimait ni PASS ni FAIL. Il fabrique maintenant la page périmée : l'index.html du jour,
// privé de tous les éléments câblés par `_cabler`, relus dans script.js. Mesuré le même jour : les 25 dernières versions d'index.html démarrent toutes avec le script.js actuel.
const { chromium } = require('playwright');
const { check, exiger, plan, bilan } = require('./_harness')('page périmée, code du jour');
const BASE = process.env.HARMOHUB_URL || 'http://localhost:8934';

plan(8);

(async () => {
    const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    const code = await (await fetch(`${BASE}/script.js`)).text(), page = await (await fetch(`${BASE}/index.html`)).text();
    const ids = [...new Set([...code.matchAll(/_cabler\('([^']+)'/g)].map(m => m[1]))].filter(id => page.includes(`id="${id}"`));
    exiger(ids.length >= 15, `${ids.length} éléments câblés avec tolérance, présents dans la page du jour`);
    const ouvrir = async (html) => {
        const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
        const errs = []; p.on('pageerror', e => errs.push(e.message));
        if (html) await p.route('**/index.html', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
        await p.goto(`${BASE}/index.html`, { waitUntil: 'load' });
        await p.evaluate(() => {
            const mk = (root, quality) => ({ root, quality, beats: 4, inversion: 0, drop: 'none', octave: 3, bass: null, playStyle: 'held' });
            localStorage.setItem('myProgression', JSON.stringify({ sections: [{ title: 'Couplet', chords: [mk('C', 'maj7'), mk('A', 'min7')] }] }));
            sessionStorage.setItem('cc_accueil_vu', '1');
        });
        await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(700);
        return { p, errs };
    };

    console.log('\n=== La page périmée ===');
    const perimee = ids.reduce((h, id) => h.replace(`id="${id}"`, `data-retire="${id}"`), page);
    let { p, errs } = await ouvrir(perimee);
    exiger(await p.evaluate((ids) => ids.every(id => !document.getElementById(id)), ids), 'aucun de ces éléments n\'est dans la page servie');
    check(await p.evaluate(() => !!window.app) && errs.length === 0, `l'appli démarre quand même, sans erreur (${errs[0] || 'aucune'})`);
    const cases = await p.locator('#progression-sections .grid-cell[data-index]').count();
    check(cases === 2, `la grille est dessinée (${cases} accords)`);
    const c = await p.locator('#progression-sections .grid-cell[data-index="1"]').boundingBox();
    await p.mouse.click(c.x + c.width / 2, c.y + c.height * 0.35); await p.waitForTimeout(300);
    check(await p.evaluate(() => window.app.selectedIndex) === 1, 'et elle répond : un clic choisit l\'accord');
    await p.context().close();

    console.log('\n=== L\'ancien bouton « Éditeur de notes » ===');
    // RÉÉCRIT AU RETRAIT DE L'ANCIEN SÉQUENCEUR (4a, 12/11) : #grid-zoom est masqué à l'ordinateur ; un clic qui l'atteint quand même (une page périmée qui l'afficherait encore) ouvre le
    // séquenceur du bloc « Vues » au lieu de ne rien faire. D'où ce clic de programme : aucun vrai geste n'atteint un bouton masqué.
    ({ p, errs } = await ouvrir(null));
    check(await p.evaluate(() => document.getElementById('sequenceur').hidden), 'au départ, le séquenceur est fermé');
    await p.evaluate(() => document.getElementById('grid-zoom').click()); await p.waitForTimeout(500);
    check(await p.locator('#sq-grille').isVisible(), 'un clic sur l\'ancien bouton ouvre le séquenceur');
    check(errs.length === 0, `aucune erreur JavaScript (${errs[0] || 'rien'})`);
    await b.close();
    bilan();
})().catch(e => { console.error('FATAL', e); process.exit(2); });
