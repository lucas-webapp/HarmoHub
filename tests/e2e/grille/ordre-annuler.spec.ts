// MODULE « grille » — l'ordre des annulations quand on mélange une note du séquenceur, un geste dans « Mes morceaux » et un réglage du morceau (tempo).
// « La dernière action gagne » : Annuler défait toujours ce qu'on vient de faire, quel que soit l'endroit.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { C_AM_F_G, cellule, nombreAllume, ouvrirSurAccord, boutonEffacer, attendreNiveau } from '../sequenceur/aide-sequenceur';
import { bibliotheque, morceauxStockes, ouvrirMesMorceaux, fenetreMorceaux, ligne, repondreAuxBoitesNatives, estMobile } from '../fichiers/aide-fichiers';
import { ouvrirTempo, fermerTempo, plusRapide, tempo } from '../lecture/aide-lecture';

const annuler = (page: Page) => page.locator('#global-undo-btn').click();
const retablir = (page: Page) => page.locator('#global-redo-btn').click();
async function tempoPlusUn(page: Page) { await ouvrirTempo(page); await plusRapide(page).click(); await fermerTempo(page); }

test.describe('Ordre des annulations @grille', () => {
  test('une note, puis le tempo : Annuler rend d\'abord le tempo, puis la note ; Rétablir refait dans l\'ordre @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 1);
    await boutonEffacer(page).click();
    await expect.poll(() => nombreAllume(page, 1)).toBe(0);
    const c = cellule(page, 1, 1, 3);
    await c.click();
    await attendreNiveau(c, 'normal');
    const avant = await tempo(page);
    await tempoPlusUn(page);
    const apres = await tempo(page);
    expect(apres).toBeGreaterThan(avant);

    await annuler(page);
    expect(await tempo(page)).toBe(avant);
    await attendreNiveau(c, 'normal');
    await annuler(page);
    await attendreNiveau(c, 'vide');
    expect(await tempo(page)).toBe(avant);

    await retablir(page);
    await attendreNiveau(c, 'normal');
    expect(await tempo(page)).toBe(avant);
    await retablir(page);
    expect(await tempo(page)).toBe(apres);
    await attendreNiveau(c, 'normal');
  });

  test('le tempo, puis une note : Annuler rend d\'abord la note, puis le tempo @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 1);
    await boutonEffacer(page).click();
    await expect.poll(() => nombreAllume(page, 1)).toBe(0);
    const avant = await tempo(page);
    await tempoPlusUn(page);
    const apres = await tempo(page);
    const c = cellule(page, 1, 1, 3);
    await c.click();
    await attendreNiveau(c, 'normal');
    await annuler(page);
    await attendreNiveau(c, 'vide');
    expect(await tempo(page)).toBe(apres);
    await annuler(page);
    expect(await tempo(page)).toBe(avant);
  });

  const DEUX = bibliotheque([
    { id: 'a', nom: 'Alpha', accords: [{ root: 'C', quality: '' }, { root: 'G', quality: '' }] },
    { id: 'b', nom: 'Bravo', accords: [{ root: 'D', quality: 'min' }] },
  ], 'a');
  const nomsDe = async (page: Page) => (await morceauxStockes(page)).map(m => m.name).sort();
  async function supprimerBravo(page: Page) {
    repondreAuxBoitesNatives(page, true);
    await ouvrirMesMorceaux(page);
    if (estMobile(page)) await ligne(page, 'Bravo').getByRole('button', { name: 'Supprimer' }).tap();
    else await ligne(page, 'Bravo').getByRole('button', { name: 'Supprimer' }).click();
    await expect(ligne(page, 'Bravo')).toHaveCount(0);
    await fenetreMorceaux(page).getByRole('button', { name: 'Fermer' }).click();
    await expect(fenetreMorceaux(page)).toBeHidden();
  }

  test('un morceau supprimé, puis le tempo : Annuler rend le tempo, sans faire revenir le morceau ; Annuler encore le rend @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX });
    await supprimerBravo(page);
    const avant = await tempo(page);
    await tempoPlusUn(page);
    const apres = await tempo(page);
    await annuler(page);
    expect(await tempo(page)).toBe(avant);
    expect(await nomsDe(page)).toEqual(['Alpha']);
    await annuler(page);
    expect(await nomsDe(page)).toEqual(['Alpha', 'Bravo']);
    // Rétablir refait dans l'ordre : la suppression, puis le tempo.
    await retablir(page);
    expect(await nomsDe(page)).toEqual(['Alpha']);
    expect(await tempo(page)).toBe(avant);
    await retablir(page);
    expect(await tempo(page)).toBe(apres);
  });

  test('un réglage changé après une annulation : plus rien à rétablir, Rétablir est grisé', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: DEUX });
    await supprimerBravo(page);
    await annuler(page);
    await expect(page.locator('#global-redo-btn')).toBeEnabled();
    await tempoPlusUn(page);
    await expect(page.locator('#global-redo-btn')).toBeDisabled();
    expect(await nomsDe(page)).toEqual(['Alpha', 'Bravo']);
  });
});
