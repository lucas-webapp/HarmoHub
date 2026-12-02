// MODULE « lecture » — lancer la lecture D'OÙ L'ON VEUT, boucle ou non (essai neutre du 02/12, LE-01 à LE-06).
// Retour de l'utilisateur : « je ne peux pas lancer la lecture d'où je veux, je suis obligé de mettre en place la barre de lecture orange ».
// Le DÉPART (la case choisie) ne dépend plus de la boucle : la boucle ne décide que de ce qui se passe à la fin.
// Le son est factice : on lit l'ordre dans lequel les cases s'allument (`suivreSequence`), jamais l'audio.
import { test, expect } from '../support/fixtures';
import {
  C_AM_F_G, caseN, estMobile, boutonLecture, boutonBoucle, vitesseMax, lireEtAttendre, observerPassages, suivreSequence, passagesVus,
  selectionner, tracerPlage, plage,
} from './aide-lecture';
import { ouvrirMenuContextuel } from '../grille/aide-grille';

const modeLecture = (page: import('@playwright/test').Page) => page.evaluate(() => (window as any).app._playMode as string | null);

test.describe('Lecture d\'où l\'on veut @lecture', () => {
  test('boucle allumée : la case choisie lance le premier passage, puis la boucle repart de la première case @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await vitesseMax(page);
    await boutonBoucle(page).click();
    await expect(boutonBoucle(page)).toHaveAttribute('aria-pressed', 'true');
    await selectionner(page, 0, 2);
    await lireEtAttendre(page);
    expect(await suivreSequence(page, 5)).toEqual([2, 3, 0, 1, 2]);   // d'ici jusqu'à la fin, puis tout le morceau en boucle
  });

  test('boucle éteinte : la case choisie lance la lecture, qui s\'arrête à la fin du morceau', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await vitesseMax(page);
    await selectionner(page, 0, 2);
    await lireEtAttendre(page);
    expect(await suivreSequence(page, 2)).toEqual([2, 3]);
    await expect.poll(() => page.evaluate(() => (window as any).app.isPlaying), { timeout: 25_000 }).toBe(false);
    expect((await passagesVus(page)).map(p => p.i)).toEqual([2, 3]);
  });

  test('plage tracée, case choisie DANS la plage : on joue d\'ici jusqu\'au bout de la plage, puis la plage boucle @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await vitesseMax(page);
    await tracerPlage(page, 2, 4);   // mesures 2 à 4 = cases 1, 2, 3
    expect(await plage(page)).toEqual({ startSection: 0, startIndex: 1, endSection: 0, endIndex: 3 });
    await selectionner(page, 0, 2);
    await lireEtAttendre(page);
    expect(await suivreSequence(page, 5)).toEqual([2, 3, 1, 2, 3]);
  });

  test('plage tracée, case choisie HORS de la plage : la lecture part du début de la plage, et le compteur le dit @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await vitesseMax(page);
    await tracerPlage(page, 2, 3);   // cases 1 et 2
    await selectionner(page, 0, 0);
    await lireEtAttendre(page);
    expect(await suivreSequence(page, 3)).toEqual([1, 2, 1]);
  });

  test('Espace juste après un clic sur une case lance la lecture d\'ici, sans attendre la fin de l\'aperçu sonore (LE-01) @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await vitesseMax(page);
    await observerPassages(page);
    await selectionner(page, 0, 2);
    await page.keyboard.press('Space');   // moins d'une seconde après le clic : l'aperçu de la case est encore en cours
    await expect.poll(() => modeLecture(page)).toBe('progression');
    await expect(page.locator('#progression-sections .grid-cell.playing').first()).toBeVisible({ timeout: 12_000 });
    expect((await suivreSequence(page, 2)).slice(0, 2)).toEqual([2, 3]);
    await page.keyboard.press('Space');   // un second Espace, pendant la vraie lecture, l'arrête
    await expect.poll(() => page.evaluate(() => (window as any).app.isPlaying)).toBe(false);
  });

  test('le menu du clic droit sur une case propose « Lire d\'ici », qui joue à partir de cette case, boucle allumée comprise @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await vitesseMax(page);
    await boutonBoucle(page).click();
    await observerPassages(page);
    const menu = await ouvrirMenuContextuel(page, 0, 2);
    await menu.getByRole('button', { name: 'Lire d\'ici' }).click();
    await expect(menu).toBeHidden();
    await expect(caseN(page, 0, 2)).toHaveClass(/\bselected\b/);   // la case devient le départ (trait vert, compteur)
    await expect.poll(() => modeLecture(page)).toBe('progression');
    await expect(page.locator('#progression-sections .grid-cell.playing').first()).toBeVisible({ timeout: 12_000 });
    expect(await suivreSequence(page, 4)).toEqual([2, 3, 0, 1]);
  });

  test('Échap efface la plage à boucler (LE-06) @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await tracerPlage(page, 2, 3);
    expect(await plage(page)).not.toBeNull();
    await expect(page.locator('#progression-sections .loop-range-bar')).toHaveCount(1);
    await page.keyboard.press('Escape');
    expect(await plage(page)).toBeNull();
    await expect(page.locator('#progression-sections .loop-range-bar')).toHaveCount(0);
  });

  test('Échap n\'efface pas la plage quand on tape dans un champ (le champ garde Échap) @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await tracerPlage(page, 2, 3);
    await caseN(page, 0, 0).dblclick();   // ouvre la fenêtre d'accord ; Échap la referme d'abord, la plage reste
    await page.keyboard.press('Escape');
    expect(await plage(page)).not.toBeNull();
  });

  test('téléphone : le menu d\'une case n\'a pas « Lire d\'ici » (téléphone inchangé) @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    test.skip(!estMobile(page), 'téléphone seulement');
    await expect(page.locator('#context-menu [data-ctx-action="play-from"]')).toBeHidden();
    await expect(boutonLecture(page)).toBeVisible();
  });
});
