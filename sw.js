// HORS LIGNE (28/12, lot 7) : garde une copie COMPLÈTE de l'appli, pour qu'elle s'ouvre sans réseau (salle de répétition, cave, scène). Les morceaux, eux, sont déjà dans le navigateur.
//
// DEUX RÈGLES, pour ne jamais montrer une vieille version à quelqu'un qui a du réseau, ni un mélange de deux versions :
//   • la PAGE vient toujours du réseau quand il répond (4 secondes au plus), la copie ne sert que s'il ne répond pas ;
//   • les FICHIERS qu'elle demande (script.js?v=…) viennent de la copie si l'adresse exacte y est, version comprise. Une page neuve demande des adresses neuves : elles partent au réseau.
// La copie se refait en entier à côté de l'ancienne, qui n'est jetée qu'une fois la neuve finie : une coupure au milieu laisse l'ancienne, qui marche.
const PREFIXE = 'harmohub-appli-', EXTERNES = 'harmohub-externes', MARQUE = '__complete';   // l'espace des copies est partagé avec les autres applis du même site : préfixe obligatoire
const BASE = new URL('./', self.location);
const PAGES = ['index.html', 'paroles.html'];
const DELAI_PAGE = 4000, AGE_MAX = 24 * 3600 * 1000;
const HOTES_APPLI = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];         // le SDK Firebase et la police
const HOTES_SONS = ['tonejs.github.io'];                                                      // les notes du piano : gardées au fur et à mesure qu'on les joue

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { if (e.data === 'garder') e.waitUntil(garder()); });

// La dernière copie finie. Relue à chaque réveil du gardien, que le navigateur endort entre deux pages.
let courante = null;
async function copieCourante() {
    if (courante) return courante;
    const noms = (await caches.keys()).filter(n => n.startsWith(PREFIXE)).sort().reverse();
    for (const n of noms) { const c = await caches.open(n); if (await c.match(new URL(MARQUE, BASE), { ignoreVary: true })) { courante = c; courante.nom = n; return c; } }
    return null;
}

let enCours = null;
function garder() { return enCours || (enCours = faireCopie().catch(e => console.warn('Copie hors ligne remise à plus tard :', e)).finally(() => { enCours = null; })); }

async function faireCopie() {
    const pages = [];
    for (const p of PAGES) {
        const url = new URL(p, BASE).href, r = await fetch(url, { cache: 'no-cache' });
        if (!r.ok) throw new Error(`${p} : ${r.status}`);
        pages.push({ url, texte: await r.clone().text(), reponse: r });
    }
    const avant = await copieCourante();
    if (avant) {
        const memes = await Promise.all(pages.map(async p => { const r = await avant.match(p.url, { ignoreVary: true }); return !!r && await r.text() === p.texte; }));
        const age = Date.now() - Number(avant.nom.slice(PREFIXE.length));
        if (memes.every(Boolean) && age < AGE_MAX) return;
    }
    const adresses = new Set();
    pages.forEach(p => {
        for (const [balise] of p.texte.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(?:script|link)\b[^>]*>/g)) {
            const m = /\b(?:src|href)="([^"]+)"/.exec(balise);
            if (!m) continue;
            const u = new URL(m[1].replace(/&amp;/g, '&'), BASE);
            if (u.origin === BASE.origin || HOTES_APPLI.includes(u.hostname)) adresses.add(u.href);
        }
    });
    const nom = PREFIXE + Date.now(), neuve = await caches.open(nom);
    try {
        for (const p of pages) await neuve.put(p.url, p.reponse);
        await Promise.all([...adresses].map(async (a) => {
            const ici = new URL(a).origin === BASE.origin;
            try {
                const r = await fetch(a, ici ? { cache: 'no-cache' } : { mode: 'cors', credentials: 'omit' });
                if (!r.ok) throw new Error(`${a} : ${r.status}`);
                if (new URL(a).hostname === 'fonts.googleapis.com') {
                    const css = await r.clone().text();
                    await Promise.all([...css.matchAll(/url\((https:[^)]+)\)/g)].map(async ([, f]) => { const p = await fetch(f, { mode: 'cors', credentials: 'omit' }); if (p.ok) await neuve.put(f, p); }));
                }
                await neuve.put(a, r);
            } catch (e) { if (ici) throw e; }        // sans la police ou le compte en ligne, l'appli marche ; sans un de ses fichiers, non
        }));
        await neuve.put(new URL(MARQUE, BASE), new Response('ok'));
    } catch (e) { await caches.delete(nom); throw e; }
    courante = neuve; courante.nom = nom;
    for (const n of await caches.keys()) if (n.startsWith(PREFIXE) && n !== nom) await caches.delete(n);
}

self.addEventListener('fetch', (e) => {
    const r = e.request;
    if (r.method !== 'GET') return;
    const u = new URL(r.url);
    if (r.mode === 'navigate') { if (u.origin === BASE.origin) e.respondWith(page(r, u)); return; }
    if (u.origin === BASE.origin || HOTES_APPLI.includes(u.hostname)) e.respondWith(fichier(r));
    else if (HOTES_SONS.includes(u.hostname)) e.respondWith(son(r));
});

async function page(r, u) {
    const copie = await copieCourante();
    const nom = u.pathname.endsWith('/') ? 'index.html' : u.pathname.split('/').pop();
    const gardee = copie && await copie.match(new URL(nom, BASE), { ignoreVary: true });
    if (!gardee) return fetch(r);
    return new Promise((rendre) => {
        const secours = setTimeout(() => rendre(gardee), DELAI_PAGE);
        fetch(r).then(x => { clearTimeout(secours); rendre(x.status >= 500 ? gardee : x); }, () => { clearTimeout(secours); rendre(gardee); });
    });
}

async function fichier(r) {
    const copie = await copieCourante();
    const garde = copie && await copie.match(r.url, { ignoreVary: true });
    if (!garde) return fetch(r);
    // La feuille de la police (Google), rendue telle quelle sans réseau, faisait souvent planter le processus réseau du WebKit de test ; refaite à partir de son contenu, non (0 fois sur 62).
    // Il lui arrive encore de planter hors ligne pour une autre raison : sans effet sur un vrai profil, dont le stockage est sur le disque.
    if (garde.type !== 'cors') return garde;
    return new Response(await garde.blob(), { status: 200, headers: { 'content-type': garde.headers.get('content-type') || '' } });
}

async function son(r) {
    const c = await caches.open(EXTERNES), garde = await c.match(r.url, { ignoreVary: true });
    if (garde) return garde;
    const x = await fetch(r);
    if (x.ok && x.type !== 'opaque') await c.put(r.url, x.clone());
    return x;
}
