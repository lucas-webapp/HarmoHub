const { chromium } = require('playwright')
const BASE = process.env.HARMOHUB_URL || 'http://localhost:8934';;
// Retour utilisateur sur l'échelle des notes à gauche du séquenceur continu :
// 1. « Mettre la vraie couleur des touches de piano (blanc-beige et noir). »
// 2. « Le nom des notes prend trop de place sur les touches. Laisser uniquement le Do avec son
//     octave. Quand je déplace ou ajoute une barre dans l'accord, tu dois faire apparaître la note
//     sur la gauche (même pendant le déplacement pour pouvoir poser la note au bon endroit). »
let PASS = 0, FAIL = 0;
const check = (c, l) => { if (c) { PASS++; console.log('PASS - ' + l); } else { FAIL++; console.log('FAIL - ' + l); } };
const SCR = __dirname + '/';
const R = require('./_retrait_ancien');

async function ouvrir(page) {
    await page.goto(`${BASE}/index.html?nocache=` + Date.now(), { waitUntil: 'load', timeout: 15000 });
    await page.waitForTimeout(200);
    await page.evaluate(() => {
        const mk = (r, q, b) => ({ root: r, quality: q, beats: b, inversion: 0, drop: 0, octave: 3, bass: null, playStyle: 'held' });
        localStorage.setItem('myProgression', JSON.stringify({ sections: [{ title: 'Couplet', chords: [
            mk('C', 'maj', 4), mk('A', 'min7', 4), mk('D', 'min7', 2), mk('G', '7', 6), mk('C', 'maj7', 4)] }] }));
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(400);
    await page.evaluate(() => window.app.editChord(0, 1));
    await page.waitForTimeout(300);
    // RÉÉCRIT AU RETRAIT DE L'ANCIEN SÉQUENCEUR (4a, 12/11) : à l'ordinateur, le séquenceur s'ouvre par le bloc « Vues ». (4c : le téléphone a sa propre scène, partie 6.)
    await page.click('#vue-sequenceur');
    await page.waitForTimeout(700);
}

(async () => {
    const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.googleapis|fonts\.gstatic|ERR_/.test(m.text())) errors.push('console: ' + m.text()); });

    await ouvrir(page);

    // RÉÉCRIT AU RETRAIT DE L'ANCIEN SÉQUENCEUR (4a, 12/11, « réécriture courte ») : l'échelle chromatique du séquenceur continu (une touche par demi-ton, le DO seul
    // nommé, le nom qui réapparaît pendant un déplacement de barre) a disparu avec lui. Le nouveau séquenceur a une ligne PAR VOIX : chaque étiquette dit sa note et son
    // octave (cahier, « Étiquettes ») et se dessine comme une touche de piano — claire pour une note naturelle, sombre pour un dièse.
    console.log('--- 1. Les étiquettes du séquenceur : la note et son octave, dessinées comme des touches ---');
    const etiq = await page.evaluate(() => [...document.querySelectorAll('#sq-grille .sq-etiq')].filter(e => e.textContent.trim()).map(e => ({ nom: e.textContent.trim(), diese: e.classList.contains('diese'), fond: getComputedStyle(e).backgroundColor })));
    console.log(JSON.stringify(etiq));
    check(etiq.length >= 3 && etiq.every(e => /^[A-G][#♯b♭]?-?\d+$/.test(e.nom)), `chaque ligne nomme sa note avec son octave — ${etiq.map(e => e.nom).join(', ')}`);
    const clair = (c) => { const m = c.match(/\d+/g).map(Number); return (m[0] + m[1] + m[2]) / 3 > 150; };
    check(etiq.filter(e => !e.diese).every(e => clair(e.fond)) && etiq.filter(e => e.diese).every(e => !clair(e.fond)), 'les notes naturelles sur une touche claire, les dièses sur une touche sombre');
    // Une note posée s'entend et porte son nom au début de sa barre (le nom n'a plus à « réapparaître » : il est écrit dans la note).
    await R.cliquer(page, '#sq-effacer');
    const vAig = await page.evaluate(() => { const e = SequenceurHarmo.lireAccord(loadProgressionSections()[0].chords[window.app.selectedIndex != null ? window.app.selectedIndex : 1]); return e.info.positions[e.info.positions.length - 1]; });
    const choisi = await page.evaluate(() => +document.querySelector('#sq-grille .sq-nom.choisi').dataset.c);
    await R.cliquer(page, `#sq-grille .sq-case[data-c="${choisi}"][data-v="${vAig}"][data-k="2"]`);
    const pose = await page.evaluate(([c, v]) => { const n = document.querySelector(`#sq-grille .sq-case[data-c="${c}"][data-v="${v}"][data-k="2"] .sq-note`); return n ? n.textContent.trim() : null; }, [choisi, vAig]);
    check(!!pose && /^[A-G][#♯b♭]?-?\d+$/.test(pose), `une note posée porte son nom au début de sa barre — « ${pose} »`);
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300);

    // RÉÉCRIT AU RETRAIT DE L'ANCIEN SÉQUENCEUR (4b, 12/11, décision « réécriture courte ») : le petit séquenceur de l'inspecteur a quitté l'ordinateur. Ce qu'il
    // gardait — une ligne par voix, des noms tous lisibles, pas de clavier chromatique — est tenu par le séquenceur du bloc « Vues » (parties 1 à 4 ci-dessus) ;
    // il reste à vérifier que la porte a bien disparu de l'inspecteur.
    console.log('--- 5. Plus de petit séquenceur dans l\'inspecteur ---');
    await R.cliquer(page, '#sq-fermer');
    const petit = await R.porteInspecteurAbsente(page, 0, 0);
    check(petit.ok, `plus de porte « Séquenceur » ni de petit séquenceur dans l'inspecteur (${petit.detail})`);

    console.log('--- 6. Téléphone ---');
    const mob = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    mob.on('pageerror', e => errors.push('mobile pageerror: ' + e.message));
    // RÉÉCRIT AU RETRAIT DE L'ANCIEN SÉQUENCEUR (4c, 12/11, « réécriture courte ») : la feuille « Séq. » du téléphone (son clavier en gouttière, ivoire) a
    // disparu. Au séquenceur de l'onglet Rythme, comme à l'ordinateur (partie 1) : chaque ligne nomme sa note avec son octave, sur une touche claire (naturelle)
    // ou sombre (dièse).
    await mob.goto(`${BASE}/index.html?nocache=` + Date.now(), { waitUntil: 'load', timeout: 15000 });
    await mob.evaluate(() => {
        const mk = (r, q, b) => ({ root: r, quality: q, beats: b, inversion: 0, drop: 0, octave: 3, bass: null, playStyle: 'held' });
        localStorage.setItem('myProgression', JSON.stringify({ sections: [{ title: 'Couplet', chords: [mk('C', 'maj', 4), mk('A', 'min7', 4), mk('F#', 'maj', 4)] }] }));
    });
    await mob.reload({ waitUntil: 'load' }); await mob.waitForTimeout(500);
    await mob.tap('.grid-cell[data-index="2"]'); await mob.waitForTimeout(400); // F♯ : une touche sombre au moins
    const rt = await R.ouvrirRythmeTel(mob);
    const etiqTel = await mob.evaluate(() => [...document.querySelectorAll('#pa-rythme #sq-grille .sq-etiq')].filter(e => e.textContent.trim()).map(e => ({ nom: e.textContent.trim(), diese: e.classList.contains('diese'), fond: getComputedStyle(e).backgroundColor })));
    console.log(JSON.stringify(etiqTel));
    // RÉÉCRIT LE 27/12 (lot h) : la partie a quatre lignes (son accord le plus riche), F♯ n'a que trois sons ; la ligne qu'il n'a pas porte un tiret. On exige donc un nom juste par voix, dans
    // l'ordre, et un tiret SEULEMENT sur une ligne dont aucune case n'est à lui.
    const attenduTel = await mob.evaluate(() => { const i = window.app._bulle.index, d = loadProgressionSections()[0].chords[i], e = SequenceurHarmo.lireAccord(d); return e.info.positions.map(v => e.info.voix[v].midi).reverse(); });
    const midiDe = (nom) => { const m = nom.match(/^([A-G])([#♯b♭]?)(-?\d+)$/); return m ? { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (/[#♯]/.test(m[2]) ? 1 : /[b♭]/.test(m[2]) ? -1 : 0) + 12 * (+m[3] + 1) : null; };
    const nommees = etiqTel.filter(e => e.nom !== '–');
    check(rt.ok && attenduTel.length === 3 && nommees.map(e => midiDe(e.nom)).join() === attenduTel.join(), `sur téléphone aussi, chaque ligne nomme sa note avec son octave (${rt.detail}) — ${nommees.map(e => e.nom).join(', ')} pour ${attenduTel.join(', ')}`);
    const videsTel = await mob.evaluate(() => new Set([...document.querySelectorAll('#pa-rythme #sq-grille .sq-case.sans-voix')].map(x => x.style.gridRowStart)).size);
    check(etiqTel.length - nommees.length === videsTel, `un tiret pour une ligne que l'accord n'a pas, et seulement là (${etiqTel.length - nommees.length} tiret(s), ${videsTel} ligne(s) sans voix)`);
    check(etiqTel.some(e => e.diese) && etiqTel.filter(e => !e.diese).every(e => clair(e.fond)) && etiqTel.filter(e => e.diese).every(e => !clair(e.fond)), 'et les mêmes touches : claires pour les naturelles, sombres pour les dièses');

    console.log('Errors:', JSON.stringify(errors));
    check(errors.length === 0, 'aucune erreur JavaScript');
    console.log('=== Bilan :', PASS, 'PASS /', FAIL, 'FAIL ===');
    await browser.close();
    process.exit(FAIL > 0 ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });
