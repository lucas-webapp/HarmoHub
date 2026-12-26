// MODULE « fichiers » — le TRI de « Mes morceaux » (demande de l'utilisateur du 26/11) : dossiers ET morceaux, par nom (ordre alphabétique) ou par date de dernière
// modification, dans les deux sens ; le choix est retenu. « Sans dossier » reste en dernier.
// Depuis le 26/12, à l'ordinateur des EN-TÊTES DE COLONNE (Nom, Tonalité, Modifié) remplacent le groupe « Trier » : un clic trie, un second inverse. Le téléphone garde le
// groupe et son bouton de sens. Les parcours communs passent par `trierPar` et `inverser`, qui font le geste de l'appareil.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { bibliotheque, ouvrirMesMorceaux, fenetreMorceaux } from './aide-fichiers';

const UN = [{ root: 'C', quality: '' }];
const T = (n: number) => Date.UTC(2026, 10, n, 12);                      // n novembre 2026
// Noms choisis pour piéger le tri : casse, accent, chiffres.
const BIBLIO = bibliotheque([
  { id: 'a', nom: 'Zèbre', accords: UN, dossier: 'Beta', savedAt: T(10) },
  { id: 'b', nom: 'abeille', accords: UN, dossier: 'Alpha', savedAt: T(1) },
  { id: 'c', nom: 'Arbre 10', accords: UN, dossier: 'Alpha', savedAt: T(4) },
  { id: 'd', nom: 'Arbre 2', accords: UN, dossier: 'Alpha', savedAt: T(2) },
  { id: 'e', nom: 'Moto', accords: UN, savedAt: T(3) },
  { id: 'f', nom: 'Étoile', accords: UN, savedAt: T(5) },
], 'a');

const groupes = (page: Page) => fenetreMorceaux(page).locator('details.file-group');
const ordre = async (page: Page) => {
  const sortie: string[] = [];
  for (const g of await groupes(page).all()) {
    sortie.push(`# ${((await g.locator('.file-group-name').textContent()) || '').trim()}`);
    for (const n of await g.locator('.file-name').all()) sortie.push(((await n.textContent()) || '').replace(/\s+—\s*ouvert/, '').trim());
  }
  return sortie;
};
const segment = (page: Page, nom: string) => fenetreMorceaux(page).getByRole('radio', { name: nom, exact: true });
const sens = (page: Page) => fenetreMorceaux(page).locator('#files-tri-sens');
const colonne = (page: Page, nom: string) => fenetreMorceaux(page).locator('#files-colonnes').getByRole('button', { name: new RegExp('^' + nom) });
const etroit = (page: Page) => page.viewportSize()!.width < 900;
const trierPar = (page: Page, nom: string) => (etroit(page) ? segment(page, nom) : colonne(page, nom)).click();
const inverser = async (page: Page) => { if (etroit(page)) await sens(page).click(); else await fenetreMorceaux(page).locator('#files-colonnes [aria-pressed="true"]').click(); };
const attendreTri = async (page: Page, nom: string, libelleSens: string) => {
  if (etroit(page)) { await expect(segment(page, nom)).toHaveAttribute('aria-checked', 'true'); await expect(sens(page)).toHaveText(libelleSens); return; }
  await expect(colonne(page, nom)).toHaveAttribute('aria-pressed', 'true');
  await expect(colonne(page, nom)).toHaveAccessibleName(`${nom} : ${libelleSens}. Inverser`);
  await expect(fenetreMorceaux(page).locator('#files-colonnes [aria-pressed="true"]')).toHaveCount(1);
};

test.describe('Tri de « Mes morceaux » @fichiers', () => {
  test('par défaut : les plus récemment modifiés d\'abord, dossiers compris ; « Sans dossier » en dernier @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    expect(await ordre(page)).toEqual(['# Beta', 'Zèbre', '# Alpha', 'Arbre 10', 'Arbre 2', 'abeille', '# Sans dossier', 'Étoile', 'Moto']);
    await attendreTri(page, 'Modifié', 'Récents d\'abord');
  });

  test('« Nom » : ordre alphabétique des dossiers et des morceaux (casse, accents et nombres bien classés) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await trierPar(page, 'Nom');
    await attendreTri(page, 'Nom', 'A → Z');
    expect(await ordre(page)).toEqual(['# Alpha', 'abeille', 'Arbre 2', 'Arbre 10', '# Beta', 'Zèbre', '# Sans dossier', 'Étoile', 'Moto']);
  });

  test('le bouton d\'ordre inverse le tri : Z → A, puis anciens d\'abord ; « Sans dossier » reste en dernier @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await trierPar(page, 'Nom');
    await inverser(page);
    await attendreTri(page, 'Nom', 'Z → A');
    expect(await ordre(page)).toEqual(['# Beta', 'Zèbre', '# Alpha', 'Arbre 10', 'Arbre 2', 'abeille', '# Sans dossier', 'Moto', 'Étoile']);
    await trierPar(page, 'Modifié');                             // changer de critère reprend son sens naturel : récents d'abord
    await attendreTri(page, 'Modifié', 'Récents d\'abord');
    await inverser(page);
    await attendreTri(page, 'Modifié', 'Anciens d\'abord');
    expect(await ordre(page)).toEqual(['# Alpha', 'abeille', 'Arbre 2', 'Arbre 10', '# Beta', 'Zèbre', '# Sans dossier', 'Moto', 'Étoile']);
  });

  test('le choix est retenu : on rouvre la fenêtre, on recharge la page, il est toujours là', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await trierPar(page, 'Nom');
    await inverser(page);                                           // Z → A
    await page.keyboard.press('Escape');
    await expect(fenetreMorceaux(page)).toBeHidden();
    await ouvrirMesMorceaux(page);
    await attendreTri(page, 'Nom', 'Z → A');
    await page.reload();
    await page.waitForFunction(() => !!(window as any).app);
    await ouvrirMesMorceaux(page);
    await attendreTri(page, 'Nom', 'Z → A');
    expect((await ordre(page))[0]).toBe('# Beta');
  });

  test('un dossier vide passe après les autres en tri par date, quel que soit le sens ; en tri par nom il reste à sa place', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: { ...BIBLIO, harmohubFolders: JSON.stringify(['Alpha', 'Beta', 'Aaa vide']) } });
    await ouvrirMesMorceaux(page);
    expect((await ordre(page)).filter(l => l.startsWith('#'))).toEqual(['# Beta', '# Alpha', '# Aaa vide', '# Sans dossier']);
    await inverser(page);                                            // anciens d'abord
    expect((await ordre(page)).filter(l => l.startsWith('#'))).toEqual(['# Alpha', '# Beta', '# Aaa vide', '# Sans dossier']);
    await trierPar(page, 'Nom');
    expect((await ordre(page)).filter(l => l.startsWith('#'))).toEqual(['# Aaa vide', '# Alpha', '# Beta', '# Sans dossier']);
  });

  test('le tri se fait au clavier (Tab, Entrée) et le focus reste sur l\'en-tête pressé @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    test.skip(etroit(page), 'colonnes : ordinateur');
    await ouvrirMesMorceaux(page);
    await colonne(page, 'Nom').focus();
    await page.keyboard.press('Enter');
    await expect(colonne(page, 'Nom')).toBeFocused();
    await attendreTri(page, 'Nom', 'A → Z');
    await page.keyboard.press('Enter');
    await expect(colonne(page, 'Nom')).toBeFocused();
    await attendreTri(page, 'Nom', 'Z → A');
  });

  test('à l\'ordinateur : trois colonnes alignées avec les lignes, même dans un sous-dossier, et plus de groupe « Trier » @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: { ...bibliotheque([
      { id: 'a', nom: 'Rouge', accords: UN, dossier: 'Rock', root: 'A', mode: 'min', bpm: 96, savedAt: T(3) },
      { id: 'b', nom: 'Vert', accords: UN, dossier: 'Rock/Années 80', root: 'C', mode: 'maj', bpm: 120, savedAt: T(2) },
    ], 'a') } });
    test.skip(etroit(page), 'colonnes : ordinateur');
    await ouvrirMesMorceaux(page);
    await expect(segment(page, 'Nom')).toBeHidden();
    await expect(sens(page)).toBeHidden();
    expect((await fenetreMorceaux(page).locator('.files-colonne').allTextContents()).map(t => t.trim())).toEqual(['Nom', 'Tonalité', 'Modifié']);
    const texteX = (l: ReturnType<Page['locator']>) => l.evaluate(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().left; });
    for (const [col, cellule] of [['Tonalité', '.fm-ton'], ['Modifié', '.fm-date']] as const) {
      const x = await texteX(colonne(page, col));
      for (let i = 0; i < 2; i++) expect(Math.abs(await texteX(fenetreMorceaux(page).locator('.file-row').nth(i).locator(cellule)) - x), `${col}, ligne ${i}`).toBeLessThanOrEqual(2);
    }
    // les en-têtes restent visibles quand la liste défile, comme la recherche
    await fenetreMorceaux(page).locator('.settings-content').evaluate((e: HTMLElement) => { e.scrollTop = e.scrollHeight; });
    await expect(colonne(page, 'Modifié')).toBeInViewport();
  });

  test('au téléphone : le groupe « Trier » et son bouton de sens, pas de colonnes @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    test.skip(!etroit(page), 'téléphone seulement');
    await ouvrirMesMorceaux(page);
    await expect(segment(page, 'Nom')).toBeVisible();
    await expect(sens(page)).toBeVisible();
    await expect(fenetreMorceaux(page).locator('#files-colonnes')).toBeHidden();
  });
});
