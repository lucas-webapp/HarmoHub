// MODULE « fichiers » — la fenêtre « Mes morceaux » au quotidien (essai neutre du 02/12 : FI-02 recherche, FI-04 clic sur le nom, FI-05 / FI-10 téléphone, FI-06 focus,
// FI-07 replis retenus, FI-08 en-têtes collants). Une bibliothèque assez grosse pour qu'il faille défiler : 36 morceaux dans 6 dossiers.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { bibliotheque, ouvrirMesMorceaux, fenetreMorceaux, groupe, titre, estMobile } from './aide-fichiers';

const UN = [{ root: 'C', quality: '' }];
const DOSSIERS = ['Rock', 'Jazz', 'Bossa nova', 'Chansons françaises', 'Été 2024', 'Brouillons'];
const MORCEAUX = Array.from({ length: 36 }, (_, i) => ({
  id: 's' + i, nom: ['Misty', 'Wave', 'Autumn Leaves', 'Blue Bossa', 'Summertime', 'Take Five'][i % 6] + ' ' + (1 + Math.floor(i / 6)), accords: UN,
  dossier: DOSSIERS[i % 6], savedAt: Date.UTC(2026, 10, 1 + (i % 27), 9 + (i % 9)),
}));
const BIBLIO = { ...bibliotheque(MORCEAUX, 's0'), harmohubFolders: JSON.stringify(DOSSIERS) };

const recherche = (page: Page) => fenetreMorceaux(page).getByRole('searchbox', { name: 'Rechercher un morceau ou un dossier' });
const noms = async (page: Page) => (await fenetreMorceaux(page).locator('.file-name').allTextContents()).map(t => t.replace(/\s+—\s*ouvert/, '').trim());
const dossiers = async (page: Page) => (await fenetreMorceaux(page).locator('.file-group-name').allTextContents()).map(t => t.trim());

test.describe('Mes morceaux : recherche, replis, en-têtes @fichiers', () => {
  test('la recherche filtre par nom de morceau ET par nom de dossier, sans casse ni accents @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    expect((await noms(page)).length).toBe(36);
    await recherche(page).fill('MISTY');
    await expect(fenetreMorceaux(page).locator('.files-resultats')).toHaveText('6 morceaux trouvés');
    expect((await noms(page)).every(n => /^Misty /.test(n))).toBe(true);
    await recherche(page).fill('ete');                                  // « Été 2024 » : le dossier lui-même répond, avec tous ses morceaux
    await expect(fenetreMorceaux(page).locator('.files-resultats')).toHaveText('6 morceaux trouvés');
    expect(await dossiers(page)).toEqual(['Été 2024']);
    await recherche(page).fill('introuvable');
    await expect(fenetreMorceaux(page).locator('.files-resultats')).toHaveText('Aucun morceau ne correspond.');
    expect(await noms(page)).toEqual([]);
  });

  test('Échap efface la recherche d\'abord ; un second Échap ferme la fenêtre ; la recherche repart à zéro à la réouverture', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await recherche(page).fill('blue');
    await expect(fenetreMorceaux(page).locator('.files-resultats')).toBeVisible();
    await recherche(page).press('Escape');
    await expect(fenetreMorceaux(page)).toBeVisible();
    await expect(recherche(page)).toHaveValue('');
    expect((await noms(page)).length).toBe(36);
    await recherche(page).fill('blue');
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await expect(fenetreMorceaux(page)).toBeHidden();
    await ouvrirMesMorceaux(page);
    await expect(recherche(page)).toHaveValue('');
  });

  test('taper garde le focus et le curseur dans le champ (la liste est redessinée à chaque touche)', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await recherche(page).click();
    await page.keyboard.type('wave');
    await expect(recherche(page)).toBeFocused();
    await expect(recherche(page)).toHaveValue('wave');
  });

  test('FI-07 : les dossiers repliés le restent à la réouverture et au rechargement ; « Tout replier » / « Tout déplier » @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await groupe(page, 'Rock').locator('summary').first().click();
    await expect(groupe(page, 'Rock').first()).toHaveJSProperty('open', false);
    await page.keyboard.press('Escape');
    await ouvrirMesMorceaux(page);
    await expect(groupe(page, 'Rock').first()).toHaveJSProperty('open', false);
    await expect(groupe(page, 'Jazz').first()).toHaveJSProperty('open', true);
    await page.reload();
    await page.waitForFunction(() => !!(window as any).app);
    await ouvrirMesMorceaux(page);
    await expect(groupe(page, 'Rock').first()).toHaveJSProperty('open', false);
    await fenetreMorceaux(page).getByRole('button', { name: 'Tout replier' }).click();
    await expect(fenetreMorceaux(page).locator('details.file-group[open]')).toHaveCount(0);
    expect((await noms(page)).length).toBe(36);                         // repliés, les morceaux restent dans la page mais cachés
    await fenetreMorceaux(page).getByRole('button', { name: 'Tout déplier' }).click();
    await expect(fenetreMorceaux(page).locator('details.file-group[open]')).toHaveCount(6);
  });

  test('pendant une recherche tout est ouvert, et rien n\'est retenu de ces ouvertures', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await fenetreMorceaux(page).getByRole('button', { name: 'Tout replier' }).click();
    await recherche(page).fill('misty');                                // tous les « Misty » sont dans « Rock » : un seul dossier répond, et il est ouvert
    await expect(fenetreMorceaux(page).locator('details.file-group[open]')).toHaveCount(1);
    await recherche(page).fill('');
    await expect(fenetreMorceaux(page).locator('details.file-group[open]')).toHaveCount(0);   // la recherche n'a rien déplié pour de bon
  });

  test('FI-04 : un clic sur le NOM du morceau l\'ouvre (plus besoin de viser le petit ▶) @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    await recherche(page).fill('Take Five 2');
    await fenetreMorceaux(page).locator('.file-name', { hasText: 'Take Five 2' }).click();
    await expect(fenetreMorceaux(page)).toBeHidden();
    await expect(titre(page)).toHaveText('Take Five 2');
  });

  test('FI-08 : la barre d\'outils et la recherche restent visibles quand la liste défile (ordinateur) ; la recherche seule au téléphone @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    const corps = fenetreMorceaux(page).locator('.settings-content');
    await corps.evaluate((e: HTMLElement) => { e.scrollTop = e.scrollHeight; });
    await expect(recherche(page)).toBeInViewport();
    if (!estMobile(page)) await expect(fenetreMorceaux(page).getByRole('button', { name: 'Nouveau dossier' })).toBeInViewport();
    // le titre du dossier dont on lit les morceaux reste collé sous l'en-tête
    const visibles = await fenetreMorceaux(page).locator('details.file-group > summary').evaluateAll((els: Element[]) => els.filter(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < 400; }).length);
    expect(visibles).toBeGreaterThan(0);
  });

  test('FI-06 : à l\'ouverture le focus est DANS la fenêtre (sur la recherche à l\'ordinateur) et Tab n\'en sort pas @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    await ouvrirMesMorceaux(page);
    const dedans = () => page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('#files-overlay'));
    await expect.poll(dedans).toBe(true);
    // la recherche ne prend le focus qu'avec une souris (survol + pointeur fin) : sur tablette, le clavier tactile s'ouvrirait de lui-même
    const pointeurFin = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
    if (!estMobile(page) && pointeurFin) await expect(recherche(page)).toBeFocused();
    for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); expect(await dedans()).toBe(true); }
    // en arrière depuis le début de la fenêtre, sans piège le focus repartirait derrière elle (dans la page) : il doit boucler à l'intérieur
    await recherche(page).focus();
    for (let i = 0; i < 16; i++) { await page.keyboard.press('Shift+Tab'); expect(await dedans(), `Maj+Tab n°${i + 1}`).toBe(true); }
  });

  test('FI-05 / FI-10 : au téléphone les boutons font 44 px, la barre d\'outils passe à la ligne et rien ne sort de l\'écran', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: BIBLIO });
    test.skip(!estMobile(page), 'téléphone seulement');
    await ouvrirMesMorceaux(page);
    const fen = (await fenetreMorceaux(page).boundingBox())!;
    const boutons = fenetreMorceaux(page).locator('.files-entete button, .file-row .icon-btn');
    const n = await boutons.count();
    expect(n).toBeGreaterThan(8);
    for (let i = 0; i < Math.min(n, 14); i++) {
      const b = (await boutons.nth(i).boundingBox())!;
      expect(b.height, `bouton ${i}`).toBeGreaterThanOrEqual(43.5);
      expect(b.x + b.width, `bouton ${i} dans la fenêtre`).toBeLessThanOrEqual(fen.x + fen.width + 1);
    }
    await expect(fenetreMorceaux(page).getByRole('button', { name: 'Importer une bibliothèque' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});
