// CE QUE VEUT DIRE UN DEGRÉ (27/12, lot 4 de la revue) : les EXPLICATIONS elles-mêmes, passées au crible sur les douze fondamentales, tous les types d'accords et les sept modes. Les gestes
// (survol, réglage, téléphone) sont dans tests/e2e/grille/degres-expliques.spec.ts.
//
// CE QUI SE TIENT : une explication fausse est pire que pas d'explication — un musicien ne pardonne pas « Fa mineur, sous-dominante de Do : prépare Sol » là où c'est un emprunt.
const { chromium } = require('playwright');
const { check, plan, bilan } = require('./_harness')('degrés expliqués');

plan(11);
const BASE = process.env.HARMOHUB_URL || 'http://localhost:8934';

(async () => {
    const nav = await chromium.launch();
    const p = await nav.newPage({ viewport: { width: 1440, height: 900 } });
    const erreurs = [];
    p.on('pageerror', e => erreurs.push(e.message));
    await p.addInitScript(() => sessionStorage.setItem('cc_accueil_vu', '1'));
    await p.goto(`${BASE}/index.html`);
    await p.waitForFunction(() => !!window.app);
    const dit = (ton, mode, liste) => p.evaluate(([t, m, l]) => l.map(x => { const [r, q] = x.split(' '); const e = expliquerDegre(t, m, r, q); return e && `${e.titre} | ${e.texte}`; }), [ton, mode, liste]);

    // 1. Le balayage : toujours une réponse, courte, sans trou ni « undefined », et rien pour « N.C. ».
    const tout = await p.evaluate(() => {
        const mauvais = []; let n = 0, plusLong = 0;
        for (const mode of Object.keys(MODE_SCALES)) for (const t of ['C', 'F#', 'A#']) for (const r of NOTES) for (const q of Object.keys(CHORD_INTERVALS)) {
            const e = expliquerDegre(t, mode, r, q); n++;
            if (q === 'nc') { if (e) mauvais.push(`${t} ${mode} ${r}nc`); continue; }
            const s = e ? `${e.titre} ${e.texte}` : '';
            plusLong = Math.max(plusLong, s.length);
            if (!e || !e.titre || !/\.$/.test(e.texte) || /undefined|null|NaN|#/.test(s)) mauvais.push(`${t} ${mode} ${r}${q} → ${s}`);
        }
        return { n, mauvais: mauvais.slice(0, 4), plusLong };
    });
    check(tout.n > 10000 && !tout.mauvais.length, `${tout.n} combinaisons expliquées, aucune vide ni bancale — ${JSON.stringify(tout.mauvais)}`);
    check(tout.plusLong <= 95, `la plus longue tient en deux petites lignes : ${tout.plusLong} signes`);

    // 2. Do majeur, les sept degrés : ce que dit n'importe quel manuel.
    const M = await dit('C', 'maj', ['C maj7', 'D min7', 'E min7', 'F maj7', 'G dom7', 'A min7', 'B m7b5']);
    check(/^Tonique/.test(M[0]) && /^Sous-dominante \| Prépare G/.test(M[1]) && /^Proche de la tonique.*Am/.test(M[2]) && /^Sous-dominante.*G/.test(M[3]) && /^Dominante \|.*revenir sur C\.$/.test(M[4]) && /^Relatif mineur/.test(M[5]) && /^Sensible.*C\.$/.test(M[6]),
        `les sept degrés de Do majeur — ${M.map(x => x.split(' | ')[0]).join(', ')}`);
    // 3. La mineur, avec son V majeur et sa sensible diminuée, qui ne sont PAS dans la gamme naturelle.
    const m = await dit('A', 'min', ['A min', 'B m7b5', 'C maj', 'D min', 'E dom7', 'E min', 'F maj', 'G maj', 'G# dim7']);
    check(/^Tonique/.test(m[0]) && /Prépare E/.test(m[1]) && /^Relatif majeur/.test(m[2]) && /^Sous-dominante/.test(m[3]) && /^Dominante \|.*Am\.$/.test(m[4]) && /^Dominante douce/.test(m[5]) && /mène souvent à G\./.test(m[6]) && /^Sous-tonique.*C/.test(m[7]) && /^Sensible.*Am\.$/.test(m[8]),
        `les degrés de La mineur — ${m.map(x => x.split(' | ')[0]).join(', ')}`);
    // 4. Les dominantes secondaires visent le bon accord, nommé comme dans la tonalité.
    const s = await dit('C', 'maj', ['D dom7', 'E dom7', 'A dom9', 'B dom7', 'C dom7']);
    check(/^Dominante de G \|.*G, le V\.$/.test(s[0]) && /^Dominante de Am \|.*le vi\.$/.test(s[1]) && /^Dominante de Dm/.test(s[2]) && /^Dominante de Em/.test(s[3]) && /^Dominante de F \|.*blues/.test(s[4]), `les dominantes secondaires — ${s.map(x => x.split(' | ')[0]).join(', ')}`);
    // 5. Les emprunts au ton du même nom.
    const e = await dit('C', 'maj', ['F min', 'A# maj', 'G# maj7', 'D# maj', 'G min']);
    check(e.every(x => /^Emprunté à Cm \| Couleur plus sombre/.test(x)), `les emprunts à Do mineur — ${e.map(x => x.split(' | ')[0]).join(', ')}`);
    const eA = await dit('A', 'min', ['A maj', 'D maj']);
    check(eA.every(x => /^Emprunté à A \| Couleur plus claire/.test(x)), `et ceux de La mineur à La majeur — ${eA.join(' ; ')}`);
    // 6. Hors de la gamme : passage, substitution, napolitain.
    const h = await dit('C', 'maj', ['C# dim7', 'F# dim7', 'C# dom7', 'C# maj', 'D maj', 'E maj']);
    check(/^Accord de passage.*Dm\.$/.test(h[0]) && /^Accord de passage.*G\.$/.test(h[1]) && /^Dominante de substitution.*vers C\.$/.test(h[2]) && /^Accord napolitain.*prépare G\.$/.test(h[3]) && /Pousse vers G/.test(h[4]) && /Pousse vers Am/.test(h[5]),
        `hors de la gamme — ${h.join(' ; ')}`);
    // 7. Sus et accord de puissance : pas de tierce, le degré garde son rôle.
    const x = await dit('C', 'maj', ['G sus4', 'G power', 'C power', 'D power']);
    check(/^Dominante/.test(x[0]) && /^Dominante/.test(x[1]) && /^Tonique/.test(x[2]) && /^Sous-dominante/.test(x[3]), `sans tierce — ${x.map(y => y.split(' | ')[0]).join(', ')}`);
    // 8. Les noms suivent l'armure (Mi♭, pas Ré♯) et les modes disent l'accord qui les fait entendre.
    const b = await dit('D#', 'maj', ['A# dom7', 'F dom7']), d = await dit('D', 'dorian', ['G maj', 'C maj', 'D min']);
    check(/E♭/.test(b[0]) && /B♭/.test(b[1]) && /^Couleur du mode.*D dor/.test(d[0]) && /^7e degré/.test(d[1]) && /^Tonique/.test(d[2]), `bémols et modes — ${[...b, ...d].join(' ; ')}`);
    check(!erreurs.length, `aucune erreur de page — ${erreurs.slice(0, 2).join(' / ')}`);
    await nav.close();
    bilan();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
