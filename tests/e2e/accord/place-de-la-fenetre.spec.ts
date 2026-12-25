// MODULE « accord » — où se pose la fenêtre d'accord (essai du 24/12, proposition 3, validée le 25/12 ; lot F). « À droite de la grille si l'écran est assez
// large ; sous la case elle cache 12 accords sur 20 ». « Sous la case » est gardé quand la place manque.
import { test, expect } from '../support/fixtures';
import type { Page, Locator } from '@playwright/test';
import { ouvrirFenetre, choisirOnglet } from './aide-accord';
import { reglagesMorceau, caseN, C_AM_F_G } from '../grille/aide-grille';

const VINGT = () => ({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: [...C_AM_F_G, ...C_AM_F_G] }, { titre: 'Refrain', accords: [...C_AM_F_G, ...C_AM_F_G, ...C_AM_F_G] }]) });
const boite = async (l: Locator) => (await l.boundingBox())!;
// Les accords dont le centre, visible à l'écran, est recouvert par la fenêtre.
const caches = (page: Page) => page.evaluate(() => {
  const f = document.getElementById('bulle-accord')!.getBoundingClientRect();
  return [...document.querySelectorAll('#progression-sections .grid-cell[data-index]')].filter(c => {
    const r = c.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return x > f.left && x < f.right && y > f.top && y < f.bottom;
  }).length;
});

test.describe('Place de la fenêtre d\'accord @accord @ordinateur', () => {
  for (const [l, h] of [[1280, 720], [1440, 900], [1920, 1080]] as const) {
    test(`à ${l} × ${h} : à droite de la grille, aucun accord caché, entière à l'écran @critique`, async ({ ouvrirAppli }) => {
      const page = await ouvrirAppli(VINGT());
      await page.setViewportSize({ width: l, height: h });
      const f = await ouvrirFenetre(page, 0, 1);
      const b = await boite(f), g = await boite(page.locator('#progression-sections .chord-grid').first());
      expect(b.x).toBeGreaterThanOrEqual(g.x + g.width);
      expect(b.x + b.width).toBeLessThanOrEqual(l);
      expect(b.y + b.height).toBeLessThanOrEqual(h);
      expect(b.width).toBeGreaterThanOrEqual(380);
      expect(await caches(page)).toBe(0);
      expect(await f.evaluate(e => [...e.querySelectorAll('button')].every(x => x.scrollWidth <= x.clientWidth + 1))).toBe(true);   // resserrée, rien n'est coupé
      const regl = await boite(page.locator('#rangee-reglages'));
      expect(b.y).toBeGreaterThanOrEqual(regl.y + regl.height);                                    // ni la barre des réglages
    });
  }

  test('d\'un accord à l\'autre elle ne bouge pas, même d\'une partie à l\'autre @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(VINGT());
    await page.setViewportSize({ width: 1440, height: 900 });
    const f = await ouvrirFenetre(page, 0, 0);
    const b = await boite(f);
    await f.getByRole('button', { name: 'Accord suivant' }).click();
    await expect(caseN(page, 0, 1)).toHaveClass(/\bselected\b/);
    expect(await boite(f)).toEqual(b);
    await ouvrirFenetre(page, 1, 6);
    expect(await boite(f)).toEqual(b);
  });

  test('écran étroit (1100 px) : sous la case, comme avant', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(VINGT());
    await page.setViewportSize({ width: 1100, height: 900 });
    const f = await ouvrirFenetre(page, 0, 1);
    const b = await boite(f), c = await boite(caseN(page, 0, 1));
    expect(Math.abs(b.x - c.x)).toBeLessThanOrEqual(1);
    expect(b.y).toBeGreaterThanOrEqual(c.y + c.height);
    expect(Math.round(b.width)).toBe(404);
  });

  test('la fenêtre du navigateur rétrécit puis s\'agrandit : elle passe sous la case, puis revient à droite à sa taille', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(VINGT());
    await page.setViewportSize({ width: 1440, height: 900 });
    const f = await ouvrirFenetre(page, 0, 1);
    const b = await boite(f);
    await page.setViewportSize({ width: 1100, height: 900 });
    await expect.poll(async () => Math.abs((await boite(f)).x - (await boite(caseN(page, 0, 1))).x)).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect.poll(() => boite(f)).toEqual(b);
  });

  test('onglet Rythme : « Ouvrir le séquenceur » a la hauteur d\'un bouton (il était écrasé à 17 px)', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(VINGT());
    const f = await ouvrirFenetre(page, 0, 1);
    await choisirOnglet(f, 'Rythme');
    expect((await boite(f.getByRole('button', { name: 'Ouvrir le séquenceur' }))).height).toBe(32);
  });
});
