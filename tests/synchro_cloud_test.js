// LA SYNCHRO CLOUD (voir firebase-sync.js).
//
// Le vrai SDK Firebase ne peut pas être joint depuis un banc (pas de compte Google, pas de réseau
// vers gstatic). On intercepte donc les trois scripts du SDK et on sert un FAUX SDK minimal : un
// « nuage » qui tient dans une clé localStorage préfixée `__fbsync_` (donc ignorée par la synchro
// elle-même), une identité fixée par le banc, et des écouteurs de snapshot déclenchables à la main.
// Ce qu'on éprouve, c'est la LOGIQUE de firebase-sync.js, pas Firebase.
//
// LES RISQUES QUE CE BANC GARDE :
//   - premier lien d'un appareil qui a déjà des données ET d'un compte qui en a déjà : on DEMANDE,
//     on n'écrase jamais en silence sur la foi d'un horodatage ;
//   - aucune boucle d'écriture (adopter une version distante ne doit pas la renvoyer) ;
//   - les clés techniques `__fbsync_*` ne partent jamais dans le nuage ;
//   - déconnecté, plus rien ne part.
const { chromium } = require('playwright');
const BASE = process.env.HARMOHUB_URL || 'http://localhost:8934';
const { check, exiger, plan, bilan } = require('./_harness')('synchro cloud');

plan(30);

// ---- Le faux SDK, servi à la place des scripts gstatic -------------------------------------------
const FAUX_SDK = `
(function () {
    var NUAGE = '__fbsync_fake_cloud', USER = '__fbsync_fake_user', COMPTES = '__fbsync_fake_stats';
    function lire(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
    function ecrire(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
    function stats() { return lire(COMPTES) || { sets: 0, gets: 0, unsub: 0 }; }
    function bump(champ) { var s = stats(); s[champ]++; ecrire(COMPTES, s); }
    var ecouteurs = [], authCbs = [];
    var docRef = {
        get: function () {
            bump('gets');
            var d = lire(NUAGE);
            return Promise.resolve({ exists: !!d, data: function () { return d; } });
        },
        set: function (obj) { bump('sets'); ecrire(NUAGE, obj); return Promise.resolve(); },
        onSnapshot: function (ok) {
            ecouteurs.push(ok);
            return function () { bump('unsub'); ecouteurs = ecouteurs.filter(function (f) { return f !== ok; }); };
        }
    };
    var chaine = { collection: function () { return chaine; }, doc: function (id) { return id === 'harmohub' ? docRef : chaine; } };
    var authObj = {
        onAuthStateChanged: function (cb) { authCbs.push(cb); setTimeout(function () { cb(lire(USER)); }, 0); },
        signOut: function () { localStorage.removeItem(USER); authCbs.forEach(function (cb) { cb(null); }); return Promise.resolve(); },
        signInWithPopup: function () { return Promise.resolve(); }
    };
    window.firebase = {
        initializeApp: function () {},
        auth: Object.assign(function () { return authObj; }, { GoogleAuthProvider: function () {} }),
        firestore: function () { return chaine; }
    };
    // Prises du banc : simuler un autre appareil qui écrit dans le nuage.
    window.__nuage = function () { return lire(NUAGE); };
    window.__stats = stats;
    window.__poserNuage = function (obj) { ecrire(NUAGE, obj); };
    window.__snapshot = function (obj, enAttente) {
        ecouteurs.slice().forEach(function (f) {
            f({ exists: !!obj, metadata: { hasPendingWrites: !!enAttente }, data: function () { return obj; } });
        });
    };
    window.__nbEcouteurs = function () { return ecouteurs.length; };
    window.__deconnecter = function () { return authObj.signOut(); };
})();`;

// Initialisation propre à chaque scénario, jouée UNE SEULE fois (le rechargement doit retrouver l'état
// laissé par la synchro, pas le réinitialiser). sessionStorage compte aussi les chargements : c'est
// la seule trace qu'un `location.reload()` a eu lieu.
const INIT = (config) => `
(function () {
    var cfg = ${JSON.stringify(config)};
    var n = Number(sessionStorage.getItem('__charges') || 0);
    sessionStorage.setItem('__charges', String(n + 1));
    window.__confirms = [];
    window.confirm = function (m) { window.__confirms.push(m); return ${config.confirmer}; };
    if (sessionStorage.getItem('__amorce')) return;
    sessionStorage.setItem('__amorce', '1');
    localStorage.clear();
    Object.keys(cfg.local || {}).forEach(function (k) { localStorage.setItem(k, cfg.local[k]); });
    if (cfg.meta) localStorage.setItem('__fbsync_meta_harmohub', JSON.stringify({ updatedAt: cfg.meta }));
    if (cfg.nuage) localStorage.setItem('__fbsync_fake_cloud', JSON.stringify(cfg.nuage));
    if (cfg.user) localStorage.setItem('__fbsync_fake_user', JSON.stringify(cfg.user));
})();`;

const USER = { uid: 'u1', displayName: 'Testeur', email: 't@example.org' };
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

async function ouvrir(navigateur, config) {
    const contexte = await navigateur.newContext({ viewport: { width: 1300, height: 950 } });
    await contexte.route(/gstatic\.com\/firebasejs\/.*firebase-app-compat\.js/, (r) =>
        r.fulfill({ contentType: 'application/javascript', body: FAUX_SDK }));
    await contexte.route(/gstatic\.com\/firebasejs\/.*(auth|firestore)-compat\.js/, (r) =>
        r.fulfill({ contentType: 'application/javascript', body: '' }));
    await contexte.addInitScript(INIT(config));
    const page = await contexte.newPage();
    const erreurs = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await page.goto(`${BASE}/index.html?nocache=` + Date.now(), { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(900);
    page.erreurs = erreurs;
    page.contexte = contexte;
    return page;
}
const charges = (p) => p.evaluate(() => Number(sessionStorage.getItem('__charges')));
const ls = (p, k) => p.evaluate((k) => localStorage.getItem(k), k);
const nuageData = (p) => p.evaluate(() => (window.__nuage() || {}).data);

(async () => {
    const navigateur = await chromium.launch();
    let p;

    // 1. Sans compte connecté : le mode local ne change pas, rien ne part.
    p = await ouvrir(navigateur, { local: { a: '1' } });
    await p.evaluate(() => localStorage.setItem('b', '2'));
    await attendre(1900);
    exiger(await p.evaluate(() => typeof window.__nuage === 'function'), 'le faux SDK est bien en place (le banc éprouve la vraie logique)');
    check((await p.evaluate(() => window.__nuage())) === null, '1. non connecté : rien n\'est envoyé dans le nuage');
    check((await p.evaluate(() => window.__stats().sets)) === 0, '1. non connecté : aucune écriture distante');
    check((await p.evaluate(() => document.getElementById('google-signin-btn').title)).includes('Se connecter'), '1. le bouton invite à se connecter');
    await p.contexte.close();

    // 2. Amorce : compte vierge en ligne, appareil jamais lié → on pousse l'existant, sans question.
    p = await ouvrir(navigateur, { local: { morceauA: 'x' }, user: USER });
    await attendre(600);
    check((await p.evaluate(() => window.__confirms.length)) === 0, '2. amorce : aucune question quand le nuage est vide');
    check((await nuageData(p) || {}).morceauA === 'x', '2. amorce : les données locales sont envoyées dans le nuage');
    check(await charges(p) === 1, '2. amorce : pas de rechargement inutile');
    check(await p.evaluate(() => document.getElementById('google-signin-btn').classList.contains('sync-synced')), '2. amorce : le bouton passe à « synchronisé »');
    await p.contexte.close();

    // 3. Conflit au premier lien, l'utilisateur choisit la version EN LIGNE.
    p = await ouvrir(navigateur, { local: { local: 'ici' }, user: USER, confirmer: true,
        nuage: { data: { enligne: 'la-bas' }, updatedAt: 1700000000000 } });
    await attendre(900);
    check(await charges(p) === 2, '3. conflit / en ligne : la page est rechargée pour relire l\'état');
    check(await ls(p, 'enligne') === 'la-bas' && await ls(p, 'local') === null, '3. conflit / en ligne : le local est remplacé par le nuage');
    await p.contexte.close();

    // 4. Conflit au premier lien, l'utilisateur garde CET APPAREIL.
    p = await ouvrir(navigateur, { local: { local: 'ici' }, user: USER, confirmer: false,
        nuage: { data: { enligne: 'la-bas' }, updatedAt: 1700000000000 } });
    await attendre(900);
    check((await p.evaluate(() => window.__confirms.length)) === 1, '4. conflit / local : une question est posée, une seule');
    check((await nuageData(p) || {}).local === 'ici' && !('enligne' in ((await nuageData(p)) || {})), '4. conflit / local : le nuage reçoit la version de l\'appareil');
    check(await ls(p, 'local') === 'ici', '4. conflit / local : les données locales sont intactes');
    check(await charges(p) === 1, '4. conflit / local : pas de rechargement');
    await p.contexte.close();

    // 5. Appareil déjà lié, nuage plus ancien : synchro silencieuse, le local gagne.
    p = await ouvrir(navigateur, { local: { v: 'recent' }, meta: 2000000000000, user: USER,
        nuage: { data: { v: 'vieux' }, updatedAt: 1700000000000 } });
    await attendre(600);
    check((await p.evaluate(() => window.__confirms.length)) === 0, '5. appareil déjà lié : aucune question');
    check((await nuageData(p) || {}).v === 'recent', '5. appareil déjà lié : le plus récent (local) est envoyé');
    await p.contexte.close();

    // 6. Appareil déjà lié, nuage plus récent : adopté, rechargement, aucune question.
    p = await ouvrir(navigateur, { local: { v: 'vieux' }, meta: 1700000000000, user: USER,
        nuage: { data: { v: 'recent' }, updatedAt: 2000000000000 } });
    await attendre(900);
    check(await ls(p, 'v') === 'recent', '6. nuage plus récent : adopté sur l\'appareil lié');
    check(await charges(p) === 2, '6. nuage plus récent : la page se recharge');
    check((await p.evaluate(() => window.__confirms.length)) === 0, '6. nuage plus récent : aucune question à un appareil déjà lié');
    await p.contexte.close();

    // 7-9. Une modification locale part avec un délai ; les clés techniques ne partent jamais ; une
    // suppression se propage.
    p = await ouvrir(navigateur, { local: { base: '1' }, user: USER });
    await attendre(600);
    const setsAvant = await p.evaluate(() => window.__stats().sets);
    await p.evaluate(() => localStorage.setItem('nouveau', 'oui'));
    await attendre(300);
    check((await nuageData(p)).nouveau === undefined, '7. modification locale : n\'est pas envoyée instantanément (délai de regroupement)');
    await attendre(1700);
    check((await nuageData(p)).nouveau === 'oui', '7. modification locale : arrive dans le nuage après le délai');
    check((await p.evaluate(() => window.__stats().sets)) === setsAvant + 1, '7. une rafale = une seule écriture');
    check(Object.keys(await nuageData(p)).every((k) => k.indexOf('__fbsync_') !== 0), '8. les clés techniques __fbsync_* ne partent jamais dans le nuage');
    await p.evaluate(() => localStorage.removeItem('base'));
    await attendre(1900);
    check(!('base' in (await nuageData(p))), '9. une suppression locale se propage au nuage');

    // 10. Mise à jour reçue en direct d'un autre appareil.
    await p.evaluate(() => window.__snapshot({ data: { autre: 'appareil' }, updatedAt: Date.now() + 100000 }, false));
    await p.waitForTimeout(900);
    check(await ls(p, 'autre') === 'appareil', '10. mise à jour distante en direct : adoptée');
    check(await charges(p) === 2, '10. mise à jour distante en direct : la page se recharge pour la relire');
    // 13. Pas de boucle : adopter ne renvoie rien.
    const setsApres = await p.evaluate(() => window.__stats().sets);
    await attendre(2000);
    check((await p.evaluate(() => window.__stats().sets)) === setsApres, '13. adopter une version distante ne déclenche aucun renvoi (pas de boucle)');

    // 11. L'écho de notre propre écriture (écriture en attente) est ignoré.
    const c0 = await charges(p);
    await p.evaluate(() => window.__snapshot({ data: { echo: 'x' }, updatedAt: Date.now() + 500000 }, true));
    await attendre(500);
    check(await charges(p) === c0 && await ls(p, 'echo') === null, '11. l\'écho de notre propre écriture est ignoré');
    // 12. Une version distante plus ancienne est ignorée.
    await p.evaluate(() => window.__snapshot({ data: { vieux: 'x' }, updatedAt: 1 }, false));
    await attendre(500);
    check(await charges(p) === c0 && await ls(p, 'vieux') === null, '12. une version distante plus ancienne est ignorée');

    // 14. Déconnexion : l'écoute s'arrête et plus rien ne part.
    check((await p.evaluate(() => window.__nbEcouteurs())) === 1, '14. connecté : un seul écouteur actif');
    await p.evaluate(() => window.__deconnecter());
    await attendre(300);
    check((await p.evaluate(() => window.__nbEcouteurs())) === 0, '14. déconnecté : l\'écoute distante est arrêtée');
    const sets14 = await p.evaluate(() => window.__stats().sets);
    await p.evaluate(() => localStorage.setItem('apres', 'deco'));
    await attendre(1900);
    check((await p.evaluate(() => window.__stats().sets)) === sets14, '14. déconnecté : une modification locale ne part pas');
    check(p.erreurs.length === 0, 'aucune erreur JavaScript pendant tout le scénario' + (p.erreurs.length ? ' : ' + p.erreurs[0] : ''));
    await p.contexte.close();

    await navigateur.close();
    bilan();
})();
