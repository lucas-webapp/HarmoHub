// LES DIAGRAMMES DE GUITARE, VÉRIFIÉS (28/12) : « Prends le temps de bien vérifier les diagrammes à la guitare, et de proposer les plus logiques en nombre suffisant et adéquat ».
//
// CE QUE LE RELEVÉ MONTRAIT AVANT : le chercheur comptait un doigt par corde et refusait qu'un doigt se pose devant l'index ; presque tous les barrés de recueil étaient donc écartés
// (Csus4 x-3-5-5-6-3, C9 x-3-2-3-3-3), des fragments de trois cordes passaient devant l'accord entier, C/E n'ouvrait pas sur 0-3-2-0-1-0, et un renversement pouvait commencer par
// une forme injouable (une corde à vide sous une main à la 10e case).
//
// CE QUE LE BANC TIENT : A. chaque forme du recueil, relue NOTE À NOTE dans les douze tons ; B. les formes que tout guitariste attend, à la bonne place ; C. tout ce qui est proposé se
// pose vraiment (règle de la main réécrite ici, sans appeler celle de l'appli) ; D. assez de propositions, sans remplissage ; E. à l'écran, de vrais gestes : le doigt à plat se voit,
// Ré ouvert n'a pas de barré ; F. au téléphone, le même premier doigté.
const { chromium } = require('playwright');
const { check, exiger, plan, bilan } = require('./_harness')('recueil de guitare');
const { estBruitReseau } = require('./_harness');
const BASE = process.env.HARMOHUB_URL || 'http://localhost:8934';

// Ce qu'un guitariste attend en ouvrant l'accord : [ton, qualité, basse, formes attendues en tête, dans l'ordre].
const ATTENDUS = [
    ['C', 'maj', null, ['x-3-2-0-1-0', 'x-3-5-5-5-3', '8-10-10-9-8-8']], ['G', 'maj', null, ['3-2-0-0-0-3', '3-5-5-4-3-3']], ['D', 'maj', null, ['x-x-0-2-3-2', 'x-5-7-7-7-5']],
    ['A', 'maj', null, ['x-0-2-2-2-0', '5-7-7-6-5-5']], ['E', 'maj', null, ['0-2-2-1-0-0']], ['F', 'maj', null, ['1-3-3-2-1-1']], ['B', 'min', null, ['x-2-4-4-3-2', '7-9-9-7-7-7']],
    ['A', 'min', null, ['x-0-2-2-1-0', '5-7-7-5-5-5']], ['E', 'min', null, ['0-2-2-0-0-0']], ['D', 'min', null, ['x-x-0-2-3-1']], ['F#', 'min', null, ['2-4-4-2-2-2']],
    ['G', 'dom7', null, ['3-2-0-0-0-1', '3-5-3-4-3-3']], ['C', 'dom7', null, ['x-3-2-3-1-0']], ['D', 'dom7', null, ['x-x-0-2-1-2']], ['A', 'dom7', null, ['x-0-2-0-2-0']],
    ['B', 'dom7', null, ['x-2-1-2-0-2']], ['C', 'maj7', null, ['x-3-2-0-0-0']], ['F', 'maj7', null, ['x-x-3-2-1-0']], ['A', 'min7', null, ['x-0-2-0-1-0']],
    ['C', 'sus4', null, ['x-3-3-0-1-1']], ['D', 'sus4', null, ['x-x-0-2-3-3']], ['D', 'sus2', null, ['x-x-0-2-3-0']], ['A', 'sus2', null, ['x-0-2-2-0-0']], ['E', 'sus4', null, ['0-2-2-2-0-0']],
    ['C', 'dom9', null, ['x-3-2-3-3-3']], ['E', 'dom7s9', null, []], ['C', 'six9', null, ['x-3-2-2-3-3']], ['G', 'power', null, ['3-5-5-x-x-x']],
    ['C', 'maj', 'E', ['0-3-2-0-1-0']], ['D', 'maj', 'F#', ['2-0-0-2-3-2']], ['G', 'maj', 'B', ['x-2-0-0-3-3']], ['A', 'min', 'G', ['3-0-2-2-1-0']], ['F', 'maj', 'A', ['x-0-3-2-1-1']],
];
// Les types courants : au moins quatre propositions dans la plupart des tons ; ailleurs trois, et deux pour les accords altérés les plus rares.
const COURANTS = ['maj', 'min', 'dom7', 'maj7', 'min7'];
plan(23);

(async () => {
    const nav = await chromium.launch();
    const erreurs = [];
    const ouvrir = async (viewport, mobile) => {
        const ctx = await nav.newContext({ viewport, hasTouch: !!mobile, isMobile: !!mobile });
        const p = await ctx.newPage();
        p.on('pageerror', e => erreurs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !estBruitReseau(m.text()) && !/AudioContext/.test(m.text())) erreurs.push('console: ' + m.text()); });
        await p.goto(`${BASE}/index.html`);
        await p.evaluate(() => {
            const mk = (r, q, bass = null) => ({ root: r, quality: q, beats: 4, inversion: 0, drop: 'none', octave: 3, bass, playStyle: 'held' });
            const S = [{ title: 'Couplet', chords: [mk('C', 'dom9'), mk('D', 'maj'), mk('F', 'maj'), mk('C', 'maj', 'E')] }];
            localStorage.setItem('harmohubSongs', JSON.stringify([{ id: 's1', name: 'Démo', savedAt: Date.now(), sections: S }]));
            localStorage.setItem('harmohubCurrentSongId', 's1');
            localStorage.setItem('myProgression', JSON.stringify({ sections: S }));
            sessionStorage.setItem('cc_accueil_vu', '1');
        });
        await p.reload(); await p.waitForTimeout(900);
        return p;
    };
    const p = await ouvrir({ width: 1440, height: 900 });

    console.log('\n=== A. Chaque forme du recueil, note à note, dans les douze tons ===');
    const recueil = await p.evaluate(() => {
        const CORDES = [40, 45, 50, 55, 59, 64], pc = m => ((m % 12) + 12) % 12, defauts = [];
        let formes = 0, ouvertes = 0;
        const juger = (nom, cases, rootPc, ivs, bassePc) => {
            const midis = cases.map((c, i) => (c == null ? null : CORDES[i] + c)).filter(m => m != null), pcs = new Set(midis.map(pc));
            const accord = new Set(ivs.map(iv => pc(rootPc + iv.semi))); accord.add(bassePc);
            // Un 13 ou un m11 n'écrit pas sa quinte (l'appli ne la joue pas au piano), mais elle y est sous-entendue : La 13 se joue x-0-2-0-2-2. Pas quand la quinte est altérée (♭5, #5, #11, ♭13).
            if (!ivs.some(iv => [6, 7, 8, 18, 20].includes(iv.semi))) accord.add(pc(rootPc + 7));
            const ou = `${nom} [${cases.map(c => (c == null ? 'x' : c)).join('-')}]`;
            if ([...pcs].some(n => !accord.has(n))) defauts.push(`${ou} : note étrangère`);
            if (pc(Math.min(...midis)) !== bassePc) defauts.push(`${ou} : la note grave n'est pas la bonne`);
            // Ce qu'un guitariste laisse tomber : la quinte juste dès quatre notes ; et, sous une 11e ou une 13e, les barreaux de l'empilement (9e, 11e). Jamais la tierce, la septième ni ce qui nomme l'accord.
            const semis = ivs.map(iv => iv.semi), haut = Math.max(...semis);
            const dispense = s => (accord.size >= 4 && s === 7) || (haut >= 20 && (s === 14 || s === 17)) || (haut === 17 && s === 14);
            const manque = semis.filter(s => !pcs.has(pc(rootPc + s)) && !dispense(s));
            if (manque.length) defauts.push(`${ou} : il manque ${manque.join(' ')}`);
        };
        Object.keys(CHORD_INTERVALS).filter(q => q !== 'nc').forEach(q => NOTES.forEach((root, r) => commonGuitarShapes(root, q).forEach(f => { formes++; juger(root + q, f, r, CHORD_INTERVALS[q], r); })));
        Object.entries(GUITAR_FORMES_OUVERTES).forEach(([cle, f]) => {
            const [accord, basse] = cle.split('/'), [root, q] = accord.split(':'); ouvertes++;
            juger(cle, f.split(' ').map(c => (c === 'x' ? null : +c)), NOTES.indexOf(root), CHORD_INTERVALS[q], NOTES.indexOf(basse || root));
        });
        const sans = Object.keys(CHORD_INTERVALS).filter(q => q !== 'nc' && NOTES.some(r => !commonGuitarShapes(r, q).length));
        return { formes, ouvertes, defauts, sans };
    });
    exiger(recueil.formes > 1000 && recueil.ouvertes > 80, `le recueil : ${recueil.formes} formes posées dans les douze tons, ${recueil.ouvertes} formes ouvertes`);
    check(recueil.defauts.length === 0, `aucune note étrangère, la bonne note grave, aucun degré important oublié (${recueil.defauts.length}) ${recueil.defauts.slice(0, 4).join(' / ')}`);
    check(recueil.sans.length === 0, `chaque type d'accord a au moins une forme de recueil dans tous les tons — sans : ${recueil.sans.join(' ') || 'aucun'}`);

    console.log('\n=== B. Les formes que tout guitariste attend, à leur place ===');
    const listes = await p.evaluate((cas) => cas.map(([r, q, b]) => guitarFingeringsForChord(new Chord(r, q, 4, 0, 'none', 3, b, null, []), null).map(f => f.map(e => (e ? e.fret : 'x')).join('-'))), ATTENDUS);
    const rates = ATTENDUS.map(([r, q, b, formes], i) => (formes.every((f, k) => listes[i][k] === f) ? null : `${r}${q}${b ? '/' + b : ''} : ${listes[i].slice(0, 3).join(' ')} au lieu de ${formes.join(' ')}`)).filter(Boolean);
    check(rates.length === 0, `${ATTENDUS.length} accords ouvrent sur la forme de recueil (${rates.length} écart) ${rates.slice(0, 4).join(' / ')}`);

    console.log('\n=== C. Tout ce qui est proposé se pose vraiment ===');
    const main = await p.evaluate(() => {
        const defauts = [], n = {}, cle = f => f.map(e => (e ? e.fret : 'x')).join('-');
        // La main, réécrite sans appeler l'appli : l'index à plat sur la case la plus basse s'il n'y a pas de corde à vide sous lui ni au-dessus ; un autre doigt tient deux cordes voisines, ou
        // trois et plus en bout de forme ; jamais à plat sous une corde à vide.
        const doigts = (f) => {
            const c = f.map(e => (e ? e.fret : null)), tenues = c.filter(x => x > 0);
            if (!tenues.length) return 0;
            const bas = Math.min(...tenues), de = c.indexOf(bas), a = c.lastIndexOf(bas), vide = i => c.slice(i + 1).includes(0), bout = 5 - c.slice().reverse().findIndex(x => x != null);
            let total = a > de && !c.slice(de).includes(0) ? 1 : c.filter(x => x === bas).length;
            for (let i = 0; i < 6; i++) {
                if (!(c[i] > bas)) continue;
                let k = i; while (k < 5 && c[k + 1] === c[i]) k++;
                total += k > i && !vide(k) && (k === i + 1 || k === bout) ? 1 : k - i + 1;
                i = k;
            }
            return total;
        };
        const mm = (f) => { const t = f.filter(e => e && e.fret > 0).map(e => e.fret); return t.length ? 650 * (2 ** (-Math.min(...t) / 12) - 2 ** (-Math.max(...t) / 12)) : 0; };
        const juger = (nom, accord, large) => guitarFingeringsForChord(accord, null).forEach(f => {
            const ou = `${nom} [${cle(f)}]`, i = f.map((e, k) => (e ? k : -1)).filter(k => k >= 0), t = f.filter(e => e && e.fret > 0).map(e => e.fret);
            const trous = i[i.length - 1] - i[0] + 1 - i.length;
            if (doigts(f) > 4) defauts.push(`${ou} : ${doigts(f)} doigts`);
            if (mm(f) > (large ? 130 : 100)) defauts.push(`${ou} : main ouverte de ${Math.round(mm(f))} mm`);
            if (trous > 1 || (trous === 1 && i[1] - i[0] === 1)) defauts.push(`${ou} : corde étouffée au milieu`);
            if (f.some(e => e && e.fret === 0) && t.length && Math.max(...t) > 4) defauts.push(`${ou} : corde à vide sous une main haute`);
        });
        const types = Object.keys(CHORD_INTERVALS).filter(q => q !== 'nc');
        NOTES.forEach(r => types.forEach(q => {
            const c = new Chord(r, q, 4, 0, 'none', 3, null, null, []);
            n[r + ':' + q] = guitarFingeringsForChord(c, null).length;
            juger(r + q, c, n[r + ':' + q] <= 2);
        }));
        ['maj', 'min', 'dom7', 'maj7', 'min7'].forEach(q => NOTES.forEach(r => {
            [1, 2, 3].forEach(inv => { const c = new Chord(r, q, 4, inv, 'none', 3, null, null, []); if (inv < c.getIntervals().length) juger(`${r}${q} R${inv}`, c, false); });
            NOTES.forEach(b => { if (b !== r) juger(`${r}${q}/${b}`, new Chord(r, q, 4, 0, 'none', 3, b, null, []), false); });
        }));
        return { defauts, n };
    });
    check(main.defauts.length === 0, `quatre doigts, une main qui tient, pas de corde étouffée au milieu, pas de corde à vide sous une main haute (${main.defauts.length}) ${main.defauts.slice(0, 5).join(' / ')}`);

    console.log('\n=== D. Assez de propositions, sans remplissage ===');
    const nb = Object.entries(main.n), courants = nb.filter(([k]) => COURANTS.includes(k.split(':')[1]));
    const moyenne = courants.reduce((t, [, v]) => t + v, 0) / courants.length;
    check(nb.every(([, v]) => v >= 2 && v <= 6), `chaque accord a de 2 à 6 diagrammes (réglage de départ : 6 au plus) — hors borne : ${nb.filter(([, v]) => v < 2 || v > 6).map(([k]) => k).slice(0, 5).join(' ') || 'aucun'}`);
    check(nb.filter(([, v]) => v < 3).length <= 15, `presque tous en ont trois ou plus (${nb.filter(([, v]) => v < 3).length} accords rares n'en ont que deux, sur ${nb.length})`);
    check(courants.every(([, v]) => v >= 3) && moyenne >= 4.5, `accords courants : jamais moins de trois, ${moyenne.toFixed(1)} en moyenne`);
    const puissance = await p.evaluate(() => NOTES.map(r => guitarFingeringsForChord(new Chord(r, 'power', 4, 0, 'none', 3, null, null, []), null).length));
    check(puissance.every(n => n >= 2 && n <= 3), `un accord de puissance se limite à ses deux ou trois formes (${puissance.join(' ')})`);

    console.log('\n=== E. À l\'écran, de vrais gestes ===');
    if ((await p.getAttribute('#toggle-viz-guitar', 'aria-pressed')) !== 'true') await p.click('#toggle-viz-guitar');
    const choisir = async (n) => { await p.click(`#progression-sections .chord-grid[data-section="0"] .grid-cell[data-index="${n}"]`); await p.waitForTimeout(450); };
    const lire = (racine) => p.evaluate((sel) => {
        const svg = document.querySelector(sel);
        if (!svg) return null;
        const b = svg.getBoundingClientRect(), v = svg.viewBox.baseVal, tous = [...svg.querySelectorAll('circle')].filter(c => +c.getAttribute('r') > 5);
        const points = [...new Map(tous.map(c => [c.getAttribute('cx') + '|' + c.getAttribute('cy'), c])).values()];   // une pastille = plusieurs cercles superposés (halo, reflet)
        const barres = [...svg.querySelectorAll('rect')].filter(r => +r.getAttribute('rx') > 3).map(r => { const x = r.getBoundingClientRect(); return points.filter(c => { const q = c.getBoundingClientRect(), cx = q.x + q.width / 2, cy = q.y + q.height / 2; return cx > x.left && cx < x.right && cy > x.top && cy < x.bottom; }).length; });
        return { points: points.length, barres, l: b.width, v: v.width };
    }, racine);
    await choisir(0);
    const c9 = await lire('#guitar-viz svg');
    exiger(c9 && c9.points === 5, `C9 : le diagramme montre les cinq cordes tenues (${c9 && c9.points})`);
    check(c9.barres.length === 1 && c9.barres[0] === 3, `C9 (x-3-2-3-3-3) : l'annulaire à plat sur trois cordes est dessiné (${JSON.stringify(c9.barres)})`);
    check(/^1\/[3-6]$/.test(await p.textContent('#guitar-nav-label')), `le compteur annonce ses propositions (« ${await p.textContent('#guitar-nav-label')} »)`);
    await p.click('#guitar-nav-label'); await p.waitForTimeout(250);
    const pop = await p.evaluate(() => [...document.querySelectorAll('#guitar-doigtes-pop .doigte-choix')].length);
    check(pop === await p.evaluate(() => window.app.guitarFingerings.length), `« Voir tous les doigtés » les montre tous (${pop})`);
    const cible = await p.evaluate(() => window.app.guitarFingerings[1].map(e => (e ? e.fret : 'x')).join('-'));
    await p.locator('#guitar-doigtes-pop .doigte-choix').nth(1).click(); await p.waitForTimeout(250);
    check(cible === '8-10-8-9-8-10' && (await p.textContent('#guitar-nav-label')).startsWith('2/'), `le deuxième doigté choisi est le barré de la 8e case (${cible})`);
    check((await lire('#guitar-viz svg')).barres.length === 1, 'et son barré d\'index est dessiné');
    await choisir(1);
    const re = await lire('#guitar-viz svg');
    check(re.barres.length === 0, `Ré ouvert (x-x-0-2-3-2) : aucun barré, un doigt par corde (${JSON.stringify(re.barres)})`);
    await choisir(2);
    check((await lire('#guitar-viz svg')).barres.length === 1, 'Fa (1-3-3-2-1-1) : un seul barré, l\'index');
    await choisir(3);
    check(await p.evaluate(() => window.app.guitarFingerings[0].map(e => (e ? e.fret : 'x')).join('-')) === '0-3-2-0-1-0', 'Do sur basse Mi : la forme ouverte, le mi grave à vide');
    // Le numéro de case se lit même quand un doigt tient la corde grave (Sol au barré de la 3e case : le « 3 » était à moitié caché).
    const chevauche = await p.evaluate(() => {
        const boite = document.createElement('div'); boite.style.cssText = 'position:fixed;left:0;top:0;width:158px'; document.body.appendChild(boite);
        const f = shapeToByString([3, 5, 5, 4, 3, 3], 'G', 'maj'); boite.innerHTML = window.app.buildGuitarDiagramSVG(f);
        const t = [...boite.querySelectorAll('text')].find(x => x.textContent === '3').getBBox(), c = [...boite.querySelectorAll('circle')].filter(x => /gdot/.test(x.getAttribute('fill'))).map(x => +x.getAttribute('cy') + 8.5);
        const haut = +[...boite.querySelectorAll('text')].find(x => x.textContent === '3').getAttribute('y') - 7.3, r = { haut, bas: Math.max(...c), fin: t.y + t.height * 0.8, hauteur: boite.querySelector('svg').viewBox.baseVal.height }; boite.remove(); return r;
    });
    check(chevauche.haut >= chevauche.bas && chevauche.fin <= chevauche.hauteur + 1, `le numéro de case passe sous la pastille de la corde grave et reste dans le dessin (${chevauche.haut.toFixed(1)} ≥ ${chevauche.bas}, ${chevauche.fin.toFixed(1)} ≤ ${chevauche.hauteur})`);
    // Le réglage « Nb diagrammes » suit : à 2, deux propositions, les mêmes qu'en tête de liste.
    const avant = await p.evaluate(() => guitarFingeringsForChord(new Chord('C', 'maj', 4, 0, 'none', 3, null, null, []), null).slice(0, 2).map(f => f.map(e => (e ? e.fret : 'x')).join('-')).join(' '));
    const deux = await p.evaluate(() => { GUITAR_MAX_SUGGESTIONS = 2; const l = guitarFingeringsForChord(new Chord('C', 'maj', 4, 0, 'none', 3, null, null, []), null).map(f => f.map(e => (e ? e.fret : 'x')).join('-')).join(' '); GUITAR_MAX_SUGGESTIONS = 6; return l; });
    check(deux === avant, `réglé sur 2, l'appli garde les deux premières (${deux})`);

    console.log('\n=== F. Au téléphone ===');
    const tel = await ouvrir({ width: 390, height: 844 }, true);
    check(await tel.evaluate(() => guitarFingeringsForChord(new Chord('C', 'dom9', 4, 0, 'none', 3, null, null, []), null)[0].map(e => (e ? e.fret : 'x')).join('-')) === 'x-3-2-3-3-3', 'à 390 px : C9 ouvre sur le même doigté');
    check(await tel.locator('#progression-sections .chord-grid[data-section="0"] .grid-cell').count() >= 4 && await tel.evaluate(() => document.getElementById('guitar-doigtes-pop').hidden), 'à 390 px : la grille est là et la popover des doigtés reste fermée');
    check(erreurs.length === 0, 'aucune erreur de page ni de console' + (erreurs.length ? ' : ' + erreurs.slice(0, 2).join(' | ') : ''));
    await nav.close();
    bilan();
})().catch(e => { console.log('FATAL', e); process.exit(1); });
