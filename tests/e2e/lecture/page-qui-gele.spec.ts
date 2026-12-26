// MODULE « lecture » — la page se fige (ou l'onglet est caché : le navigateur n'y dessine plus) à l'instant où un accord commence, ou quand le morceau finit.
// Trouvé le 26/12 par un test instable sur WebKit : `Tone.Draw` jetait tout affichage en retard de plus de 0,25 s. L'accord ne s'allumait pas, la pause reprenait au précédent,
// et la fin perdue laissait le bouton sur « Pause » et la dernière case allumée, sans fin.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import {
  C_AM_F_G, estMobile, boutonLecture, boutonPause, boutonStop, lireEtAttendre, suivreTete, passagesVus, enLecture, caseEnLecture, observerPassages, suivreSequence, mesureAffichee,
} from './aide-lecture';

const appuyer = (page: Page, l: ReturnType<Page['locator']>) => (estMobile(page) ? l.tap() : l.click());

// Fige vraiment la page pendant 900 ms, à partir de 200 ms avant le début de l'accord suivant (2 s par accord à 120 BPM) : il commence 0,7 s « trop tard » pour l'écran.
const gelerAuProchainAccord = (page: Page) => page.evaluate(() => new Promise<void>((fin) => {
  const p = (window as any).__passages, debut = p[p.length - 1].t;
  setTimeout(() => { const t = performance.now(); while (performance.now() - t < 900) { /* page figée */ } fin(); }, Math.max(0, debut + 1800 - performance.now()));
}));

test.describe('La page se fige pendant la lecture @lecture', () => {
  test('au début d\'un accord : sa case s\'allume quand même, et une pause reprend à cet accord @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await lireEtAttendre(page);
    await suivreTete(page, [1]);
    await gelerAuProchainAccord(page);
    await expect.poll(async () => (await passagesVus(page)).map(p => p.i), { timeout: 1_100, intervals: [50] }).toEqual([0, 1, 2]);   // tout de suite, pas à l'accord d'après
    await appuyer(page, boutonPause(page));
    await expect.poll(() => enLecture(page)).toBe(false);
    const ici = (await mesureAffichee(page)) - 1;
    expect(ici).toBeGreaterThanOrEqual(2);
    await observerPassages(page);
    await appuyer(page, boutonLecture(page));
    expect(await suivreSequence(page, 1)).toEqual([ici]);
  });

  test('à la fin du morceau : la lecture s\'arrête, le bouton redevient « Lecture », plus aucune case allumée @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await lireEtAttendre(page);
    await suivreTete(page, [3]);
    await gelerAuProchainAccord(page);
    await expect(boutonLecture(page)).toBeVisible({ timeout: 5_000 });
    expect(await enLecture(page)).toBe(false);
    await expect(caseEnLecture(page)).toHaveCount(0);
  });

  test('longtemps, par-dessus plusieurs accords : seule la case en cours s\'allume, pas celles déjà passées ; Stop éteint tout', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await lireEtAttendre(page);
    await page.evaluate(() => new Promise<void>((fin) => {   // de 1,8 s à 4,6 s après le premier accord : le 2e est passé en entier, le 3e est commencé
      const debut = (window as any).__passages[0].t;
      setTimeout(() => { while (performance.now() < debut + 4600) { /* page figée */ } fin(); }, Math.max(0, debut + 1800 - performance.now()));
    }));
    await expect.poll(async () => (await passagesVus(page)).map(p => p.i), { timeout: 1_100, intervals: [50] }).toEqual([0, 2]);
    await appuyer(page, boutonStop(page));
    await expect(caseEnLecture(page)).toHaveCount(0);
    expect(await enLecture(page)).toBe(false);
  });
});
