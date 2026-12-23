// MODULE « sequenceur » — l'intensité des notes. À l'ordinateur : on choisit une ou plusieurs notes, puis p · mf · f (plus de mode depuis le 23/12, EF-08 ; ces tests
// ont été réécrits pour ce geste). Au téléphone : bouton « Intensité », allumé, un toucher change la force : normal → fort → doux → normal. La force est enregistrée par
// note (`intensiteVoix`, « voix:pas » → 90 fort, 55 doux). Une note étirée garde une seule force pour toute sa durée.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import {
  C_AM_F_G, cellule, notesAllumees, nombreAllume, ouvrirSurAccord, boutonEffacer, boutonIntensite, boutonNiveau, regler, etirerVers, poigneeDroite, attendreNiveau, motifStocke,
  toucher, estMobile, sequenceur,
} from './aide-sequenceur';
import { repondreAuxConfirmations } from '../grille/aide-grille';

async function accordVide(page: Page, n = 1) {
  await ouvrirSurAccord(page, n);
  if (estMobile(page)) await page.locator('#sq-portee-accord').tap();
  await (estMobile(page) ? boutonEffacer(page).tap() : boutonEffacer(page).click());
  await expect.poll(() => nombreAllume(page, n)).toBe(0);
}
const allumerIntensite = async (page: Page) => {
  await boutonIntensite(page).tap();
  await expect(boutonIntensite(page)).toHaveAttribute('aria-pressed', 'true');
};

test.describe('Intensité — ordinateur @sequenceur @ordinateur', () => {
  test('p · mf · f est toujours dans la barre, à la même place, grisé sans note choisie ; plus de mode à allumer @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    await expect(page.locator('#sq-niveaux')).toBeVisible();
    await expect(boutonIntensite(page)).toBeHidden();
    for (const n of ['doux', 'normal', 'fort'] as const) await expect(boutonNiveau(page, n)).toBeDisabled();
    const avant = (await boutonNiveau(page, 'fort').boundingBox())!;
    await cellule(page, 1, 1, 3).click();   // pose la note
    await cellule(page, 1, 1, 3).click();   // la choisit
    for (const n of ['doux', 'normal', 'fort'] as const) await expect(boutonNiveau(page, n)).toBeEnabled();
    await expect(boutonNiveau(page, 'normal')).toHaveAttribute('aria-pressed', 'true');
    expect((await boutonNiveau(page, 'fort').boundingBox())!.x).toBe(avant.x);
  });

  test('une note choisie puis « f », « p », « mf » : sa force change, elle ne disparaît jamais @critique', async ({ ouvrirAppli, garde }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    const note = cellule(page, 1, 1, 3);
    await note.click();
    await attendreNiveau(note, 'normal');
    for (const [n, iv] of [['fort', { '1:6': 90 }], ['doux', { '1:6': 55 }], ['normal', {}]] as const) {
      await regler(page, note, n);
      await attendreNiveau(note, n);
      await expect(boutonNiveau(page, n)).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(async () => (await motifStocke(page, 0, 1)).intensiteVoix).toEqual(iv);
    }
    expect(await nombreAllume(page, 1)).toBe(1);
    expect(garde.bloquees).toEqual([]);
  });

  test('un clic sur une note la choisit sans changer sa force', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    for (let i = 0; i < 3; i++) await cellule(page, 1, 1, 3).click({ delay: 20 });
    await attendreNiveau(cellule(page, 1, 1, 3), 'normal');
    expect((await motifStocke(page, 0, 1)).intensiteVoix ?? {}).toEqual({});
  });

  test('la force se règle note par note : les autres notes gardent la leur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    for (const [v, k] of [[0, 0], [1, 3], [2, 6]]) await cellule(page, 1, v, k).click();
    await regler(page, cellule(page, 1, 0, 0), 'fort');
    await regler(page, cellule(page, 1, 2, 6), 'doux');
    await expect.poll(() => notesAllumees(page, 1)).toEqual(['0.0:fort', '1.3:normal', '2.6:doux']);
  });

  test('une note étirée a une seule force pour toute sa durée', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    await cellule(page, 1, 1, 2).click();
    await etirerVers(page, poigneeDroite(cellule(page, 1, 1, 2)), cellule(page, 1, 1, 5));
    await expect.poll(() => nombreAllume(page, 1)).toBe(4);
    await regler(page, cellule(page, 1, 1, 4), 'fort');   // au milieu de la note
    await expect.poll(() => notesAllumees(page, 1)).toEqual(['1.2:fort', '1.3:fort', '1.4:fort', '1.5:fort']);
  });

  test('une note posée juste après un réglage est normale', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    await cellule(page, 1, 0, 1).click();
    await regler(page, cellule(page, 1, 0, 1), 'fort');
    await cellule(page, 1, 2, 5).click();
    await expect.poll(() => notesAllumees(page, 1)).toEqual(['0.1:fort', '2.5:normal']);
  });

  test('Ctrl+Z défait un changement de force', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    await cellule(page, 1, 1, 3).click();
    await regler(page, cellule(page, 1, 1, 3), 'fort');
    await attendreNiveau(cellule(page, 1, 1, 3), 'fort');
    await page.keyboard.press('Control+z');
    await attendreNiveau(cellule(page, 1, 1, 3), 'normal');
  });

  test('les forces sont retrouvées après un rechargement', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    repondreAuxConfirmations(page);
    await accordVide(page);
    await cellule(page, 1, 1, 3).click();
    await regler(page, cellule(page, 1, 1, 3), 'fort');
    await attendreNiveau(cellule(page, 1, 1, 3), 'fort');
    await page.reload();
    await expect(sequenceur(page)).toBeVisible();
    await attendreNiveau(cellule(page, 1, 1, 3), 'fort');
  });
});

test.describe('Intensité — téléphone @sequenceur @mobile', () => {
  test('le cycle fort → doux → normal boucle, sans jamais enlever la note @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    await toucher(page, cellule(page, 1, 1, 3));
    await attendreNiveau(cellule(page, 1, 1, 3), 'normal');
    await allumerIntensite(page);
    for (const attendu of ['fort', 'doux', 'normal', 'fort', 'doux'] as const) {
      await toucher(page, cellule(page, 1, 1, 3));
      await attendreNiveau(cellule(page, 1, 1, 3), attendu);
    }
    expect(await nombreAllume(page, 1)).toBe(1);
  });

  test('éteinte, un toucher sur une note l\'enlève au lieu de changer sa force', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    await toucher(page, cellule(page, 1, 1, 3));
    await attendreNiveau(cellule(page, 1, 1, 3), 'normal');
    await expect(boutonIntensite(page)).toHaveAttribute('aria-pressed', 'false');
    await toucher(page, cellule(page, 1, 1, 3));
    await attendreNiveau(cellule(page, 1, 1, 3), 'vide');
  });
});
