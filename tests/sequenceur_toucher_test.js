// LE SÉQUENCEUR AU DOIGT, avec de vrais gestes tactiles (évènements du protocole DevTools). Réécrit le 24/12.
//
// LES RETOURS : 12/11, « problème d'interférence entre scroll horizontal et création / modification d'une note » ; 24/12, « la vue saute, les consignes pour créer ou modifier des barres ne
// sont pas claires, je fais beaucoup d'erreurs entre le scroll et la mise en place d'une barre ». La réponse du 12/11 (tout glissé défile, un mode « Dessiner » à allumer pour tracer, un
// toucher sur une note l'efface) est remplacée par une seule règle : de haut en bas on défile, de côté on agit sur les notes, un toucher choisit.
//
// CE QUE LE BANC TIENT : les cases et leurs poignées laissent défiler de haut en bas seulement, la règle garde `none` (on y trace la plage à boucler) ; un glissé vertical ne change aucune
// note ; un glissé de côté dans le vide trace UNE note tenue ; un toucher pose une croche ou choisit la note ; l'appui long ouvre son menu ; la page ne défile pas derrière.
const { chromium } = require('playwright');
const { check, exiger, plan, bilan } = require('./_harness')('séquenceur au doigt');
const { estBruitReseau } = require('./_harness');

plan(20);

const BASE = process.env.HARMOHUB_URL || 'http://localhost:8934';
const graine = () => {
    const mk = (r, q, b = 4) => ({ root: r, quality: q, beats: b, inversion: 0, drop: 'none', octave: 3, bass: null, playStyle: 'held' });
    const S = [{ title: 'Couplet', chords: [mk('C', 'maj7'), mk('A', 'min7'), mk('D', 'min7'), mk('G', 'dom7')] }];
    localStorage.setItem('harmohubSongs', JSON.stringify([{ id: 's1', name: 'Démo', savedAt: Date.now(), sections: S }]));
    localStorage.setItem('harmohubCurrentSongId', 's1');
    localStorage.setItem('myProgression', JSON.stringify({ sections: S }));
    sessionStorage.setItem('cc_accueil_vu', '1');
};

(async () => {
    const nav = await chromium.launch();
    const erreurs = [];
    const ctx = await nav.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    p.on('pageerror', e => erreurs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !estBruitReseau(m.text()) && !/AudioContext/.test(m.text())) erreurs.push('console: ' + m.text()); });
    const cdp = await ctx.newCDPSession(p);
    await p.goto(`${BASE}/index.html`); await p.evaluate(graine); await p.reload(); await p.waitForTimeout(1000);

    const toucher = async (sel, ms = 450) => { const r = await p.locator(sel).boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(ms); };
    const centre = async (sel) => { const r = await p.locator(sel).boundingBox(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; };
    const caseSq = (v, k) => `#sq-grille .sq-case[data-c="0"][data-v="${v}"][data-k="${k}"]`;
    const etat = () => p.evaluate(() => {
        const d = loadProgressionSections()[0].chords[0];
        const e = SequenceurHarmo.lireAccord(d);
        const par = (v) => { const r = []; for (let k = 0; k < e.info.croches; k++) if (e.on.has(v + ':' + k)) r.push(k); return r.join(','); };
        return { pos: e.info.positions.map(par), soude: [...e.soude].length, positions: e.info.positions, notes: e.on.size };
    });
    const lateral = () => p.evaluate(() => document.getElementById('sq-grille').scrollLeft);
    const defile = () => p.evaluate(() => scrollY + [...document.querySelectorAll('#panneau-accord, #panneau-accord *')].reduce((s, x) => s + x.scrollTop, 0));
    const menu = () => p.evaluate(() => { const m = document.getElementById('sq-menu-note'); return m.hidden ? null : Object.fromEntries([...m.querySelectorAll('button')].map(b => [b.dataset.sqActe, !b.disabled])); });
    const geste = async (points, attente = 0) => {
        // Un doigt : appui, (attente), déplacements, relâchement — évènements tactiles réels envoyés au navigateur.
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [points[0]] });
        if (attente) await p.waitForTimeout(attente);
        for (const q of points.slice(1)) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [q] }); await p.waitForTimeout(30); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await p.waitForTimeout(400);
    };

    // Le séquenceur dans le panneau d'accord, sur le premier accord (« Plaqué » : une longue note par voix).
    const b0 = await p.locator('#progression-sections .grid-cell[data-section="0"][data-index="0"]').boundingBox();
    await p.touchscreen.tap(b0.x + b0.width / 2, b0.y + b0.height - 6); await p.waitForTimeout(600);
    await toucher('#bl-plus'); await toucher('#pl-notes', 800);
    let e = await etat();
    exiger(e.notes === 32 && e.soude === 28, `le panneau Rythme est ouvert sur un accord « Plaqué » (${e.notes} croches, ${e.soude} soudures)`);
    const v0 = e.positions[0], v2 = e.positions[2], v3 = e.positions[3]; // v3 : la ligne du haut ; v2 : celle d'en dessous (les deux seules visibles à 664 px)

    console.log('\n=== A. La grille laisse défiler ===');
    const ta = await p.evaluate(() => { const s = q => getComputedStyle(document.querySelector('#sq-grille ' + q)).touchAction; return { vide: s('.sq-case'), poignee: s('.sq-bord'), regle: s('.sq-temps') }; });
    check(ta.vide === 'pan-y' && ta.poignee === 'pan-y' && ta.regle === 'none', `cases et poignées laissent défiler de haut en bas (${ta.vide}, ${ta.poignee}), la règle garde « none » pour tracer la boucle (${ta.regle})`);

    console.log('\n=== B. De haut en bas, le doigt défile et ne touche à aucune note ===');
    // « Toutes les notes » : assez de lignes pour défiler à 664 px (les quatre voix, elles, tiennent maintenant à l'écran).
    await toucher('#sq-vue-notes');
    const avant = await etat();
    const d0 = await defile();
    const c = await p.evaluate(() => { const g = document.getElementById('sq-grille').getBoundingClientRect(); return { x: Math.round(g.left + 200), y: Math.round(g.bottom - 24) }; });
    await geste([{ x: c.x, y: c.y }, ...Array.from({ length: 8 }, (_, i) => ({ x: c.x, y: c.y - 14 * (i + 1) }))]);
    await geste([{ x: c.x, y: c.y - 110 }, ...Array.from({ length: 8 }, (_, i) => ({ x: c.x, y: c.y - 110 + 5 * (i + 1) }))]);
    const d1 = await defile();
    e = await etat();
    check(d1 !== d0, `un glissé vertical qui part d'une case fait défiler (${d0} → ${d1} px)`);
    check(JSON.stringify(e.pos) === JSON.stringify(avant.pos) && e.soude === avant.soude, `et ne change aucune note (${e.notes} croches, ${e.soude} soudures)`);
    await toucher('#sq-vue-voix');
    const l0 = await lateral();

    console.log('\n=== C. Un toucher choisit la note ou pose une croche ===');
    await toucher(caseSq(v3, 3));
    e = await etat();
    check(e.pos[3] === '0,1,2,3,4,5,6,7' && await p.locator('#sq-grille .sq-case.sq-sel').count() === 8, `un toucher sur une note longue la choisit, sans l'effacer (${e.pos[3]})`);
    await toucher('#sq-note-effacer');
    e = await etat();
    check(e.pos[3] === '' && e.pos[0] === '0,1,2,3,4,5,6,7', `« Effacer » l'enlève EN ENTIER (${e.pos[3]}), les autres voix ne bougent pas`);
    await toucher(caseSq(v3, 2)); await toucher(caseSq(v3, 3));
    e = await etat();
    check(e.pos[3] === '2,3' && e.soude === 28 - 7, `deux touchers côte à côte : deux croches, pas une note tenue (${e.pos[3]}, ${e.soude} soudures)`);

    console.log('\n=== D. L\'appui long ouvre le menu de la note ===');
    const cl = await centre(caseSq(v2, 4));
    await geste([{ x: cl.x, y: cl.y }], 650);
    let m = await menu();
    exiger(m !== null, 'le doigt resté posé sur une note ouvre son menu');
    check(m.scinder === true && m.supprimer === true, `Scinder la note et Supprimer la note sont proposés (${JSON.stringify(m)})`);
    check((await etat()).pos[2] === '0,1,2,3,4,5,6,7', 'et rien n\'a bougé à la levée du doigt (la note n\'est pas enlevée)');
    await toucher('#sq-menu-note [data-sq-acte="scinder"]');
    e = await etat();
    check(e.soude === 28 - 7 - 1 && await menu() === null, `« Scinder la note » au doigt : la note se coupe à cette croche (${e.soude} soudures), le menu se ferme`);

    console.log('\n=== E. De côté, dans le vide : le doigt trace UNE note tenue, sans mode à allumer ===');
    check(!await p.locator('#sq-dessin').isVisible(), 'le crayon « Dessiner » n\'est plus au téléphone');
    await toucher('#sq-note-fini');
    const y0 = await defile();
    const p1 = await centre(caseSq(v3, 5)), p2 = await centre(caseSq(v3, 7));
    const trait = [{ x: p1.x, y: p1.y }];
    for (let i = 1; i <= 6; i++) trait.push({ x: Math.round(p1.x + (p2.x - p1.x) * i / 6), y: p1.y + (i % 2 ? 3 : -3) });
    await geste(trait);
    e = await etat();
    check(e.pos[3] === '2,3,5,6,7', `de la croche 6 à la 8 : le trait pose les croches traversées (${e.pos[3]})`);
    const soudee = await p.evaluate((v) => { const d = loadProgressionSections()[0].chords[0]; const s = SequenceurHarmo.lireAccord(d).soude; return [5, 6, 7].map(k => s.has(v + ':' + k)).join(','); }, v3);
    check(soudee === 'false,true,true', `d'un trait : une seule note tenue de trois croches (${soudee})`);
    check(await defile() === y0 && await lateral() === l0, 'et ni la page ni la grille n\'ont défilé pendant le trait');
    console.log('\n=== F. Plein écran : la page ne défile pas derrière le séquenceur ===');
    // 13/11, retour de l'utilisateur : « au lieu de scroller sur le séquenceur, c'est l'arrière-plan qui défile ». Mesuré à 390 × 844 : le contenu du panneau tient en entier, `.pa-corps` n'a
    // rien à défiler et `overscroll-behavior: contain` ne retient que ce qui défile : le glissé passait à la page (61 → 163 px en un geste).
    const ctxf = await nav.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const pf = await ctxf.newPage();
    pf.on('pageerror', e => erreurs.push(e.message));
    const cdpf = await ctxf.newCDPSession(pf);
    await pf.goto(`${BASE}/index.html`); await pf.evaluate(graine); await pf.reload(); await pf.waitForTimeout(1000);
    const tapf = async (sel) => { const r = await pf.locator(sel).boundingBox(); await pf.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await pf.waitForTimeout(500); };
    const b1 = await pf.locator('#progression-sections .grid-cell[data-section="0"][data-index="0"]').boundingBox();
    await pf.touchscreen.tap(b1.x + b1.width / 2, b1.y + b1.height - 6); await pf.waitForTimeout(600);
    await tapf('#bl-plus'); await tapf('#pl-notes'); await pf.waitForTimeout(700);
    const glissef = async (x0, y0, dy) => {
        await cdpf.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
        for (let i = 1; i <= 10; i++) { await cdpf.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0, y: Math.round(y0 + dy * i / 10) }] }); await pf.waitForTimeout(20); }
        await cdpf.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await pf.waitForTimeout(500);
    };
    const hors = await pf.evaluate(() => { const c = document.querySelector('.pa-corps'); return { page: scrollY, tient: c.scrollHeight <= c.clientHeight, verrou: getComputedStyle(document.body).overflow }; });
    const cg = await pf.locator('#sq-grille .sq-case[data-c="0"][data-r="1"][data-k="2"]').boundingBox();
    await glissef(Math.round(cg.x + cg.width / 2), Math.round(cg.y + cg.height / 2), -100);
    await glissef(Math.round(cg.x + cg.width / 2), Math.round(cg.y + cg.height / 2), 100);
    check(hors.tient && await pf.evaluate(() => scrollY) === hors.page, `à 844 px le panneau tient en entier (rien à défiler) ET un glissé sur la grille, vers le haut puis vers le bas, ne fait pas défiler la page (${hors.page} → ${await pf.evaluate(() => scrollY)} px)`);
    await glissef(195, 400, -150);
    check(await pf.evaluate(() => scrollY) === hors.page, 'ni un glissé sur la barre d\'outils');
    check(hors.verrou === 'hidden', `la page est figée tant que l'onglet Rythme est ouvert (overflow ${hors.verrou})`);
    await tapf('#pa-quel [data-bulle="fermer"]');
    check(await pf.evaluate(() => getComputedStyle(document.body).overflow) !== 'hidden', 'et elle est rendue à la fermeture du panneau');
    await ctxf.close();

    check(erreurs.length === 0, `aucune erreur de page${erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''}`);
    await ctx.close();
    await nav.close();
    bilan();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
