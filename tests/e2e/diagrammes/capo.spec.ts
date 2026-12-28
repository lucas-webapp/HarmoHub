// MODULE « diagrammes » — LE CAPODASTRE (28/12, lot 6 de la revue « musicien professionnel »). Réglage du morceau, à côté de « Son » : la grille, le piano et le son restent en notes réelles, la guitare
// montre la forme à jouer derrière le capo (Bm, capo en 2, se joue comme un Am), et son nom s'écrit à côté du degré.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import {
  caseN, noms, estMobile, reglagesMorceau, selectionner, boutonGuitare, guitare, cadenas, compteur, suivant, piano, touchesJouees, nomAccord, position, listeDoigtes,
  ouvrirEditeur, ongletDessin, poserDoigte, rondsDuManche, valider, candidats, fermerEditeur,
} from './aide-diagrammes';
import { choisirDansMenuFichiers, creerMorceau, ouvrirOngletPdf, fichierJson, preparerImport, reprendreUneSauvegarde } from '../fichiers/aide-fichiers';

type Ac = { root: string; quality: string; bass?: string; beats?: number };
const EN_RE: Ac[] = [{ root: 'B', quality: 'min' }, { root: 'G', quality: 'maj' }, { root: 'D', quality: 'maj', bass: 'F#' }, { root: 'A', quality: 'dom7' }];
function morceau(accords: Ac[] = EN_RE, plus: Record<string, unknown> = {}): Record<string, string> {
  const r = reglagesMorceau([{ titre: 'Couplet', accords }]), chansons = JSON.parse(r.harmohubSongs);
  Object.assign(chansons[0], { root: 'D', mode: 'maj', ...plus });
  return { ...r, harmohubSongs: JSON.stringify(chansons) };
}
const appuyer = (page: Page, l: ReturnType<Page['locator']>) => (estMobile(page) ? l.tap() : l.click());
const puce = (page: Page) => page.getByRole('button', { name: /^Capo/ });
const formes = (page: Page) => page.locator('#progression-sections .row-roman').evaluateAll(l => l.map(e => e.querySelector('.row-forme')?.textContent ?? '-'));
const ligne = (page: Page) => page.locator('#guitar-capo-ligne');
async function afficherGuitare(page: Page) {
  if ((await boutonGuitare(page).getAttribute('aria-pressed')) !== 'true') await appuyer(page, boutonGuitare(page));
  await expect(guitare(page)).toBeVisible();
}
async function choisir(page: Page, n: number, nom: string) {
  if (estMobile(page)) { await caseN(page, 0, n).tap(); await expect(caseN(page, 0, n)).toHaveClass(/\bselected\b/); } else await selectionner(page, 0, n);
  await expect(nomAccord(page)).toHaveText(nom);
}
async function mettreCapo(page: Page, valeur: string) {
  if (estMobile(page) && !(await puce(page).isVisible())) await page.locator('#song-summary').tap();
  await appuyer(page, puce(page));
  await appuyer(page, page.getByRole('listbox', { name: 'Capo' }).getByRole('option', { name: valeur, exact: true }));
  await expect(puce(page)).toContainText(valeur);
  if (estMobile(page)) await page.locator('#song-summary').tap();
}
// Le doigté lu sur le dessin, en cases RÉELLES du manche, de la corde grave à la corde aiguë ; « / » devant quand un sillet est dessiné (capo compris).
const doigte = (page: Page) => guitare(page).evaluate(el => {
  const svg = el.querySelector('svg')!, n = (e: Element, a: string) => Number(e.getAttribute(a));
  const ronds = [...svg.querySelectorAll('circle')].filter(c => /^url\(#gdot/.test(c.getAttribute('fill') || '')).map(c => ({ x: n(c, 'cx'), y: n(c, 'cy') }));
  const ref = [...svg.querySelectorAll('text')].filter(t => /^\d+$/.test((t.textContent || '').trim())).map(t => ({ x: n(t, 'x'), case: Number(t.textContent) }))[0];
  const sillet = [...svg.querySelectorAll('rect')].some(r => n(r, 'width') === 3), plats = svg.querySelectorAll('rect[rx="6"]').length;
  const cases = Array.from({ length: 6 }, (_, k) => 8 + k * 16).map(y => { const r = ronds.find(o => Math.abs(o.y - y) < 4); return r ? String(Math.round(ref.case + (r.x - ref.x) / 30)) : 'x'; }).reverse().join('-');
  return `${sillet ? '/ ' : ''}${cases}${plats ? ` (${plats} à plat)` : ''}`;
});

test.describe('Capodastre @diagrammes', () => {
  test('capo en 2 : la guitare montre les formes de Am, F, C/E et G7 ; la grille et le piano ne bougent pas ; Ctrl+Z l\'enlève @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await afficherGuitare(page);
    await choisir(page, 0, 'Bm');
    await expect.poll(() => doigte(page)).toBe('x-2-4-4-3-2 (1 à plat)');
    await expect(ligne(page)).toBeHidden();
    expect(await formes(page)).toEqual(['-', '-', '-', '-']);
    const touches = await touchesJouees(page).evaluateAll(l => l.map(e => (e as HTMLElement).dataset.midi || e.id));
    await mettreCapo(page, '2');
    expect(await formes(page)).toEqual(['Am', 'F', 'C/E', 'G7']);
    expect(await noms(page)).toEqual(['Bm', 'G', 'D/F#', 'A7']);
    await expect(ligne(page)).toHaveText('Capo 2 · forme Am');
    await expect.poll(() => doigte(page)).toBe('/ x-2-4-4-3-2');            // les mêmes cases, mais le capo remplace l'index couché
    expect(await touchesJouees(page).evaluateAll(l => l.map(e => (e as HTMLElement).dataset.midi || e.id))).toEqual(touches);
    await choisir(page, 1, 'G');
    await expect(ligne(page)).toHaveText('Capo 2 · forme F');
    await expect.poll(() => doigte(page)).toBe('3-5-5-4-3-3 (1 à plat)');
    await choisir(page, 2, 'D/F#');
    await expect.poll(() => doigte(page)).toBe('/ 2-5-4-2-3-2');            // 0-3-2-0-1-0, deux cases plus haut
    await choisir(page, 3, 'A7');
    await expect.poll(() => doigte(page)).toBe('/ 5-4-2-2-2-3');
    await appuyer(page, page.locator('#global-undo-btn'));
    await expect.poll(() => formes(page)).toEqual(['-', '-', '-', '-']);
    await expect(ligne(page)).toBeHidden();
  });

  test('la puce « Capo » n\'est là que guitare affichée, ou quand le morceau en a un', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    if (estMobile(page)) await page.locator('#song-summary').tap();
    await expect(page.getByRole('button', { name: /^Son/ })).toBeVisible();
    await expect(puce(page)).toBeHidden();
    await afficherGuitare(page);
    await expect(puce(page)).toBeVisible();
    await expect(puce(page)).toContainText('Sans');
    if (estMobile(page)) await page.locator('#song-summary').tap();
    await appuyer(page, boutonGuitare(page));                                // guitare refermée sans capo : la puce s'en va avec elle
    await expect(guitare(page)).toBeHidden();
    if (estMobile(page)) await page.locator('#song-summary').tap();
    await expect(page.getByRole('button', { name: /^Son/ })).toBeVisible();
    await expect(puce(page)).toBeHidden();
    if (estMobile(page)) await page.locator('#song-summary').tap();
    await afficherGuitare(page);
    await mettreCapo(page, '3');
    await appuyer(page, boutonGuitare(page));                                // guitare refermée : plus de forme dans la grille, mais la puce rappelle le capo
    await expect.poll(() => formes(page)).toEqual(['-', '-', '-', '-']);
    if (estMobile(page)) await page.locator('#song-summary').tap();
    await expect(puce(page)).toBeVisible();
  });

  test('le nom de la forme s\'écrit dans la tonalité que la main joue', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([{ root: 'F', quality: 'maj' }, { root: 'A#', quality: 'maj' }, { root: 'G', quality: 'min7' }, { root: 'A', quality: 'dom7', bass: 'C#' }], { root: 'F' }) });
    await afficherGuitare(page);
    await mettreCapo(page, '3');
    expect(await formes(page)).toEqual(['D', 'G', 'Em7', 'F#7/A#']);
    await mettreCapo(page, '2');
    expect(await formes(page)).toEqual(['E♭', 'A♭', 'Fm7', 'G7/B']);
  });

  test('un doigté verrouillé sans capo attend quand le capo le rend injouable, et revient avec « Sans »', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([{ root: 'C', quality: 'maj' }], { root: 'C' }) });
    await afficherGuitare(page);
    await choisir(page, 0, 'C');
    await expect.poll(() => doigte(page)).toBe('/ x-3-2-0-1-0');
    await appuyer(page, cadenas(page));
    await expect(cadenas(page)).toHaveAttribute('aria-pressed', 'true');
    await mettreCapo(page, '5');
    await expect(ligne(page)).toHaveText('Capo 5 · forme G');
    await expect.poll(() => doigte(page)).toBe('/ 8-7-5-5-5-8');
    await expect(cadenas(page)).toHaveAttribute('aria-pressed', 'false');
    await mettreCapo(page, 'Sans');
    await expect.poll(() => doigte(page)).toBe('/ x-3-2-0-1-0');
    await expect(cadenas(page)).toHaveAttribute('aria-pressed', 'true');
  });

  test('un doigté verrouillé derrière le capo se retient comme une FORME : il ressert pour le même accord d\'un autre ton @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau([{ root: 'B', quality: 'min' }, { root: 'A', quality: 'min' }]) });
    await afficherGuitare(page);
    await mettreCapo(page, '2');
    await choisir(page, 0, 'Bm');
    await suivant(page).click();
    const { rang } = await position(page), forme = await doigte(page);
    expect(rang).toBe(2);
    await cadenas(page).click();
    await expect.poll(async () => (await position(page)).rang).toBe(1);      // le doigté choisi passe en tête
    expect(await doigte(page)).toBe(forme);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('myProgression')!).sections[0].chords[0].guitarLock.join('-'))).toBe(forme.replace(/^\/ | \(.*$/g, '').replace(/x/g, ''));
    await mettreCapo(page, 'Sans');
    await choisir(page, 1, 'Am');                                            // Am sans capo : la main est la même, deux cases plus bas
    const plusBas = forme.replace(/^\/ | \(.*$/g, '').split('-').map(c => (c === 'x' ? c : String(+c - 2))).join('-');
    await expect.poll(async () => (await doigte(page)).replace(/^\/ | \(.*$/g, '')).toBe(plusBas);
    await compteur(page).click();
    await expect(listeDoigtes(page).getByRole('button', { name: /Mon doigté/ })).toHaveCount(1);
  });

  test('sur le manche à dessiner, le capo est posé à sa case : « à vide » y sonne, et l\'accord reconnu est le vrai @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await afficherGuitare(page);
    await mettreCapo(page, '2');
    await choisir(page, 0, 'Bm');
    await ouvrirEditeur(page);
    await expect(page.locator('#guitar-edit-neck .manche-capo')).toHaveCount(1);
    await ongletDessin(page).click();
    await expect(page.locator('#guitar-edit-neck .manche-capo')).toHaveCount(1);     // sur le manche vide à dessiner aussi
    await poserDoigte(page, [null, 0, 4, 4, 3, 0]);                          // les cordes « à vide » se touchent avant le sillet, comme sans capo
    await expect.poll(async () => new Set(await rondsDuManche(page)).size).toBe(5);
    expect(await page.evaluate(() => (window as any).app.guitarDrawShape)).toEqual([null, 2, 4, 4, 3, 2]);
    await valider(page).click();
    await expect(candidats(page).first()).toContainText('Bm');
    await fermerEditeur(page).click();
  });

  test('le capo appartient au morceau : enregistré avec lui, relu au rechargement, remis à « Sans » dans un morceau neuf @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await afficherGuitare(page);
    await mettreCapo(page, '4');
    await appuyer(page, page.getByRole('button', { name: 'Enregistrer', exact: true }));
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('harmohubSongs')!)[0].capo)).toBe(4);
    await page.reload();
    await page.waitForFunction(() => !!(window as any).app);
    await expect.poll(() => formes(page)).toEqual(['Gm', 'E♭', 'B♭/D', 'F7']);
    await creerMorceau(page, 'Autre');
    expect(await page.evaluate(() => (document.getElementById('capo') as HTMLSelectElement).value)).toBe('0');
  });

  test('le PDF écrit le capo, et la forme sous chaque diagramme de guitare ; piano seul, aucune forme @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau(EN_RE, { capo: 2 }) });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    const feuilles = page.locator('#pdf-apercu-feuilles');
    await expect(feuilles.locator('.print-meta')).toContainText('120 BPM · Capo 2');
    await expect(feuilles.locator('.print-chord-forme')).toHaveCount(0);     // au départ, l'export est au piano
    await ouvrirOngletPdf(page, 'Instruments');
    await page.getByRole('combobox', { name: 'Instruments', exact: true }).selectOption('guitare');
    await expect(feuilles.locator('.print-chord-forme')).toHaveText(['Am', 'F', 'C/E', 'G7']);
    await expect(feuilles.locator('.print-guitar-origine').first()).toContainText('Capo 2 · forme Am');
  });

  test('d\'un morceau à l\'autre, le même accord prend la forme du capo de CE morceau ; un doigt à plat se compte derrière le capo', async ({ ouvrirAppli }) => {
    const r = morceau(), chansons = JSON.parse(r.harmohubSongs);
    const autre = JSON.parse(JSON.stringify(chansons[0]));
    Object.assign(autre, { id: 'e2e-2', name: 'Avec capo', capo: 2, savedAt: chansons[0].savedAt - 1000 });
    autre.sections[0].chords[1].bass = 'B';                                   // G/B : la forme de F/A
    const page = await ouvrirAppli({ reglages: { ...r, harmohubSongs: JSON.stringify([...chansons, autre]) } });
    await afficherGuitare(page);
    await choisir(page, 0, 'Bm');
    await expect.poll(() => doigte(page)).toBe('x-2-4-4-3-2 (1 à plat)');
    await appuyer(page, page.locator('#tb-titre'));
    await appuyer(page, page.getByRole('menu', { name: 'Morceau' }).getByRole('menuitemradio', { name: /^Avec capo/ }));
    await expect.poll(() => formes(page)).toEqual(['Am', 'F/A', 'C/E', 'G7']);
    await choisir(page, 0, 'Bm');
    await expect.poll(() => doigte(page)).toBe('/ x-2-4-4-3-2');
    await choisir(page, 1, 'G/B');
    await expect.poll(() => doigte(page)).toBe('/ x-2-5-4-3-3');             // x-0-3-2-1-1 : quatre doigts suffisent, aucun ne se couche
  });

  test('un morceau reçu avec un autre capo : la fenêtre le dit @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    const recu = await page.evaluate(() => ({ ...JSON.parse(localStorage.getItem('harmohubSongs')!)[0], capo: 2, savedAt: Date.now() + 1000 }));
    await preparerImport(page, fichierJson('recu.json', { app: 'HarmoHub', kind: 'library-backup', version: 1, songs: [recu] }));
    await reprendreUneSauvegarde(page);
    await expect(page.getByRole('dialog', { name: 'Ce morceau existe déjà' }).locator('.ic-reste')).toHaveText('Mêmes accords. Change : capo aucun → 2.');
  });
});
