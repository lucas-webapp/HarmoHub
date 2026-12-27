// MODULE « sequenceur » — des lignes plus fines en vue Piano (27/12). « Sur Garageband, les lignes sont plus petites » (l'utilisateur) : de 14 à 20 px au lieu de 18 à 26.
// Ce qui ne doit pas se perdre en route : les noms dans les barres, une note tenue d'un seul tenant, des barres qui s'attrapent, la hauteur qu'on a choisie soi-même.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { C_AM_F_G, ouvrirSurAccord, choisirAccord, grille, celluleNote, vuePiano, vueAccord, boutonEffacer, nombreAllume, glisser, caseN } from './aide-sequenceur';

const auDoigt = (page: Page) => page.evaluate(() => matchMedia('(pointer: coarse)').matches);
// La hauteur d'une ligne, sans les 3 px d'écart que la case recouvre.
const ligne = (page: Page) => grille(page).locator('.sq-case').first().evaluate(e => Math.round(e.getBoundingClientRect().height) - 3);
const milieu = async (page: Page, note: string, k: number) => { const b = (await celluleNote(page, 1, note, k).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
const allumees = (page: Page, note: string) => grille(page).locator(`.sq-case.on[data-c="1"][aria-label*=", ${note}, croche "]`).evaluateAll(l => l.map(e => Number((e as HTMLElement).dataset.k) + 1).sort((a, b) => a - b).join(','));

test.describe('Séquenceur — lignes fines de la vue Piano @sequenceur @ordinateur', () => {
  test('des lignes de 14 à 20 px, toutes les notes visibles, leurs noms lisibles, et les accords de la grille en entier au-dessus @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    test.skip(await auDoigt(page), 'au doigt, les lignes gardent 26 px (EF-13)');
    await page.setViewportSize({ width: 1440, height: 900 });
    await ouvrirSurAccord(page, 1);
    await vuePiano(page).click();
    await expect.poll(() => ligne(page)).toBeLessThanOrEqual(20);
    expect(await ligne(page)).toBeGreaterThanOrEqual(14);
    const noms = await grille(page).evaluate(g => {
      const bas = g.getBoundingClientRect().bottom, haut = Math.max(...[...g.querySelectorAll('.sq-nom')].map(e => e.getBoundingClientRect().bottom));
      return [...g.querySelectorAll('.sq-case.on:not(.soude-g) .sq-note')].map(n => {
        const r = document.createRange(); r.selectNodeContents(n);
        const t = r.getBoundingClientRect(), b = n.getBoundingClientRect();
        return { texte: n.textContent!.trim(), police: parseFloat(getComputedStyle(n).fontSize), dedans: t.top >= b.top && t.bottom <= b.bottom, visible: b.top >= haut - 1 && b.bottom <= bas + 1 };
      });
    });
    expect(noms.length).toBe(12);                                      // quatre accords de trois notes
    for (const n of noms) {
      expect(n.texte).toMatch(/^[A-G][#b]?\d$/);
      expect(n.police, 'le nom ne disparaît plus sous 18 px').toBeGreaterThanOrEqual(9);
      expect(n.dedans, `« ${n.texte} » tient dans sa barre`).toBe(true);
      expect(n.visible, `« ${n.texte} » est à l'écran`).toBe(true);
    }
    // La place gagnée va à la grille d'accords : avant, les cases étaient coupées en deux par le séquenceur.
    const acc = (await caseN(page, 0, 0).boundingBox())!, seq = (await page.locator('#sequenceur').boundingBox())!;
    expect(acc.y + acc.height).toBeLessThanOrEqual(seq.y);
  });

  test('une note tenue reste une barre d\'un seul tenant : aucun jour entre ses croches', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 1);
    await vuePiano(page).click();
    const jours = await grille(page).evaluate(g => [...g.querySelectorAll('.sq-case.on.soude-g .sq-note')].map(n => {
      const c = n.parentElement!, avant = g.querySelector(`.sq-case[data-c="${c.dataset.c}"][data-r="${c.dataset.r}"][data-k="${Number(c.dataset.k) - 1}"] .sq-note`)!;
      return n.getBoundingClientRect().left - avant.getBoundingClientRect().right;
    }));
    expect(jours.length).toBeGreaterThan(20);
    expect(Math.max(...jours)).toBeLessThanOrEqual(0.6);
  });

  test('une barre fine s\'attrape près de ses bords : la monter d\'une ligne, l\'avancer sans changer de hauteur, l\'étirer @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    test.skip(await auDoigt(page), 'au doigt, les lignes gardent 26 px (EF-13)');
    await ouvrirSurAccord(page, 1);
    await vuePiano(page).click();
    await boutonEffacer(page).click();
    await expect.poll(() => nombreAllume(page, 1)).toBe(0);
    await choisirAccord(page, 1);
    const d1 = await milieu(page, 'D4', 1), d2 = await milieu(page, 'D4', 2);
    await glisser(page, d1, { x: d2.x + 4, y: d1.y }, 8);
    await expect.poll(() => allumees(page, 'D4')).toBe('1,2');
    // Monter d'une ligne, saisie à 4 px du bas de la case.
    const bas = d1.b.y + d1.b.height - 4, pas = d1.b.height;
    await glisser(page, { x: d1.x, y: bas }, { x: d1.x, y: bas - pas }, 8);
    await expect.poll(() => allumees(page, 'D#4')).toBe('1,2');
    // L'avancer de deux croches avec une main qui dérive de 14 px : elle garde sa hauteur, comme sur les lignes d'avant.
    const e1 = await milieu(page, 'D#4', 1), e3 = await milieu(page, 'D#4', 3);
    await glisser(page, e1, { x: e3.x, y: e1.y + 14 }, 8);
    await expect.poll(() => allumees(page, 'D#4')).toBe('3,4');
    // L'étirer par son bout droit.
    const e4 = await milieu(page, 'D#4', 4), e6 = await milieu(page, 'D#4', 6);
    await glisser(page, { x: e4.b.x + e4.b.width - 4, y: e4.b.y + 4 }, { x: e6.x + 6, y: e4.y }, 8);
    await expect.poll(() => allumees(page, 'D#4')).toBe('3,4,5,6');
  });

  test('une hauteur choisie dans les réglages l\'emporte et se retient, même à 26 px ; « Rétablir » rend les lignes fines ; la vue Accord garde 26 px', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    test.skip(await auDoigt(page), 'au doigt, les lignes gardent 26 px (EF-13)');
    await ouvrirSurAccord(page, 1);
    await vueAccord(page).click();
    await expect.poll(() => ligne(page)).toBe(26);
    await vuePiano(page).click();
    await expect.poll(() => ligne(page)).toBeLessThanOrEqual(20);
    await page.locator('#sq-reglages').click();
    const curseur = page.getByRole('slider', { name: 'Hauteur des barres' });
    await curseur.fill('30');
    await expect.poll(() => ligne(page)).toBe(30);
    await curseur.fill('26');
    await expect.poll(() => ligne(page)).toBe(26);
    await page.reload();
    await expect(grille(page)).toBeVisible();
    await vuePiano(page).click();
    await expect.poll(() => ligne(page)).toBe(26);
    await page.locator('#sq-reglages').click();
    await page.locator('#sq-r-retablir').click();
    await expect.poll(() => ligne(page)).toBeLessThanOrEqual(20);
  });
});
