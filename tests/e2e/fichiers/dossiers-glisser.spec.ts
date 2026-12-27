// MODULE « fichiers » — DÉPLACER DES DOSSIERS dans « Mes morceaux » (demande du 26/12) : glisser un dossier dans un autre par sa poignée, cocher plusieurs dossiers (et des
// morceaux avec), les déplacer, sauvegarder ou supprimer d'un coup. Même geste, même barre, même « Annuler » que pour les morceaux (selection-glisser.spec.ts).
import { test, expect } from '../support/fixtures';
import type { Page, Locator } from '@playwright/test';
import { bibliotheque, ouvrirMesMorceaux, fenetreMorceaux, morceauxStockes, telecharger, jsonDe, toast, repondreAuxBoitesNatives, ligne } from './aide-fichiers';

const UN = [{ root: 'C', quality: '' }];
const J = (n: number) => Date.UTC(2026, 10, n);
const BIBLIO = {
  ...bibliotheque([
    { id: 'a', nom: 'Rouge', accords: UN, dossier: 'Rock', savedAt: J(9) },
    { id: 'b', nom: 'Vert', accords: UN, dossier: 'Rock/Années 80', savedAt: J(8) },
    { id: 'c', nom: 'Mauve', accords: UN, dossier: 'Rock/Années 80/Live', savedAt: J(7) },
    { id: 'd', nom: 'Bleu', accords: UN, dossier: 'Jazz', savedAt: J(6) },
  ], 'a'),
  harmohubFolders: JSON.stringify(['Rock', 'Rock/Années 80', 'Rock/Années 80/Live', 'Jazz', 'Brouillons']),
};

const groupe = (page: Page, chemin: string): Locator => fenetreMorceaux(page).locator('details.file-group').filter({ has: page.locator(`.file-group-name[data-folder="${chemin}"]`) });
const caseDossier = (page: Page, chemin: string): Locator => groupe(page, chemin).locator('.dossier-select');
const barre = (page: Page): Locator => fenetreMorceaux(page).locator('#files-selection');
const destination = (page: Page): Locator => barre(page).getByRole('combobox', { name: 'Déplacer la sélection vers un dossier' });
const dossiers = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('harmohubFolders') || '[]') as string[]).sort());
const rangement = async (page: Page) => Object.fromEntries((await morceauxStockes(page)).map(m => [m.name, m.folder]));
const DEPART = ['Brouillons', 'Jazz', 'Rock', 'Rock/Années 80', 'Rock/Années 80/Live'];

async function saisirPoignee(page: Page, poignee: Locator) {
  await poignee.scrollIntoViewIfNeeded();
  const h = (await poignee.boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + 6, h.y + h.height / 2 + 4, { steps: 3 });
}
async function menerSur(page: Page, chemin: string) {
  const c = (await groupe(page, chemin).locator('summary').boundingBox())!;
  await page.mouse.move(c.x + 220, c.y + c.height / 2, { steps: 8 });
}
const poigneeDe = (page: Page, chemin: string) => groupe(page, chemin).locator('.dossier-poignee');

test.describe('Glisser un dossier dans un autre @fichiers @ordinateur', () => {
  test('le dossier, ses sous-dossiers et leurs morceaux suivent ; la cible s\'entoure ; message et UNE annulation @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await saisirPoignee(page, poigneeDe(page, 'Rock/Années 80'));
    await menerSur(page, 'Jazz');
    await expect(groupe(page, 'Jazz')).toHaveClass(/file-group-cible/);
    await expect(groupe(page, 'Rock/Années 80')).toHaveClass(/file-row-glisse/);
    await expect(groupe(page, 'Rock/Années 80/Live')).toHaveClass(/file-row-glisse/);
    await expect(page.locator('.files-fantome')).toHaveText('Années 80');
    await page.mouse.up();
    await expect(toast(page)).toContainText('« Années 80 » déplacé vers « Jazz »');
    expect(await dossiers(page)).toEqual(['Brouillons', 'Jazz', 'Jazz/Années 80', 'Jazz/Années 80/Live', 'Rock']);
    expect(await rangement(page)).toEqual({ Rouge: 'Rock', Vert: 'Jazz/Années 80', Mauve: 'Jazz/Années 80/Live', Bleu: 'Jazz' });
    await expect(groupe(page, 'Jazz')).toHaveJSProperty('open', true);                   // le relâchement ne l'a pas replié
    await toast(page).getByRole('button', { name: 'Annuler' }).click();
    expect(await dossiers(page)).toEqual(DEPART);
    expect(await rangement(page)).toEqual({ Rouge: 'Rock', Vert: 'Rock/Années 80', Mauve: 'Rock/Années 80/Live', Bleu: 'Jazz' });
  });

  test('« Sans dossier », montré le temps du geste s\'il est absent, remonte le dossier au premier niveau @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await expect(groupe(page, '')).toHaveCount(0);                                        // aucun morceau sans dossier : le groupe n'est pas là
    await saisirPoignee(page, poigneeDe(page, 'Rock/Années 80'));
    await groupe(page, '').scrollIntoViewIfNeeded();
    await menerSur(page, '');
    await expect(groupe(page, '')).toHaveClass(/file-group-cible/);
    await page.mouse.up();
    await expect(toast(page)).toContainText('« Années 80 » déplacé au premier niveau');
    expect(await dossiers(page)).toEqual(['Années 80', 'Années 80/Live', 'Brouillons', 'Jazz', 'Rock']);
    await expect(groupe(page, '')).toHaveCount(0);
  });

  test('ni sur lui-même, ni dans ses sous-dossiers, ni là où il est déjà : rien ne s\'entoure, rien ne bouge @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await saisirPoignee(page, poigneeDe(page, 'Rock/Années 80'));
    for (const interdit of ['Rock/Années 80', 'Rock/Années 80/Live', 'Rock']) {
      await menerSur(page, 'Jazz');
      await expect(fenetreMorceaux(page).locator('.file-group-cible')).toHaveCount(1);    // témoin : ailleurs, ça s'entoure
      await menerSur(page, interdit);
      await expect(fenetreMorceaux(page).locator('.file-group-cible'), interdit).toHaveCount(0);
    }
    await menerSur(page, 'Rock/Années 80/Live');
    await page.mouse.up();
    expect(await dossiers(page)).toEqual(DEPART);
  });

  test('Échap annule le geste et lui seul ; relâcher ensuite ne replie aucun dossier', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await saisirPoignee(page, poigneeDe(page, 'Rock/Années 80'));
    await menerSur(page, 'Jazz');
    await page.keyboard.press('Escape');
    await menerSur(page, 'Rock/Années 80');
    await page.mouse.up();
    await expect(fenetreMorceaux(page)).toBeVisible();
    expect(await dossiers(page)).toEqual(DEPART);
    await expect(page.locator('.files-fantome')).toHaveCount(0);
    await expect(groupe(page, '')).toHaveCount(0);                                        // la cible provisoire est repartie
    for (const d of DEPART) await expect(groupe(page, d), d).toHaveJSProperty('open', true);
  });

  test('un nom déjà pris à l\'arrivée est refusé, avec le message, sans rien toucher', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: { ...BIBLIO, harmohubFolders: JSON.stringify([...DEPART, 'Jazz/Années 80']) } });
    await ouvrirMesMorceaux(page);
    await saisirPoignee(page, poigneeDe(page, 'Rock/Années 80'));
    await menerSur(page, 'Jazz');
    await page.mouse.up();
    await expect(toast(page)).toContainText('Le dossier « Jazz › Années 80 » existe déjà');
    expect(await dossiers(page)).toEqual([...DEPART, 'Jazz/Années 80'].sort());
    expect((await rangement(page)).Vert).toBe('Rock/Années 80');
  });

  test('un dossier replié le reste après un déplacement, après « Annuler » et après un renommage @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await groupe(page, 'Rock/Années 80').locator('.file-group-name').click();
    await expect(groupe(page, 'Rock/Années 80')).toHaveJSProperty('open', false);
    // Le navigateur ferme le dossier tout de suite, l'appli redessine la liste juste après (événement « toggle ») : on attend que le sous-dossier ait disparu, sinon la poignée
    // saisie est celle d'une ligne remplacée (rouge 7 fois sur 8 rejoué en série, le 27/12).
    await expect(groupe(page, 'Rock/Années 80/Live')).toHaveCount(0);
    await saisirPoignee(page, poigneeDe(page, 'Rock/Années 80'));
    await menerSur(page, 'Jazz');
    await page.mouse.up();
    await expect(groupe(page, 'Jazz/Années 80')).toHaveJSProperty('open', false);
    await expect(groupe(page, 'Jazz/Années 80/Live')).toHaveCount(0);
    await toast(page).getByRole('button', { name: 'Annuler' }).click();
    await expect(groupe(page, 'Rock/Années 80')).toHaveJSProperty('open', false);
    await groupe(page, 'Rock').hover();
    await fenetreMorceaux(page).locator('[data-folder-action="rename"][data-folder="Rock"]').click();
    await page.locator('.file-group-name input').fill('Metal');
    await page.keyboard.press('Enter');
    await expect(groupe(page, 'Metal/Années 80')).toHaveJSProperty('open', false);
    await expect(groupe(page, 'Metal')).toHaveJSProperty('open', true);
  });

  test('cliquer la case ou la poignée ne replie pas le dossier ; Ctrl + clic sur l\'en-tête le coche ; Maj prend la suite', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await caseDossier(page, 'Jazz').click();
    await expect(caseDossier(page, 'Jazz')).toBeChecked();
    await poigneeDe(page, 'Jazz').click();
    await expect(groupe(page, 'Jazz')).toHaveJSProperty('open', true);
    await caseDossier(page, 'Jazz').click();
    await groupe(page, 'Rock').locator('.file-group-name').click({ modifiers: ['Control'] });
    await expect(caseDossier(page, 'Rock')).toBeChecked();
    await expect(groupe(page, 'Rock')).toHaveJSProperty('open', true);
    await groupe(page, 'Rock/Années 80/Live').locator('.file-group-name').click({ modifiers: ['Shift'] });
    await expect(barre(page)).toContainText('3 dossiers sélectionnés');
    await page.keyboard.press('Escape');
    await expect(barre(page)).toBeHidden();
    await expect(caseDossier(page, 'Rock')).not.toBeChecked();
    await groupe(page, 'Rock').locator('.file-group-name').click();                       // un clic simple replie toujours
    await expect(groupe(page, 'Rock')).toHaveJSProperty('open', false);
  });

  test('attraper un élément coché emporte dossiers ET morceaux cochés @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await caseDossier(page, 'Rock/Années 80').check();
    await ligne(page, 'Bleu').locator('.file-select').check();
    await saisirPoignee(page, poigneeDe(page, 'Rock/Années 80'));
    await expect(page.locator('.files-fantome')).toHaveText('1 dossier, 1 morceau');
    await menerSur(page, 'Brouillons');
    await page.mouse.up();
    await expect(toast(page)).toContainText('1 dossier, 1 morceau déplacés vers « Brouillons »');
    expect(await rangement(page)).toEqual({ Rouge: 'Rock', Vert: 'Brouillons/Années 80', Mauve: 'Brouillons/Années 80/Live', Bleu: 'Brouillons' });
    await page.keyboard.press('Control+z');
    expect(await dossiers(page)).toEqual(DEPART);
    expect((await rangement(page)).Bleu).toBe('Jazz');
  });
});

test.describe('Plusieurs dossiers à la fois @fichiers', () => {
  test('un dossier, son sous-dossier et un morceau dedans, tous cochés : UN déplacement, l\'arbre garde sa forme @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await caseDossier(page, 'Rock').check();
    await caseDossier(page, 'Rock/Années 80').check();
    await ligne(page, /^Vert/).locator('.file-select').check();
    await expect(barre(page)).toContainText('2 dossiers, 1 morceau sélectionnés');
    // un dossier coché n'est pas proposé comme destination de lui-même, ni ce qu'il contient
    await expect(destination(page).locator('option')).toHaveText(['Déplacer vers…', 'Sans dossier', 'Brouillons', 'Jazz']);
    await destination(page).selectOption('Jazz');
    await expect(toast(page)).toContainText('« Rock » déplacé vers « Jazz »');
    expect(await dossiers(page)).toEqual(['Brouillons', 'Jazz', 'Jazz/Rock', 'Jazz/Rock/Années 80', 'Jazz/Rock/Années 80/Live']);
    expect((await rangement(page)).Vert).toBe('Jazz/Rock/Années 80');
    await expect(barre(page)).toBeHidden();
    await toast(page).getByRole('button', { name: 'Annuler' }).click();
    expect(await dossiers(page)).toEqual(DEPART);
  });

  test('deux dossiers vers un troisième, puis « Premier niveau » les ressort', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await caseDossier(page, 'Rock/Années 80').check();
    await caseDossier(page, 'Jazz').check();
    await destination(page).selectOption('Brouillons');
    await expect(toast(page)).toContainText('2 dossiers déplacés vers « Brouillons »');
    expect(await dossiers(page)).toEqual(['Brouillons', 'Brouillons/Années 80', 'Brouillons/Années 80/Live', 'Brouillons/Jazz', 'Rock']);
    await caseDossier(page, 'Brouillons/Jazz').check();
    await destination(page).selectOption({ label: 'Premier niveau' });
    await expect(toast(page)).toContainText('« Jazz » déplacé au premier niveau');
    expect((await rangement(page)).Bleu).toBe('Jazz');
  });

  test('un seul nom déjà pris refuse TOUT le geste ; la sélection reste, on peut choisir ailleurs', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: { ...BIBLIO, harmohubFolders: JSON.stringify([...DEPART, 'Brouillons/Jazz']) } });
    await ouvrirMesMorceaux(page);
    await caseDossier(page, 'Rock').check();
    await caseDossier(page, 'Jazz').check();
    await destination(page).selectOption('Brouillons');
    await expect(toast(page)).toContainText('Le dossier « Brouillons › Jazz » existe déjà');
    expect(await dossiers(page)).toEqual([...DEPART, 'Brouillons/Jazz'].sort());
    await expect(barre(page)).toContainText('2 dossiers sélectionnés');
    await expect(destination(page)).toHaveValue('');
  });

  test('« Supprimer » : les dossiers partent, leurs morceaux remontent d\'un niveau, sauf ceux qui sont cochés @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    const boites = repondreAuxBoitesNatives(page);
    await ouvrirMesMorceaux(page);
    await caseDossier(page, 'Rock/Années 80').check();
    await ligne(page, 'Mauve').locator('.file-select').check();
    await barre(page).getByRole('button', { name: 'Supprimer' }).click();
    await expect.poll(() => boites.length).toBe(1);
    expect(boites[0]).toMatch(/^Supprimer 2 dossiers, 1 morceau \? 1 morceau de ces dossiers sera gardé/);
    expect(await dossiers(page)).toEqual(['Brouillons', 'Jazz', 'Rock']);
    expect(await rangement(page)).toEqual({ Rouge: 'Rock', Vert: 'Rock', Bleu: 'Jazz' });
    await toast(page).getByRole('button', { name: 'Annuler' }).click();
    expect(await dossiers(page)).toEqual(DEPART);
    expect((await rangement(page)).Mauve).toBe('Rock/Années 80/Live');
  });

  test('« Sauvegarde » d\'un dossier coché contient tous ses morceaux, sous-dossiers compris', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await caseDossier(page, 'Rock').check();
    const t = await telecharger(page, () => barre(page).getByRole('button', { name: 'Sauvegarde' }).click());
    expect(jsonDe(t).songs.map((s: any) => s.name).sort()).toEqual(['Mauve', 'Rouge', 'Vert']);
  });

  test('téléphone : la case du dossier se touche sans le replier, pas de poignée, rien ne déborde @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    test.skip(page.viewportSize()!.width >= 900, 'téléphone seulement');
    await ouvrirMesMorceaux(page);
    await caseDossier(page, 'Rock').tap();
    await expect(caseDossier(page, 'Rock')).toBeChecked();
    await expect(groupe(page, 'Rock')).toHaveJSProperty('open', true);
    await expect(poigneeDe(page, 'Rock')).toBeHidden();
    expect(await fenetreMorceaux(page).locator('.settings-content').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  });
});
