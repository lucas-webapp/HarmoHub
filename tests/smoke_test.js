// L'APPLI DÉMARRE : le banc le plus court, joué à chaque balayage ciblé.
// RÉÉCRIT LE 27/12 (lot h) : il imprimait ses erreurs sans les compter (« sans verdict »). Il dit maintenant ce que « démarrer » veut dire : aucune erreur, l'appli construite, la grille
// dessinée, chaque bouton visible nommé, et un vrai clic qui répond.
const { chromium } = require('playwright');
const { check, exiger, plan, bilan } = require('./_harness')('l\'appli démarre');
const { estBruitReseau } = require('./_harness');
const BASE = process.env.HARMOHUB_URL || 'http://localhost:8934';

plan(12);

(async () => {
    const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    for (const [nom, viewport] of [['ordinateur', { width: 1440, height: 900 }], ['téléphone', { width: 390, height: 844 }]]) {
        console.log(`\n=== ${nom} ===`);
        const page = await browser.newPage({ viewport });
        const erreurs = [];
        page.on('pageerror', e => erreurs.push(e.message));
        page.on('console', m => { if (m.type() === 'error' && !estBruitReseau(m.text()) && !/AudioContext/.test(m.text())) erreurs.push('console: ' + m.text()); });
        await page.goto(`${BASE}/index.html`, { waitUntil: 'load' });
        await page.evaluate(() => {
            const mk = (root, quality) => ({ root, quality, beats: 4, inversion: 0, drop: 'none', octave: 3, bass: null, playStyle: 'held' });
            localStorage.setItem('myProgression', JSON.stringify({ sections: [{ title: 'Couplet', chords: [mk('C', 'maj7'), mk('A', 'min7')] }] }));
            sessionStorage.setItem('cc_accueil_vu', '1');
        });
        await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(800);
        exiger(await page.evaluate(() => !!window.app), 'l\'appli est construite');
        const cases = await page.evaluate(() => [...document.querySelectorAll('#progression-sections .grid-cell[data-index]')].filter(c => c.getBoundingClientRect().width > 0).map(c => c.textContent.trim()));
        check(cases.length === 2 && /C/.test(cases[0]) && /A/.test(cases[1]), `la grille montre les deux accords du morceau (${cases.length})`);
        const manquants = await page.evaluate(() => ['play-prog', 'stop', 'tb-titre', 'tb-save', 'open-settings', 'global-undo-btn'].filter(id => { const e = document.getElementById(id); return !e || e.getBoundingClientRect().width === 0; }));
        check(manquants.length === 0, `Lecture, Stop, titre, Enregistrer, Paramètres et Annuler sont à l'écran (${manquants.join(', ') || 'tous'})`);
        const muets = await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.getBoundingClientRect().width > 0 && !(b.textContent.trim() || b.title || b.getAttribute('aria-label') || b.getAttribute('aria-labelledby'))).map(b => b.id || b.className));
        check(muets.length === 0, `chaque bouton visible a un nom (${muets.join(', ') || 'tous'})`);
        await page.click('#open-settings'); await page.waitForTimeout(300);
        check(await page.locator('.settings-tabs').isVisible(), 'un clic sur Paramètres ouvre la fenêtre');
        await page.click('#settings-close'); await page.waitForTimeout(200);
        check(erreurs.length === 0, `aucune erreur JavaScript (${erreurs.slice(0, 3).join(' | ') || 'rien'})`);
        await page.close();
    }
    await browser.close();
    bilan();
})().catch(e => { console.error('FATAL', e); process.exit(2); });
