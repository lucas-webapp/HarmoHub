// FILET DE REFONTE — Lot 0. Ce banc ne teste aucune nouveauté : il fige une EXIGENCE que la refonte
// de l'interface (volet de gauche remplacé par un inspecteur contextuel) ne doit jamais casser.
//
// Retour utilisateur, mot pour mot : « Voici ce que je veux toujours voir apparaître : nom du
// morceau, tonalité, tempo, les boutons fichier, enregistrer, import/export etc... »
//
// « TOUJOURS » se décline en quatre situations, et c'est là que le risque est réel : la refonte fait
// APPARAÎTRE ET DISPARAÎTRE des blocs selon la sélection. Un élément peut donc rester dans le DOM,
// garder une taille non nulle, et pourtant devenir inatteignable — poussé hors de l'écran par un
// panneau qui vient de s'ouvrir, ou recouvert par lui. Le banc éprouve donc les quatre cas :
//     ordinateur / mode Ajout      ordinateur / mode Modification
//     téléphone  / mode Ajout      téléphone  / mode Modification
//
// ET IL NE SE CONTENTE PAS DU RECTANGLE. Trois questions séparées, parce que chacune a sa propre
// façon de tomber :
//   1. l'élément a-t-il une surface ? (display:none, hauteur 0 — la panne la plus grossière)
//   2. cette surface est-elle DANS la fenêtre ? (poussé sous le pli par un panneau plus haut —
//      c'est exactement le défaut déjà signalé pour les boutons du bas : « Ne sont pas descendus en
//      bas de page », ils étaient bien là, simplement hors de vue)
//   3. le clic l'atteint-il ? (document.elementFromPoint en son centre — un panneau flottant
//      posé PAR-DESSUS laisse le rectangle intact et vole quand même tous les clics ; c'est le
//      risque propre au « panneau volant » du séquenceur qu'on s'apprête à ajouter)
//
// AUCUN clic préalable n'est autorisé pour révéler ces éléments : « toujours voir » veut dire à
// l'ouverture, sans rien déplier. C'est pour ça que la tonalité et le tempo sont lus sur la ligne de
// résumé (aujourd'hui la barre-résumé du téléphone, #song-summary-tel-ton / -bpm), et non sur les réglages qu'elle déplie.
const { chromium, devices } = require('playwright');
const creerHarnais = require('./_harness');
const { dblclickHorsNom } = require('./_geste_accord');
const { plan, check, exiger, bilan } = creerHarnais('Filet : ce qui doit TOUJOURS rester visible');
const BASE = process.env.HARMOHUB_URL || 'http://localhost:8934';

// Les sept choses nommées par l'utilisateur. Le libellé sert au message d'échec : il doit parler de
// la FONCTION (« le nom du morceau »), pas de l'adresse technique, pour rester lisible dans deux ans.
//
// LOT 3 DE LA REFONTE : sur ORDINATEUR, le nom du morceau, Enregistrer et le menu du morceau (fichiers, importer, exporter) vivent dans la
// barre du haut — fixe, donc visible par construction, y compris pendant une modification. Les boutons fichiers / importer / exporter ne sont
// plus des boutons posés à côté du titre : ils sont des ENTRÉES du menu que le titre ouvre (la maquette validée par l'utilisateur). « Les
// toujours voir » devient donc : le titre est visible et cliquable, ET son menu, une fois ouvert, offre les trois entrées visibles et
// atteignables. Sur TÉLÉPHONE c'est pareil depuis le lot 10a (voir TELEPHONE plus bas).
// LOT 6a : sur ORDINATEUR, la ligne de résumé de la carte Morceau a laissé sa place à la rangée de réglages au-dessus de la grille (la puce
// « Tonalité C majeur ») et à la barre de lecture du bas (le tempo, lot 2). Les deux se lisent sans rien déplier, comme le résumé avant elles.
const BUREAU = [
    ['#tb-titre',         'le nom du morceau (le titre de la barre du haut)'],
    ['#tb-save',          'le bouton enregistrer'],
    ['#rangee-reglages .rr-puce[data-puce="tonalite"]', 'la tonalité'],
    ['#bl-tempo',         'le tempo'],
];
const BUREAU_MENU = [
    ['#tb-menu [data-tb-action="mes-morceaux"]', 'le bouton fichiers (« Mes morceaux… » du menu)'],
    ['#file-menu-btn',                           'le bouton « Fichiers » (importer, exporter et sauvegarde depuis le lot C, 25/12)'],
];
// LOT 10a : le téléphone a la même barre du haut (titre, Enregistrer, menu du morceau), à 44px ; la carte Morceau a perdu son en-tête. Les sept
// adresses d'origine (#song-select, #song-files…) n'y sont donc plus à l'écran : on éprouve les mêmes que l'ordinateur — le titre et Enregistrer
// visibles, le menu qui offre fichiers, importer et exporter.
// LOT 10c : la tonalité et le tempo se lisent sur la barre-résumé du téléphone (« C majeur · 120 BPM · 4/4 · Droit · Piano »), en tête, sans rien
// déplier — l'ancien résumé de la carte (#song-summary-key / -bpm) ne s'affiche plus.
const TELEPHONE = [
    ['#tb-titre',         'le nom du morceau (le titre de la barre du haut)'],
    ['#tb-save',          'le bouton enregistrer'],
    ['#song-summary-tel-ton', 'la tonalité'],
    ['#song-summary-tel-bpm', 'le tempo'],
];

const seed = () => {
    const mk = (r, q, b) => ({ root: r, quality: q, beats: b, inversion: 0, drop: 0, octave: 3, bass: null, playStyle: 'held' });
    const song = {
        id: 'filet-visible-1', name: 'Morceau du filet', bpm: 120, timeSig: '4/4', groove: 'straight',
        sections: [{ title: 'Couplet', chords: [mk('C', 'maj7', 4), mk('F', 'maj', 4), mk('G', '7', 4)] }],
    };
    localStorage.setItem('harmohubSongs', JSON.stringify([song]));
    localStorage.setItem('harmohubCurrentSongId', song.id);
    localStorage.setItem('myProgression', JSON.stringify({ sections: song.sections }));
};

// Rendu dans la page : les trois questions posées d'un coup, pour un seul aller-retour.
const auditer = (liste) => liste.map(([sel, nom]) => {
    const el = document.querySelector(sel);
    if (!el) return { nom, sel, present: false };
    const r = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    const surface = r.width > 0 && r.height > 0 && st.display !== 'none' && st.visibility !== 'hidden' && +st.opacity > 0.05;
    // Marge de 1px : un élément qui affleure exactement le bord n'est pas un défaut.
    const dansFenetre = r.top >= -1 && r.left >= -1 && r.bottom <= window.innerHeight + 1 && r.right <= window.innerWidth + 1;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const dessus = (cx >= 0 && cy >= 0 && cx <= window.innerWidth && cy <= window.innerHeight)
        ? document.elementFromPoint(cx, cy) : null;
    // « Atteignable » = ce qui répond au centre est l'élément lui-même, un de ses enfants, ou un de
    // ses parents (cas normal d'un <select> ou d'un bouton dont l'étiquette occupe le centre).
    const atteignable = !!dessus && (dessus === el || el.contains(dessus) || dessus.contains(el));
    const voleur = atteignable ? null : (dessus ? (dessus.id ? '#' + dessus.id : dessus.className || dessus.tagName) : 'rien');
    return { nom, sel, present: true, surface, dansFenetre, atteignable, voleur,
             rect: { t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) },
             vh: window.innerHeight };
});

async function eprouver(page, contexte, liste) {
    const res = await page.evaluate(auditer, liste);
    for (const r of res) {
        if (!r.present) { check(false, `${contexte} — ${r.nom} : introuvable dans la page (${r.sel})`); continue; }
        const ok = r.surface && r.dansFenetre && r.atteignable;
        let pourquoi = '';
        if (!r.surface) pourquoi = 'aucune surface visible';
        else if (!r.dansFenetre) pourquoi = `hors de la fenêtre (haut ${r.rect.t}, bas ${r.rect.b}, fenêtre ${r.vh}px)`;
        else if (!r.atteignable) pourquoi = `recouvert : le clic atteint ${r.voleur}`;
        check(ok, `${contexte} — ${r.nom} est visible et cliquable${ok ? '' : ' — ' + pourquoi}`);
    }
    return res;
}

// Ouvre le menu du morceau (un VRAI clic sur le titre) et rend la liste à éprouver. Le menu reste ouvert le temps de l'audit ; l'appel
// suivant le referme d'abord (second clic sur le titre) pour ne pas fausser la mesure suivante.
async function ouvrirMenu(page, liste) {
    if (await page.evaluate(() => !document.getElementById('tb-menu').hidden)) await page.click('#tb-titre');
    await page.click('#tb-titre');
    await page.waitForTimeout(250);
    return liste;
}
async function fermerMenu(page) {
    if (await page.evaluate(() => !document.getElementById('tb-menu').hidden)) { await page.click('#tb-titre'); await page.waitForTimeout(150); }
}

(async () => {
    plan(28); // (4 + 3) × 2 situations, à l'ordinateur comme au téléphone
    const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    const erreurs = [];

    // ---------- ORDINATEUR ----------
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('pageerror', e => erreurs.push('ordinateur : ' + e.message));
    await page.goto(`${BASE}/index.html?nocache=` + Date.now(), { waitUntil: 'load' });
    await page.waitForTimeout(300);
    await page.evaluate(seed);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(500);

    exiger(await page.evaluate(() => window.app && window.app.appMode === 'add'), 'ordinateur : on démarre bien en mode Ajout (aucun accord sélectionné)');
    await eprouver(page, 'ordinateur, mode Ajout', BUREAU);
    await eprouver(page, 'ordinateur, mode Ajout, menu du morceau ouvert', await ouvrirMenu(page, BUREAU_MENU));

    // Mode Modification par un VRAI geste sur un accord : c'est lui qui fait apparaître le panneau
    // d'édition, donc lui qui peut recouvrir ou repousser le reste.
    // LOT 6b : sur ordinateur, « clic = sélectionne et ouvre la bulle », et le COMMENT il sonne (la carte Accord, le mode Modification) s'ouvre
    // depuis la bulle, par « Réglages du son » — le double-clic, lui, retape le nom. C'est donc ce geste-là, réel, qui fait apparaître le panneau
    // d'édition, et lui qui pourrait recouvrir ou repousser le reste.
    await fermerMenu(page);
    await dblclickHorsNom(page, '.grid-cell:not(.grid-cell-add)'); // point B : le double-clic ouvre la bulle (un clic seul fait entendre l'accord) ; B2 (12/11) : hors du texte du nom, que le double-clic retape
    await page.waitForTimeout(300);
    await page.click('#bulle-accord [data-bulle="onglet"][data-valeur="voicing"]');
    await page.waitForTimeout(450);
    exiger(await page.evaluate(() => window.app.appMode === 'edit'), 'ordinateur : le clic sur un accord fait bien entrer en mode Modification');
    await eprouver(page, 'ordinateur, mode Modification', BUREAU);
    await eprouver(page, 'ordinateur, mode Modification, menu du morceau ouvert', await ouvrirMenu(page, BUREAU_MENU));
    await page.close();

    // ---------- TÉLÉPHONE ----------
    const ctx = await browser.newContext({ ...devices['iPhone 13'] });
    const m = await ctx.newPage();
    m.on('pageerror', e => erreurs.push('téléphone : ' + e.message));
    await m.goto(`${BASE}/index.html?nocache=` + Date.now(), { waitUntil: 'load' });
    await m.waitForTimeout(300);
    await m.evaluate(seed);
    await m.reload({ waitUntil: 'load' });
    await m.waitForTimeout(600);

    await eprouver(m, 'téléphone, mode Ajout', TELEPHONE);
    await eprouver(m, 'téléphone, mode Ajout, menu du morceau ouvert', await ouvrirMenu(m, BUREAU_MENU));
    await fermerMenu(m);

    // Sur téléphone, le geste est un VRAI toucher (dispatchTouchEvent via CDP) : un
    // element.dispatchEvent(new TouchEvent(...)) ne synthétise PAS les évènements pointeur dans
    // Chromium, et le banc passerait à côté de tout le code de sélection.
    // Double-TAP, dans la fenêtre de 420ms que reconnaît isSecondTap, et hors du symbole (bas de la
    // case) pour la même raison que sur ordinateur.
    const cdp = await ctx.newCDPSession(m);
    const boite = await m.locator('.grid-cell').first().boundingBox();
    if (exiger(!!boite, 'téléphone : une case d\'accord est atteignable au doigt')) {
        const x = boite.x + boite.width / 2, y = boite.y + boite.height * 0.85;
        for (let i = 0; i < 2; i++) {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            if (i === 0) await m.waitForTimeout(120);
        }
        await m.waitForTimeout(500);
        // Point B de la refonte du séquenceur : le double toucher OUVRE le panneau d'accord à mi-hauteur ; « Réglages du son » l'agrandit, c'est la Modification.
        await m.click('#pa-son-btn'); await m.waitForTimeout(500);
    }
    const modeTel = await m.evaluate(() => window.app.appMode);
    check(modeTel === 'edit', `téléphone : double toucher puis « Réglages du son » font entrer en mode Modification — mode ${modeTel}`);
    await eprouver(m, 'téléphone, mode Modification', TELEPHONE);
    // Le panneau d'accord couvre la bande du bas, donc « Fichiers » : « Mes morceaux » (qui porte aussi les sauvegardes) reste atteignable par le titre,
    // et « Fichiers » revient dès que le panneau est fermé.
    await eprouver(m, 'téléphone, mode Modification, menu du morceau ouvert', await ouvrirMenu(m, BUREAU_MENU.slice(0, 1)));
    await fermerMenu(m);
    await m.keyboard.press('Escape'); await m.waitForTimeout(500);
    await eprouver(m, 'téléphone, panneau d\'accord refermé', BUREAU_MENU.slice(1));

    check(erreurs.length === 0, `aucune erreur JavaScript pendant le parcours — ${erreurs.join(' | ') || 'aucune'}`);
    await browser.close();
    bilan();
})().catch(e => { console.error('FATAL', e); process.exit(2); });
