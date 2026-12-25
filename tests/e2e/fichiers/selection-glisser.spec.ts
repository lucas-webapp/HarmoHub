// MODULE « fichiers » — SÉLECTION MULTIPLE et GLISSER-DÉPOSER dans « Mes morceaux » (essai neutre du 02/12 : FI-03 ni glisser-déposer ni sélection multiple, FI-12 aucun retour
// après un déplacement). Cases à cocher, Ctrl / Maj + clic, Ctrl+A ; barre du bas (déplacer, exporter, supprimer) ; glisser une ligne par sa poignée sur un dossier ;
// un message dit où les morceaux sont allés, avec « Annuler » ; une seule étape d'annulation par geste.
import { test, expect } from '../support/fixtures';
import type { Page, Locator } from '@playwright/test';
import { bibliotheque, ouvrirMesMorceaux, fenetreMorceaux, groupe, morceauxStockes, telecharger, jsonDe, toast, repondreAuxBoitesNatives, titre } from './aide-fichiers';

const UN = [{ root: 'C', quality: '' }];
const DOSSIERS = ['Rock', 'Jazz', 'Brouillons'];
const MORCEAUX = [
  { id: 'a', nom: 'Alpha', dossier: 'Rock', savedAt: Date.UTC(2026, 10, 9) }, { id: 'b', nom: 'Bravo', dossier: 'Rock', savedAt: Date.UTC(2026, 10, 8) },
  { id: 'c', nom: 'Charlie', dossier: 'Rock', savedAt: Date.UTC(2026, 10, 7) }, { id: 'd', nom: 'Delta', dossier: 'Jazz', savedAt: Date.UTC(2026, 10, 6) },
  { id: 'e', nom: 'Écho', dossier: null, savedAt: Date.UTC(2026, 10, 5) },
].map(m => ({ ...m, accords: UN }));
const BIBLIO = { ...bibliotheque(MORCEAUX, 'a'), harmohubFolders: JSON.stringify(DOSSIERS) };

const ligne = (page: Page, nom: string): Locator => fenetreMorceaux(page).locator('.file-row').filter({ has: page.locator('.file-name', { hasText: new RegExp('^' + nom) }) });
const caseDe = (page: Page, nom: string): Locator => ligne(page, nom).locator('.file-select');
const barre = (page: Page): Locator => fenetreMorceaux(page).locator('#files-selection');
const dossierDe = async (page: Page, id: string) => (await morceauxStockes(page)).find(m => m.id === id)!.folder;

// Attrape la poignée d'une ligne et la mène sur l'en-tête d'un dossier, avec de vrais gestes de souris.
async function glisserVers(page: Page, depuis: string, dossier: string, lacher = true) {
  const h = (await ligne(page, depuis).locator('.file-poignee').boundingBox())!;
  const cible = (await groupe(page, dossier).locator('summary').boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + 6, h.y + h.height / 2 + 6, { steps: 3 });
  await page.mouse.move(cible.x + 120, cible.y + cible.height / 2, { steps: 10 });
  if (lacher) await page.mouse.up();
}

test.describe('Sélection multiple et glisser-déposer @fichiers', () => {
  test('cocher des morceaux : la barre du bas compte la sélection, « Désélectionner » la vide @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await expect(barre(page)).toBeHidden();
    await caseDe(page, 'Alpha').check();
    await expect(barre(page)).toContainText('1 morceau sélectionné');
    await caseDe(page, 'Bravo').check();
    await expect(barre(page)).toContainText('2 morceaux sélectionnés');
    await expect(ligne(page, 'Alpha')).toHaveClass(/selectionne/);
    await barre(page).getByRole('button', { name: 'Désélectionner' }).click();
    await expect(barre(page)).toBeHidden();
    await expect(caseDe(page, 'Alpha')).not.toBeChecked();
  });

  test('Ctrl + clic sur le nom sélectionne SANS ouvrir ; Maj + clic prend toute la plage ; Ctrl+A prend tout ce qui est affiché', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    test.skip(/mobile|iphone/i.test(test.info().project.name), 'Ctrl / Maj + clic : clavier');
    await ouvrirMesMorceaux(page);
    await ligne(page, 'Bravo').locator('.file-name').click({ modifiers: ['Control'] });
    await expect(fenetreMorceaux(page)).toBeVisible();                                  // la fenêtre est toujours là : rien n'a été ouvert
    await expect(caseDe(page, 'Bravo')).toBeChecked();
    await ligne(page, 'Charlie').locator('.file-name').click({ modifiers: ['Shift'] });
    await expect(caseDe(page, 'Charlie')).toBeChecked();
    await page.keyboard.press('Control+a');
    await expect(barre(page)).toContainText('5 morceaux sélectionnés');
    await page.keyboard.press('Escape');                                                // Échap défait la sélection, la fenêtre reste
    await expect(barre(page)).toBeHidden();
    await expect(fenetreMorceaux(page)).toBeVisible();
    await fenetreMorceaux(page).getByRole('searchbox').fill('al');                      // « Alpha » seulement : ce qui est AFFICHÉ
    await fenetreMorceaux(page).getByRole('heading', { name: 'Mes morceaux' }).click();  // hors du champ (Ctrl+A y sélectionne le texte, comme partout)
    await page.keyboard.press('Control+a');
    await expect(fenetreMorceaux(page).locator('.file-row')).toHaveCount(1);
    await expect(barre(page)).toContainText('1 morceau sélectionné');
  });

  test('« Déplacer vers… » déplace toute la sélection d\'un coup, le message le dit, « Annuler » du message remet tout @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await caseDe(page, 'Alpha').check();
    await caseDe(page, 'Écho').check();
    await barre(page).getByRole('combobox', { name: 'Déplacer la sélection vers un dossier' }).selectOption('Jazz');
    await expect(toast(page)).toContainText('2 morceaux déplacés vers « Jazz »');
    expect(await dossierDe(page, 'a')).toBe('Jazz');
    expect(await dossierDe(page, 'e')).toBe('Jazz');
    expect(await dossierDe(page, 'b')).toBe('Rock');
    await expect(barre(page)).toBeHidden();                                              // la sélection est consommée
    await toast(page).getByRole('button', { name: 'Annuler' }).click();
    expect(await dossierDe(page, 'a')).toBe('Rock');
    expect(await dossierDe(page, 'e')).toBeNull();                                       // UNE annulation remet les DEUX morceaux
  });

  test('glisser une ligne par sa poignée sur un dossier la déplace ; le dossier survolé s\'entoure ; message avec « Annuler » @critique', async ({ ouvrirAppli }) => {
    test.skip(/mobile|iphone/i.test(test.info().project.name), 'glissé : au téléphone la source et le dossier ne tiennent pas à l\'écran — on coche puis « Déplacer vers… »');
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await glisserVers(page, 'Bravo', 'Jazz', false);
    await expect(groupe(page, 'Jazz')).toHaveClass(/file-group-cible/);
    await expect(ligne(page, 'Bravo')).toHaveClass(/file-row-glisse/);
    await page.mouse.up();
    expect(await dossierDe(page, 'b')).toBe('Jazz');
    await expect(toast(page)).toContainText('« Bravo » déplacé vers « Jazz »');
    await expect(groupe(page, 'Jazz').locator('.file-name', { hasText: 'Bravo' })).toBeVisible();   // et on le voit à sa nouvelle place
    await page.keyboard.press('Control+z');
    expect(await dossierDe(page, 'b')).toBe('Rock');
  });

  test('glisser une ligne qui fait partie de la sélection emporte TOUTE la sélection', async ({ ouvrirAppli }) => {
    test.skip(/mobile|iphone/i.test(test.info().project.name), 'glissé : au téléphone la source et le dossier ne tiennent pas à l\'écran — on coche puis « Déplacer vers… »');
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await caseDe(page, 'Alpha').check();
    await caseDe(page, 'Charlie').check();
    await glisserVers(page, 'Alpha', 'Brouillons');
    expect(await dossierDe(page, 'a')).toBe('Brouillons');
    expect(await dossierDe(page, 'c')).toBe('Brouillons');
    expect(await dossierDe(page, 'b')).toBe('Rock');                                     // la ligne non cochée ne bouge pas
    await expect(toast(page)).toContainText('2 morceaux déplacés vers « Brouillons »');
  });

  test('déposer sur « Sans dossier » sort le morceau de son dossier ; échap pendant le glissé annule ; lâcher ailleurs ne fait rien', async ({ ouvrirAppli }) => {
    test.skip(/mobile|iphone/i.test(test.info().project.name), 'glissé : au téléphone la source et le dossier ne tiennent pas à l\'écran — on coche puis « Déplacer vers… »');
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await glisserVers(page, 'Alpha', 'Sans dossier');
    expect(await dossierDe(page, 'a')).toBeNull();
    await glisserVers(page, 'Bravo', 'Jazz', false);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect(await dossierDe(page, 'b')).toBe('Rock');
    await expect(fenetreMorceaux(page)).toBeVisible();                                   // Échap n'a défait que le glissé
    const h = (await ligne(page, 'Charlie').locator('.file-poignee').boundingBox())!;
    await page.mouse.move(h.x + 5, h.y + 5); await page.mouse.down();
    await page.mouse.move(h.x + 200, h.y + 5, { steps: 6 }); await page.mouse.up();      // lâché sur une ligne, pas sur un dossier
    expect(await dossierDe(page, 'c')).toBe('Rock');
  });

  test('« Supprimer » la sélection : confirmation, suppression d\'un coup, « Annuler » du message les ramène tous', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    const boites = repondreAuxBoitesNatives(page);
    await ouvrirMesMorceaux(page);
    await caseDe(page, 'Bravo').check();
    await caseDe(page, 'Delta').check();
    await barre(page).getByRole('button', { name: 'Supprimer' }).click();
    await expect.poll(() => boites.length).toBe(1);
    expect(boites[0]).toMatch(/^Supprimer 2 morceaux \?/);
    expect((await morceauxStockes(page)).map(m => m.name).sort()).toEqual(['Alpha', 'Charlie', 'Écho']);
    await toast(page).getByRole('button', { name: 'Annuler' }).click();
    expect((await morceauxStockes(page)).map(m => m.name).sort()).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta', 'Écho']);
  });

  test('supprimer la sélection qui contient le morceau OUVERT le ferme (« Nouveau morceau »)', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    repondreAuxBoitesNatives(page);
    await ouvrirMesMorceaux(page);
    await caseDe(page, 'Alpha').check();                                                 // « Alpha » est le morceau ouvert
    await barre(page).getByRole('button', { name: 'Supprimer' }).click();
    await expect(fenetreMorceaux(page).locator('.file-row')).toHaveCount(4);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await expect(titre(page)).toHaveText('Nouveau morceau');
  });

  test('« Sauvegarde » de la sélection : un seul fichier JSON qui contient exactement ces morceaux', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await caseDe(page, 'Charlie').check();
    await caseDe(page, 'Delta').check();
    const t = await telecharger(page, () => barre(page).getByRole('button', { name: 'Sauvegarde' }).click());
    const j = jsonDe(t);
    expect(j.songs.map((s: any) => s.name).sort()).toEqual(['Charlie', 'Delta']);
    expect(t.nom).toMatch(/2 morceaux/);
  });

  test('le menu déroulant d\'une ligne déplace toujours UN morceau, avec le même message et le même « Annuler »', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await ligne(page, 'Delta').locator('.file-folder-select').selectOption('Brouillons');
    await expect(toast(page)).toContainText('« Delta » déplacé vers « Brouillons »');
    expect(await dossierDe(page, 'd')).toBe('Brouillons');
  });
});
