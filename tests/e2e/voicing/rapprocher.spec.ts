// L'ENCHAÎNEMENT AU PLUS PRÈS (27/12, lot 5 de la revue « musicien professionnel ») : « enchaînement automatique (a paramétrer) ». Une grille tapée au clavier est toute en position fondamentale ;
// « Rapprocher » (fenêtre Voicing) choisit pour chaque accord le renversement et l'octave les plus proches du précédent, et le réglage « Enchaînement automatique » (Paramètres › Son) le fait en écrivant.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { appuyer, ouvrirSur, fermer, fenetre } from '../parametres/aide-parametres';
import { ajouterAuGroupe, caseN, cases, cliquerPlusAvant, estMobile, reglagesMorceau } from '../grille/aide-grille';
import { choisirOnglet, ouvrirFenetre, ouvrirVoicing, tenues } from './aide-voicing';

const acc = (root: string, quality: string, plus = {}) => ({ root, quality, beats: 4, ...plus });
const QUATRE = [acc('A', 'min'), acc('F', 'maj'), acc('C', 'maj'), acc('G', 'maj')];
const voicings = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('myProgression')!).sections.map((s: any) => s.chords.map((c: any) => `${c.root}${c.quality === 'maj' ? '' : c.quality} O${c.octave ?? 3} R${c.inversion ?? 0}`).join(' | ')));
const taper = async (page: Page, texte: string) => { const plus = page.locator('#progression-sections .cell-add-input').first(); await plus.click(); await plus.fill(texte); await plus.press('Enter'); };
const rapprocher = (page: Page) => page.getByRole('button', { name: 'Rapprocher', exact: true });
const interrupteur = (page: Page) => fenetre(page).getByRole('switch', { name: 'Enchaînement automatique des nouveaux accords' });

test.describe('Voicing : rapprocher les accords @voicing', () => {
  test('« Rapprocher » fait bouger les voix le moins possible, garde le premier accord, et s\'annule d\'un coup @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: QUATRE });
    test.skip(estMobile(page), 'la fenêtre Voicing est celle de l\'ordinateur');
    await ouvrirVoicing(page);
    await expect(tenues(page)).toHaveCount(0);
    await rapprocher(page).click();
    // A C E, A C F, G C E, G B D : une seule voix bouge d'un degré à la fois, les notes communes restent (sol majeur était déjà à sa place).
    await expect.poll(() => voicings(page)).toEqual(['Amin O3 R0 | F O3 R1 | C O3 R2 | G O3 R0']);
    await expect(tenues(page)).toHaveCount(4);
    await expect(page.locator('#toast')).toContainText('2 accords rapprochés');
    await page.locator('#toast').getByRole('button', { name: 'Annuler' }).click();
    await expect.poll(() => voicings(page)).toEqual(['Amin O3 R0 | F O3 R0 | C O3 R0 | G O3 R0']);
    await rapprocher(page).click();
    await expect(page.locator('#toast')).toContainText('2 accords rapprochés');
    await rapprocher(page).click();
    await expect(page.locator('#toast')).toContainText('Déjà au plus près');
  });

  test('une gamme qui descend revient dans le registre du départ au lieu de finir dans les graves', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [acc('C', 'maj'), acc('B', 'min'), acc('A', 'min'), acc('G', 'maj'), acc('F', 'maj'), acc('E', 'min'), acc('D', 'min'), acc('C', 'maj')] });
    test.skip(estMobile(page), 'la fenêtre Voicing est celle de l\'ordinateur');
    await ouvrirVoicing(page);
    await rapprocher(page).click();
    // Le pas le plus court est toujours d'un ton plus bas : sans repère, tout glisserait d'une octave (« C O2 R0 » à la fin).
    await expect.poll(() => voicings(page)).toEqual(['C O3 R0 | Bmin O2 R0 | Amin O2 R1 | G O2 R1 | F O2 R2 | Emin O2 R2 | Dmin O3 R0 | C O3 R0']);
  });

  test('le premier accord donne le registre : il ne bouge pas, même si le déplacer arrangeait la suite', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [acc('C', 'maj'), acc('A', 'min'), acc('F', 'maj'), acc('G', 'maj')] });
    test.skip(estMobile(page), 'la fenêtre Voicing est celle de l\'ordinateur');
    await ouvrirVoicing(page);
    await rapprocher(page).click();
    await expect.poll(() => voicings(page)).toEqual(['C O3 R0 | Amin O2 R1 | F O2 R2 | G O2 R1']);
  });

  test('trois et quatre notes se suivent : ré, sol 7, do', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [acc('D', 'min7'), acc('G', 'dom7'), acc('C', 'maj')] });
    test.skip(estMobile(page), 'la fenêtre Voicing est celle de l\'ordinateur');
    await ouvrirVoicing(page);
    await rapprocher(page).click();
    await expect.poll(() => voicings(page)).toEqual(['Dmin7 O3 R0 | Gdom7 O2 R2 | C O3 R1']);   // ré fa la do, ré fa sol si, mi sol do : fa descend à mi, si monte à do
  });

  test('un voicing fait à la main et un « N.C. » ne bougent pas ; un accord avec basse garde la sienne', async ({ ouvrirAppli }) => {
    const r = reglagesMorceau([{ titre: '', accords: [acc('C', 'maj'), acc('C', 'nc'), acc('F', 'maj'), acc('G', 'maj'), acc('C', 'maj')] }]);
    const p = JSON.parse(r.myProgression);
    p.sections[0].chords[2].bass = 'G';
    Object.assign(p.sections[0].chords[3], { octave: 4, extraNotes: [{ note: 'A', octave: 4 }] });
    const page = await ouvrirAppli({ reglages: { ...r, myProgression: JSON.stringify(p) } });
    test.skip(estMobile(page), 'la fenêtre Voicing est celle de l\'ordinateur');
    await ouvrirVoicing(page);
    await rapprocher(page).click();
    await expect.poll(() => voicings(page)).toEqual(['C O3 R0 | Cnc O3 R0 | F O2 R2 | G O4 R0 | C O4 R1']);   // do mi sol, puis do fa la : une note tenue, deux qui montent d'un degré
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('myProgression')!).sections[0].chords[2].bass)).toBe('G');
  });

  test('des accords choisis ensemble : eux seuls sont rapprochés', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [...QUATRE, ...QUATRE] });
    test.skip(estMobile(page), 'la fenêtre Voicing est celle de l\'ordinateur');
    await caseN(page, 0, 4).click();
    await page.keyboard.press('Escape');
    await ajouterAuGroupe(page, 0, 4, 'Control');
    await ajouterAuGroupe(page, 0, 5, 'Control');
    await ajouterAuGroupe(page, 0, 6, 'Control');
    await ouvrirVoicing(page);
    await rapprocher(page).click();
    await expect.poll(() => voicings(page)).toEqual(['Amin O3 R0 | F O3 R0 | C O3 R0 | G O3 R0 | Amin O3 R0 | F O3 R1 | C O3 R2 | G O3 R0']);
  });

  test('« Enchaînement automatique », éteint au départ : allumé, les accords écrits se posent au plus près ; un voicing écrit exprès est respecté @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [acc('A', 'min')] });
    test.skip(estMobile(page), 'au téléphone, la saisie passe par le panneau d\'ajout ; le réglage y est éprouvé plus bas');
    await taper(page, 'F');
    await expect(cases(page)).toHaveCount(2);
    expect(await voicings(page)).toEqual(['Amin O3 R0 | F O3 R0']);
    await ouvrirSur(page, 'Son');
    await expect(interrupteur(page)).toHaveAttribute('aria-checked', 'false');
    await appuyer(page, interrupteur(page));
    await expect(interrupteur(page)).toHaveAttribute('aria-checked', 'true');
    await fermer(page);
    await taper(page, '| C | G | C_O4 |');
    await expect(cases(page)).toHaveCount(5);
    // Les accords d'avant restent tels quels ; les nouveaux s'enchaînent depuis le dernier (F A C, puis E G C, puis D G B).
    const v = (await voicings(page))[0].split(' | ');
    expect(v.slice(0, 2)).toEqual(['Amin O3 R0', 'F O3 R0']);
    expect(v.slice(2)).toEqual(['C O3 R1', 'G O2 R2', 'C O4 R0']);   // l'octave écrite est celle qu'on veut : l'accord n'est pas renversé en plus
    await page.reload();
    await ouvrirSur(page, 'Son');
    await expect(interrupteur(page)).toHaveAttribute('aria-checked', 'true');
  });

  test('allumé, des accords insérés au milieu s\'enchaînent l\'un après l\'autre ; la suite ne bouge pas', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: QUATRE, reglages: { harmohubEnchainerAuto: '1' } });
    test.skip(estMobile(page), 'le « + » entre deux cases est celui de l\'ordinateur');
    await cliquerPlusAvant(page, 0, 2);
    await page.locator('#quick-add-input').fill('C//G');
    await page.locator('#quick-add-btn').click();
    await expect.poll(() => voicings(page)).toEqual(['Amin O3 R0 | F O3 R0 | C O3 R1 | G O2 R2 | C O3 R0 | G O3 R0']);
  });

  test('à la guitare, un accord rapproché garde la forme que tout le monde joue ; un renversement choisi à la main garde la sienne', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: QUATRE });
    test.skip(estMobile(page), 'la fenêtre Voicing est celle de l\'ordinateur');
    const premier = () => page.evaluate(() => (window as any).app.guitarFingerings[0].map((e: any) => (e ? e.fret : 'x')).join('-'));
    await page.locator('#toggle-viz-guitar').click();
    await caseN(page, 0, 2).click();
    await expect.poll(premier).toBe('x-3-2-0-1-0');
    await page.keyboard.press('Escape');
    await ouvrirVoicing(page);
    await rapprocher(page).click();
    await expect.poll(async () => (await voicings(page))[0].split(' | ')[2]).toBe('C O3 R2');
    await page.keyboard.press('Escape');
    await caseN(page, 0, 1).click();
    await caseN(page, 0, 2).click();                          // relu depuis l'accord enregistré
    await expect.poll(premier).toBe('x-3-2-0-1-0');
    await page.reload();
    await caseN(page, 0, 2).click();
    await expect.poll(premier).toBe('x-3-2-0-1-0');
    // Choisir soi-même un autre renversement, dans la fenêtre d'accord : la guitare suit ce choix.
    const f = await ouvrirFenetre(page, 0, 2);
    await choisirOnglet(f, 'Voicing');
    await expect.poll(premier).toBe('x-3-2-0-1-0');
    await f.getByRole('group', { name: 'Renv.' }).getByRole('button', { name: '1' }).click();
    await expect.poll(premier).not.toBe('x-3-2-0-1-0');
    await expect.poll(async () => page.evaluate(() => { const g = (window as any).app.guitarFingerings; return g.every((f: any) => Math.min(...f.filter((e: any) => e).map((e: any) => e.midi)) % 12 === 4); })).toBe(true);   // mi à la basse partout
  });

  test('au téléphone, le réglage se trouve au même endroit et vaut aussi', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [acc('A', 'min')] });
    test.skip(!estMobile(page), 'mise en page du téléphone');
    await ouvrirSur(page, 'Son');
    await appuyer(page, interrupteur(page));
    await expect(interrupteur(page)).toHaveAttribute('aria-checked', 'true');
    expect(await page.evaluate(() => (window as any).app.enchainerAuto)).toBe(true);
  });

  test('allumé, retaper le nom d\'un accord le pose au plus près ; rouvrir le champ sans rien changer ne bouge rien', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: QUATRE, reglages: { harmohubEnchainerAuto: '1' } });
    test.skip(estMobile(page), 'le nom se retape au double-clic à l\'ordinateur');
    await caseN(page, 0, 2).locator('.cell-sym').dblclick();
    await expect(page.locator('.cell-sym-input')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('.cell-sym-input')).toHaveCount(0);
    expect(await voicings(page)).toEqual(['Amin O3 R0 | F O3 R0 | C O3 R0 | G O3 R0']);
    await caseN(page, 0, 1).locator('.cell-sym').dblclick();
    await expect(page.locator('.cell-sym-input')).toBeFocused();
    await page.locator('.cell-sym-input').fill('Dm');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await voicings(page))[0].split(' | ')[1]).toBe('Dmin O3 R2');
  });
});
