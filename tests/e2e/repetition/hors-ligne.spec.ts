// MODULE « repetition » — HORS LIGNE (28/12, sw.js) : l'appli s'ouvre sans réseau, avec ses morceaux ; et quand le réseau est là, c'est toujours la version du site qu'on voit, jamais une
// vieille copie. Les tests passent par un petit relais posé devant le serveur de test : on le coupe pour de vrai (la connexion est refusée) au lieu de le simuler dans le navigateur.
import { test as base, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import { ouvrirParoles } from '../paroles/aide-paroles';
import { reglagesMorceau, C_AM_F_G, noms, estMobile } from '../grille/aide-grille';

// Un vrai profil, enregistré sur le disque, comme sur un appareil : les pages privées de Playwright gardent leur stockage en mémoire, et le WebKit de la VM le perd quand son processus réseau
// plante, ce qui arrive hors ligne environ une fois sur quatre (mesuré : 0 perte sur 10 sur un profil, plantages compris).
const test = base.extend({
  context: async ({ playwright, browserName }, use) => {
    const profil = await playwright[browserName].launchPersistentContext('');            // taille, langue, appareil : ceux du projet, que Playwright applique ici aussi
    await use(profil);
    await profil.close();
  },
});
test.use({ serviceWorkers: 'allow' });
const CIBLE = Number(process.env.PORT_APPLI || 8936);

// Le relais : même adresse du début à la fin du test (le gardien et les morceaux y sont attachés), qu'on coupe, qu'on ralentit, ou dont on change la page.
async function relais() {
  const etat = { coupe: false, lent: false, titre: '', demandes: [] as string[] };
  const serveur = http.createServer((q, r) => {
    if (etat.coupe) { q.socket.destroy(); return; }
    etat.demandes.push(q.url!);
    if (etat.lent) return;                                                          // il a pris la demande et ne répondra jamais : le réseau d'une cave
    http.get({ host: '127.0.0.1', port: CIBLE, path: q.url, agent: false }, (x) => {
      const bouts: Buffer[] = [];
      x.on('data', b => bouts.push(b)).on('end', () => {
        let corps = Buffer.concat(bouts);
        if (etat.titre && /\/(index\.html)?(\?|$)/.test(q.url!)) corps = Buffer.from(corps.toString('utf8').replace(/<title>[^<]*<\/title>/, `<title>${etat.titre}</title>`));
        r.writeHead(x.statusCode!, { 'content-type': x.headers['content-type'] || 'text/plain', 'cache-control': 'no-store' }); r.end(corps);
      });
    }).on('error', () => q.socket.destroy());
  });
  await new Promise<void>(f => serveur.listen(0, '127.0.0.1', f));
  return { etat, url: `http://127.0.0.1:${(serveur.address() as AddressInfo).port}/index.html`, fermer: () => new Promise<void>(f => { serveur.closeAllConnections(); serveur.close(() => f()); }) };
}
const graine = { ...reglagesMorceau([{ titre: 'Couplet', accords: C_AM_F_G }], 'Démo hors ligne'), harmohubHorsLigneTest: '1' };
async function ouvrir(page: Page, url: string) {
  await page.addInitScript((r) => {
    sessionStorage.setItem('cc_accueil_vu', '1');
    if (localStorage.getItem('e2e-graine')) return;
    localStorage.setItem('e2e-graine', '1');
    for (const [k, v] of Object.entries(r)) localStorage.setItem(k, v);
  }, graine);
  await page.goto(url);
  await prete(page);
}
// L'appli est là, et sa fenêtre d'accueil passée si elle s'est ouverte (elle revient à chaque ouverture tant qu'on n'est pas connecté).
async function prete(page: Page) {
  await page.waitForFunction(() => !!(window as any).app);
  const accueil = page.locator('#cloud-guard-modal'), pilule = page.locator('#google-signin-btn');
  await expect(accueil.or(pilule).first()).toBeVisible({ timeout: 15_000 });
  if (await accueil.isVisible()) { await page.locator('#cloud-guard-continue').click(); await expect(accueil).toBeHidden(); }
}
const copies = (page: Page) => page.evaluate(async () => {
  const l = [];
  for (const n of (await caches.keys()).filter(x => x.startsWith('harmohub-appli-'))) { const c = await caches.open(n); l.push({ nom: n, finie: !!(await c.match('__complete')), fichiers: (await c.keys()).length }); }
  return l;
});
const copieFinie = (page: Page) => expect.poll(async () => (await copies(page)).filter(c => c.finie).length, { timeout: 30_000 }).toBe(1);

test.describe('Hors ligne @repetition', () => {
  test('ouverte une fois avec du réseau, l\'appli se rouvre sans : la grille, la répétition et les paroles marchent @critique', async ({ page }) => {
    const r = await relais();
    try {
      await ouvrir(page, r.url);
      await copieFinie(page);
      expect((await copies(page))[0].fichiers).toBeGreaterThan(20);
      r.etat.coupe = true;
      await page.reload();
      await prete(page);
      await expect(page.locator('#tb-titre')).toContainText('Démo hors ligne');
      expect(await noms(page)).toEqual(['C', 'Am', 'F', 'G']);
      await (estMobile(page) ? page.locator('#tb-titre').tap() : page.locator('#tb-titre').click());
      await page.getByRole('menuitem', { name: 'Répétition' }).click();
      await expect(page.locator('#rep-corps .rep-accord b')).toHaveText(['C', 'Am', 'F', 'G']);
      await page.locator('#rep-fermer').click();
      const paroles = await ouvrirParoles(page);                                     // une autre page du site, dans un cadre
      await expect(paroles.locator('body')).toContainText('Couplet');
    } finally { await r.fermer(); }
  });

  test('avec du réseau, une nouvelle version se voit tout de suite, et remplace la copie en entier', async ({ page }) => {
    const r = await relais();
    try {
      await ouvrir(page, r.url);
      await copieFinie(page);
      const premiere = (await copies(page))[0].nom;
      r.etat.titre = 'Version neuve';
      await page.reload();
      await page.waitForFunction(() => !!(window as any).app);
      await expect(page).toHaveTitle('Version neuve');                              // la page du site, pas la copie
      await expect.poll(async () => (await copies(page)).filter(c => c.finie && c.nom !== premiere).length, { timeout: 30_000 }).toBe(1);
      await expect.poll(async () => (await copies(page)).length).toBe(1);           // l'ancienne est jetée
      r.etat.coupe = true;
      await page.reload();
      await page.waitForFunction(() => !!(window as any).app);
      await expect(page).toHaveTitle('Version neuve');
    } finally { await r.fermer(); }
  });

  test('rien n\'a changé : la copie n\'est pas refaite à chaque ouverture', async ({ page }) => {
    const r = await relais();
    try {
      await ouvrir(page, r.url);
      await copieFinie(page);
      const nom = (await copies(page))[0].nom;
      r.etat.demandes.length = 0;
      await page.reload();
      await page.waitForFunction(() => !!(window as any).app);
      await expect.poll(() => r.etat.demandes.filter(d => d.startsWith('/paroles.html')).length).toBeGreaterThan(0);   // le gardien a comparé
      await page.waitForTimeout(600);
      expect((await copies(page)).map(c => c.nom)).toEqual([nom]);
      expect(r.etat.demandes.filter(d => d.startsWith('/script.js'))).toEqual([]);   // même adresse, même version : servie par la copie
    } finally { await r.fermer(); }
  });

  test('un réseau qui ne répond pas ne bloque pas l\'ouverture plus de quelques secondes', async ({ page }) => {
    const r = await relais();
    try {
      await ouvrir(page, r.url);
      await copieFinie(page);
      r.etat.lent = true;
      const debut = Date.now();
      await page.reload({ waitUntil: 'commit' });
      await page.waitForFunction(() => !!(window as any).app, undefined, { timeout: 20_000 });
      expect(Date.now() - debut).toBeLessThan(12_000);
      expect(await noms(page)).toEqual(['C', 'Am', 'F', 'G']);
    } finally { await r.fermer(); }
  });

  test('une coupure pendant la copie laisse l\'ancienne, qui marche', async ({ page }) => {
    const r = await relais();
    try {
      await ouvrir(page, r.url);
      await copieFinie(page);
      const nom = (await copies(page))[0].nom;
      r.etat.titre = 'Version coupée';
      const refus = (d: string) => d.startsWith('/style.css');
      const pousser = r.etat.demandes.push.bind(r.etat.demandes);
      r.etat.demandes.push = (...d: string[]) => { if (d.some(refus)) r.etat.coupe = true; return pousser(...d); };   // le réseau tombe au premier fichier de la nouvelle copie
      await page.reload();
      await expect.poll(() => r.etat.coupe, { timeout: 20_000 }).toBe(true);
      await page.waitForTimeout(800);
      expect((await copies(page)).filter(c => c.finie).map(c => c.nom)).toEqual([nom]);
      await page.reload();
      await page.waitForFunction(() => !!(window as any).app);
      expect(await noms(page)).toEqual(['C', 'Am', 'F', 'G']);
    } finally { await r.fermer(); }
  });
});
