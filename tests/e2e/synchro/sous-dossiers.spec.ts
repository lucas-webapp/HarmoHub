// MODULE « synchro » — les SOUS-DOSSIERS voyagent dans le compte : un dossier « Rock/Années 80 » créé, renommé ou supprimé sur un appareil se retrouve tel quel sur l'autre.
// Un sous-dossier n'est qu'un dossier dont le nom est un chemin : la synchro n'a rien de nouveau à savoir, ce banc le fige (demande du 03/12).
import {
  test, expect, emailDe, connecter, attendreSynchronise, documentCloud, attendreNomsLocaux, bibliotheque, ouvrirMesMorceaux, groupe, fenetreMorceaux, repondreAuxBoitesNatives,
} from './aide-synchro';
import type { Page } from '@playwright/test';

const UN = [{ root: 'C', quality: '' }];
const BIBLIO = { ...bibliotheque([{ id: 'a', nom: 'Rouge', accords: UN, dossier: 'Rock/Années 80' }], 'a'), harmohubFolders: JSON.stringify(['Rock', 'Rock/Années 80']) };

const dossiersCloud = async (uid: string) => (((await documentCloud(uid, 'harmohub')) || {}).dossiers || []).filter((d: any) => !d.supprime).map((d: any) => d.nom).sort();
const dossiersLocaux = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('harmohubFolders') || '[]') as string[]).sort());
const dossierDuMorceau = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('harmohubSongs') || '[]') as any[]).find(s => s.name === 'Rouge')?.folder ?? null);

test.describe('Les sous-dossiers dans le cloud @synchro', () => {
  test('un sous-dossier part dans le cloud avec son parent, et un appareil neuf le retrouve en arbre @critique @ordinateur', async ({ ouvrirAppli, nouvelAppareilOuvert }, testInfo) => {
    const a = await ouvrirAppli({ reglages: BIBLIO });
    const email = emailDe(testInfo);
    const uid = await connecter(a, email);
    await attendreSynchronise(a);
    await expect.poll(() => dossiersCloud(uid), { timeout: 20_000 }).toEqual(['Rock', 'Rock/Années 80']);

    const b = await nouvelAppareilOuvert();
    await connecter(b, email);
    await attendreNomsLocaux(b, ['Rouge']);
    await attendreSynchronise(b);
    expect(await dossierDuMorceau(b)).toBe('Rock/Années 80');
    await ouvrirMesMorceaux(b);
    await expect(groupe(b, 'Années 80')).toBeVisible();
    await expect(groupe(b, 'Années 80').locator('.file-row')).toHaveCount(1);
  });

  test('renommer le parent sur A renomme le chemin du sous-dossier et du morceau sur B @critique @ordinateur', async ({ ouvrirAppli, nouvelAppareilOuvert }, testInfo) => {
    const a = await ouvrirAppli({ reglages: BIBLIO });
    const email = emailDe(testInfo);
    const uid = await connecter(a, email);
    await attendreSynchronise(a);
    const b = await nouvelAppareilOuvert();
    await connecter(b, email);
    await attendreNomsLocaux(b, ['Rouge']);
    await attendreSynchronise(b);

    await ouvrirMesMorceaux(a);
    await groupe(a, 'Rock').hover();
    await fenetreMorceaux(a).locator('[data-folder-action="rename"][data-folder="Rock"]').click();
    await a.locator('.file-group-name input').fill('Metal');
    await a.keyboard.press('Enter');
    await expect.poll(async () => (await dossiersCloud(uid)).join('|'), { timeout: 20_000 }).toContain('Metal/Années 80');
    expect(await dossiersCloud(uid)).not.toContain('Rock/Années 80');
    await expect.poll(() => dossierDuMorceau(b), { timeout: 30_000 }).toBe('Metal/Années 80');
    expect(await dossiersLocaux(b)).toEqual(['Metal', 'Metal/Années 80']);
  });

  test('DÉPLACER le dossier sur A (case cochée, « Premier niveau ») le déplace sur B avec son morceau, et « Annuler » le ramène des deux côtés @critique @ordinateur', async ({ ouvrirAppli, nouvelAppareilOuvert }, testInfo) => {
    const a = await ouvrirAppli({ reglages: BIBLIO });
    const email = emailDe(testInfo);
    const uid = await connecter(a, email);
    await attendreSynchronise(a);
    const b = await nouvelAppareilOuvert();
    await connecter(b, email);
    await attendreNomsLocaux(b, ['Rouge']);
    await attendreSynchronise(b);

    await ouvrirMesMorceaux(a);
    await groupe(a, 'Années 80').locator('.dossier-select').check();
    await fenetreMorceaux(a).getByRole('combobox', { name: 'Déplacer la sélection vers un dossier' }).selectOption({ label: 'Premier niveau' });
    await expect.poll(() => dossiersCloud(uid), { timeout: 20_000 }).toEqual(['Années 80', 'Rock']);
    await expect.poll(() => dossierDuMorceau(b), { timeout: 30_000 }).toBe('Années 80');
    await expect.poll(() => dossiersLocaux(b), { timeout: 20_000 }).toEqual(['Années 80', 'Rock']);

    await a.keyboard.press('Control+z');
    await expect.poll(() => dossiersCloud(uid), { timeout: 20_000 }).toEqual(['Rock', 'Rock/Années 80']);
    await expect.poll(() => dossierDuMorceau(b), { timeout: 30_000 }).toBe('Rock/Années 80');
    await expect.poll(() => dossiersLocaux(b), { timeout: 20_000 }).toEqual(['Rock', 'Rock/Années 80']);
  });

  test('supprimer le parent sur A supprime le sous-dossier sur B ; le morceau reste, « Sans dossier » @ordinateur', async ({ ouvrirAppli, nouvelAppareilOuvert }, testInfo) => {
    const a = await ouvrirAppli({ reglages: BIBLIO });
    repondreAuxBoitesNatives(a, true);
    const email = emailDe(testInfo);
    const uid = await connecter(a, email);
    await attendreSynchronise(a);
    const b = await nouvelAppareilOuvert();
    await connecter(b, email);
    await attendreNomsLocaux(b, ['Rouge']);
    await attendreSynchronise(b);

    await ouvrirMesMorceaux(a);
    await groupe(a, 'Rock').hover();
    await fenetreMorceaux(a).locator('[data-folder-action="delete"][data-folder="Rock"]').click();
    await expect.poll(() => dossiersCloud(uid), { timeout: 20_000 }).toEqual([]);
    await expect.poll(() => dossierDuMorceau(b), { timeout: 30_000 }).toBeNull();
    expect(await dossiersLocaux(b)).toEqual([]);
    await attendreNomsLocaux(b, ['Rouge']);
  });
});
