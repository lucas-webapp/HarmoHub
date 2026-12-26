// MODULE « séquenceur » — « Toute la partie » (demande du 26/12) : un réglage du séquenceur, éteint au départ, qui montre tous les accords de la partie au lieu de la ligne de
// la grille. Il ne change QUE l'affichage : on règle toujours l'accord choisi. Ordinateur seulement.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { reglagesMorceau, ouvrirSequenceur, sequenceur, grille, rythme, motifStocke, vuePiano, cellule } from './aide-sequenceur';

const A = (r: string) => ({ root: r, quality: '' });
const COUPLET = ['C', 'A', 'F', 'G', 'E', 'D', 'B', 'G', 'C', 'F', 'A', 'D'].map(A);
const MORCEAU = () => reglagesMorceau([{ titre: 'Couplet', accords: COUPLET }, { titre: 'Refrain', accords: [A('F'), A('G')] }]);

const montres = (page: Page) => grille(page).locator('.sq-nom').count();
const bandeau = (page: Page) => page.locator('#sq-partie');
const interrupteur = (page: Page) => page.getByRole('switch', { name: 'Montrer toute la partie' });
async function basculer(page: Page) {
  await page.locator('#sq-reglages').click();
  await interrupteur(page).click();
  await page.locator('#sq-reglages').click();
  await expect(interrupteur(page)).toBeHidden();
}
// L'accord `c` est-il visible en entier entre les noms de notes et le bord droit ?
const enVue = (page: Page, c: number) => page.evaluate(n => {
  const e = document.querySelector(`#sq-grille .sq-nom[data-c="${n}"]`)!.getBoundingClientRect(), g = document.querySelector('#sq-grille .sq-etiq')!.getBoundingClientRect();
  return e.left >= g.right - 1 && e.right <= window.innerWidth + 1;
}, c);

test.describe('Séquenceur : toute la partie @sequenceur @ordinateur', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'tablette', 'largeurs fixées par le test : ordinateur'); });

  test('éteint au départ (la ligne de la grille) ; allumé, tous les accords ; retenu au rechargement ; « Rétablir » l\'éteint @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: MORCEAU() });
    await page.setViewportSize({ width: 1440, height: 900 });
    await ouvrirSequenceur(page);
    expect(await montres(page)).toBe(4);
    await expect(bandeau(page)).toContainText('ligne 1 sur 3');
    await basculer(page);
    await expect.poll(() => montres(page)).toBe(12);
    await expect(bandeau(page)).toContainText('toute la partie');
    await page.reload();
    await page.waitForFunction(() => !!(window as any).app);
    if (await sequenceur(page).isHidden()) await ouvrirSequenceur(page);
    await expect.poll(() => montres(page)).toBe(12);
    await page.locator('#sq-reglages').click();
    await expect(interrupteur(page)).toHaveAttribute('aria-checked', 'true');
    await page.locator('#sq-r-retablir').click();
    await expect.poll(() => montres(page)).toBe(4);
  });

  test('un rythme n\'agit toujours que sur l\'accord choisi ; ▲ ▼ passent d\'une partie à l\'autre @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: MORCEAU() });
    await page.setViewportSize({ width: 1440, height: 900 });
    await ouvrirSequenceur(page);
    await basculer(page);
    await grille(page).locator('.sq-nom[data-c="6"]').click();
    await rythme(page, 'pompe').click();
    await expect.poll(async () => (await motifStocke(page, 0, 6)).motifSeq).toBe('pompe');
    for (const n of [0, 5, 7, 11]) expect((await motifStocke(page, 0, n)).motifSeq, `accord ${n}`).not.toBe('pompe');
    await expect(page.locator('#sq-ligne-prec')).toBeDisabled();
    await page.getByRole('button', { name: 'Partie suivante' }).click();
    await expect(bandeau(page).locator('.sq-partie-nom')).toHaveText('Refrain');
    expect(await montres(page)).toBe(2);
    await expect(page.locator('#sq-ligne-suiv')).toBeDisabled();
    await page.getByRole('button', { name: 'Partie précédente' }).click();
    await expect(bandeau(page).locator('.sq-partie-nom')).toHaveText('Couplet');
    expect(await montres(page)).toBe(12);
  });

  for (const vue of ['Accord', 'Piano']) test(`fenêtre étroite, vue ${vue} : la grille défile de côté, amène l'accord choisi, et SUIT la lecture @critique`, async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: { ...MORCEAU(), harmohubSequenceurPartieEntiere: '1' } });
    await page.setViewportSize({ width: 1100, height: 900 });
    await ouvrirSequenceur(page);
    if (vue === 'Piano') await vuePiano(page).click();
    await expect.poll(() => montres(page)).toBe(12);
    expect(await enVue(page, 11)).toBe(false);                       // témoin : la partie dépasse bien
    await page.locator('#progression-sections .grid-cell[data-index="11"]').first().click();
    await expect.poll(() => enVue(page, 11)).toBe(true);
    await expect(bandeau(page).locator('.sq-partie-nom')).toBeInViewport();
    // Départ à l'accord 7 (index 6), visible quand la vue est au début ; l'accord 10 (index 9) ne l'est pas encore : la lecture doit l'y amener.
    await page.locator('#progression-sections .grid-cell[data-index="0"]').first().click();
    await expect.poll(() => enVue(page, 0)).toBe(true);
    await page.locator('#progression-sections .grid-cell[data-index="6"]').first().click();
    await expect.poll(() => enVue(page, 6)).toBe(true);
    expect(await enVue(page, 9)).toBe(false);
    await page.keyboard.press('Space');
    // l'accord qui sonne, lu avec sa position en une seule fois (une page qui gèle peut sauter une case, jamais trois de suite)
    await expect.poll(() => page.evaluate(() => {
      const c = document.querySelector('#progression-sections .grid-cell.playing') as HTMLElement | null, n = c ? +c.dataset.index! : -1;
      if (n < 9) return false;
      const e = document.querySelector(`#sq-grille .sq-nom[data-c="${n}"]`)!.getBoundingClientRect(), g = document.querySelector('#sq-grille .sq-etiq')!.getBoundingClientRect();
      return e.left >= g.right - 1 && e.right <= window.innerWidth + 1;
    }), { timeout: 25_000, intervals: [150] }).toBe(true);
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
  });

  test('croches étroites : le nom d\'une note tenue se lit en entier, sans voler le clic de la croche qu\'il recouvre', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: { ...MORCEAU(), harmohubSequenceurPartieEntiere: '1' } });
    await page.setViewportSize({ width: 1100, height: 900 });
    await ouvrirSequenceur(page);
    const nom = cellule(page, 0, 0, 0).locator('.sq-note-nom');
    await expect(nom).toHaveText('C3');
    const vu = await nom.evaluate(e => { const r = e.getBoundingClientRect(), c = e.closest('.sq-case')!.getBoundingClientRect(); return { deborde: r.right > c.right, cache: getComputedStyle(e.closest('.sq-note')!).overflow, dessus: +getComputedStyle(e.closest('.sq-case')!).zIndex, droite: r.right, y: r.top + r.height / 2, bord: c.right }; });
    expect(vu.deborde).toBe(true);                                   // témoin : 14 px ne suffisent pas à « C3 »
    expect(vu.cache).toBe('visible');
    expect(vu.dessus).toBeGreaterThan(1);                            // au-dessus de la barre des croches suivantes, qui est à 1
    const k = await page.evaluate(([x, y]) => (document.elementFromPoint(x, y)!.closest('.sq-case') as HTMLElement).dataset.k, [vu.bord + 1.5, vu.y]);
    expect(k).toBe('1');
  });
});
