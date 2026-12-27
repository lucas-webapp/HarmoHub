const { chromium } = require('playwright')
const BASE = process.env.HARMOHUB_URL || 'http://localhost:8934';;
// Retour utilisateur (3 points) :
// 1. « Je n'aime pas trop la représentation des accords voisins sous forme de petites barres.
//     Garder le séquenceur réel des accords à proximité. »
// 2. « La règle de mesure est complètement incohérente. Je rappelle qu'elle doit suivre la section
//     de grille en entier. »
// 3. « La règle de mesure doit être en dehors du quadrillage pour mieux la voir (cf. autres DAW) »
let PASS = 0, FAIL = 0;
const check = (c, l) => { if (c) { PASS++; console.log('PASS - ' + l); } else { FAIL++; console.log('FAIL - ' + l); } };

const SCR = __dirname + '/';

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
    await page.waitForTimeout(600);
}

(async () => {
    const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.googleapis|fonts\.gstatic|ERR_/.test(m.text())) errors.push('console: ' + m.text()); });

    await ouvrir(page);

    // RÉÉCRIT AU RETRAIT DE L'ANCIEN SÉQUENCEUR (4a, 12/11, « réécriture courte ») : les accords voisins en pastilles et la règle de mesures du séquenceur continu ont
    // disparu avec lui. Les trois demandes restent vraies dans le séquenceur du bloc « Vues » : (1) chaque accord de la partie montre son VRAI rythme (toute la partie,
    // les mêmes croches que le morceau) ; (2) la règle numérote les temps de façon cohérente sur toute la section, en reprenant au premier temps à chaque mesure ;
    // (3) la règle est EN DEHORS du quadrillage, au-dessus des lignes.
    const R = require('./_retrait_ancien');
    console.log('--- 1. Chaque accord de la partie montre son vrai rythme ---');
    let rr = await R.toutePartie(page);
    check(rr.ok, `toute la partie est à l'écran (${rr.detail})`);
    // RÉÉCRIT LE 27/12 (lot h) : le séquenceur montre LA LIGNE de la grille où est l'accord choisi (L1c, 14/11), pas toute la partie. On compare donc les accords montrés, puis on choisit le
    // dernier accord, sur la ligne d'après, et on recompare : à eux deux, les cinq accords sont vus. Les croches sont comparées UNE À UNE (voix et place), plus seulement leur nombre.
    const croches = () => page.evaluate(() => {
        const montres = [...new Set([...document.querySelectorAll('#sq-grille .sq-case[data-r]')].map(x => +x.dataset.c))], chords = loadProgressionSections()[0].chords;
        return montres.map(c => ({ c, juste: [...SequenceurHarmo.lireAccord(chords[c]).on].sort().join() === [...document.querySelectorAll(`#sq-grille .sq-case.on[data-c="${c}"]`)].map(x => x.dataset.v + ':' + x.dataset.k).sort().join() }));
    });
    const ligne1 = await croches();
    check(ligne1.length === 4 && ligne1.every(x => x.juste), `chaque accord de la ligne montre exactement les croches du morceau (${ligne1.map(x => x.c + ' ' + x.juste).join(', ')})`);
    await R.choisirAccord(page, 4);
    const ligne2 = await croches();
    check(ligne2.length === 1 && ligne2[0].c === 4 && ligne2[0].juste, `et ceux de la ligne suivante, quand on y choisit un accord (${ligne2.map(x => x.c + ' ' + x.juste).join(', ')})`);
    await R.choisirAccord(page, 1);
    console.log('--- 2. La règle numérote les temps, cohérente sur toute la section ---');
    const regle = await page.evaluate(() => {
        const bpb = window.app.beatsPerBar();
        const temps = [...document.querySelectorAll('#sq-grille .sq-temps')].filter(x => x.textContent).map(x => +x.textContent);
        const attendu = temps.map((_, n) => (n % bpb) + 1);
        return { temps: temps.join(''), attendu: attendu.join(''), mesures: document.querySelectorAll('#sq-grille .sq-case.mesure').length };
    });
    check(regle.temps === regle.attendu && regle.temps.length > 8, `de 1 à 4, puis de nouveau 1, sur toute la section — « ${regle.temps} »`);
    console.log('--- 3. La règle est EN DEHORS du quadrillage ---');
    const hors = await page.evaluate(() => {
        const r = Math.max(...[...document.querySelectorAll('#sq-grille .sq-temps')].map(x => x.getBoundingClientRect().bottom));
        const c = Math.min(...[...document.querySelectorAll('#sq-grille .sq-case[data-r]')].map(x => x.getBoundingClientRect().top));
        return { r: Math.round(r), c: Math.round(c) };
    });
    check(hors.r <= hors.c, `la règle finit (${hors.r}px) avant la première ligne de notes (${hors.c}px)`);
    rr = await R.plageBoucle(page);
    check(rr.ok, `dans la règle, c'est bien la règle qu'on touche : un glissé y tire la plage à boucler (${rr.detail})`);

    // RÉÉCRIT AU RETRAIT DE L'ANCIEN SÉQUENCEUR (4b, 12/11, décision « réécriture courte ») : le petit séquenceur de l'inspecteur a quitté l'ordinateur. Ce que la
    // partie gardait — compter en temps (1 2 3 4), sans bandeau superflu — est tenu par le séquenceur du bloc « Vues », dont la règle numérote chaque temps.
    console.log('--- 5. Plus de petit séquenceur ; la règle du séquenceur compte en temps (1 2 3 4) ---');
    await R.cliquer(page, '#sq-fermer');
    const petit = await R.porteInspecteurAbsente(page, 0, 0);
    check(petit.ok, `plus de porte « Séquenceur » ni de petit séquenceur dans l'inspecteur (${petit.detail})`);
    const rouvert = await R.ouvrirNouveau(page);
    const temps = await page.evaluate(() => [...document.querySelectorAll('#sq-grille .sq-temps')].map(x => x.textContent.trim()).filter(Boolean).join(''));
    check(rouvert.ok && temps.length >= 8 && /^(1234)+$/.test(temps), `le séquenceur du bloc « Vues » compte en temps, chaque mesure de 1 à 4 (${rouvert.detail} ; règle « ${temps} »)`);

    console.log('--- 6. Mobile ---');
    const mob = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    mob.on('pageerror', e => errors.push('mobile pageerror: ' + e.message));
    // RÉÉCRIT AU RETRAIT DE L'ANCIEN SÉQUENCEUR (4c, 12/11, « réécriture courte ») : la feuille « Séq. » du téléphone (sa règle de mesures, ses voisins en barres)
    // a disparu. Le séquenceur du téléphone est l'onglet Rythme du panneau d'accord : l'accord seul, sa règle compte en temps, et l'on passe à l'accord voisin
    // par ‹ › du panneau.
    await mob.goto(`${BASE}/index.html?nocache=` + Date.now(), { waitUntil: 'load', timeout: 15000 });
    await mob.evaluate(() => {
        const mk = (r, q, b) => ({ root: r, quality: q, beats: b, inversion: 0, drop: 0, octave: 3, bass: null, playStyle: 'held' });
        localStorage.setItem('myProgression', JSON.stringify({ sections: [{ title: 'Couplet', chords: [mk('C', 'maj', 4), mk('A', 'min7', 4), mk('D', 'min7', 2), mk('G', '7', 6), mk('C', 'maj7', 4)] }] }));
    });
    await mob.reload({ waitUntil: 'load' }); await mob.waitForTimeout(500);
    let rt = await R.porteTelephoneAbsente(mob);
    check(rt.ok, `téléphone : plus de feuille « Séq. » (${rt.detail})`);
    rt = await R.ouvrirRythmeTel(mob);
    check(rt.ok, `téléphone : « Séquenceur » du panneau Lecture ouvre l'onglet Rythme (${rt.detail})`);
    // 13/11, PLEIN ÉCRAN : « Toute la partie » montre tous les accords ; la règle de l'accord du panneau (le premier ici) compte 1 à 4, comme avant.
    const regleTel = await mob.evaluate(() => { const i = window.app._bulle.index; return [...document.querySelectorAll(`#pa-rythme #sq-grille .sq-temps[data-c="${i}"]`)].map(x => x.textContent).filter(Boolean).join(''); });
    check(regleTel === '1234', `téléphone : la règle de l'accord du panneau compte les temps de 1 à 4 — « ${regleTel} »`);
    rt = await R.suivantTel(mob);
    check(rt.ok, `téléphone : on passe à l'accord voisin par ‹ ›, le séquenceur le suit (${rt.detail})`);

    console.log('Errors:', JSON.stringify(errors));
    check(errors.length === 0, 'aucune erreur JavaScript');
    console.log('=== Bilan :', PASS, 'PASS /', FAIL, 'FAIL ===');
    await browser.close();
    process.exit(FAIL > 0 ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });
