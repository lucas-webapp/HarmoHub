// MODULE « fichiers » — SOUS-DOSSIERS, lignes plus riches et tri par tonalité / tempo dans « Mes morceaux » (retour de l'utilisateur du 03/12 : « si je commence à avoir beaucoup
// de morceaux, il faudra que je trie ; aujourd'hui c'est peu lisible et tout gérer par les petits boutons à droite est un peu long »).
// Un sous-dossier est un dossier dont le nom est un chemin « Rock/Années 80 » : rien ne change dans ce qui est enregistré, seul l'affichage en fait un arbre.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { bibliotheque, ouvrirMesMorceaux, fenetreMorceaux, groupe, ligne, morceauxStockes, repondreAuxBoitesNatives } from './aide-fichiers';

const UN = [{ root: 'C', quality: '' }, { root: 'G', quality: '' }];
const BIBLIO = (morceaux: Parameters<typeof bibliotheque>[0], dossiers: string[]) => ({ ...bibliotheque(morceaux, morceaux[0].id), harmohubFolders: JSON.stringify(dossiers) });
const ARBRE = BIBLIO([
  { id: 'a', nom: 'Rouge', accords: UN, dossier: 'Rock', root: 'A', mode: 'min', bpm: 96, savedAt: Date.UTC(2026, 10, 3) },
  { id: 'b', nom: 'Vert', accords: UN, dossier: 'Rock/Années 80', root: 'C', mode: 'maj', bpm: 120, savedAt: Date.UTC(2026, 10, 2) },
  { id: 'c', nom: 'Bleu', accords: UN, dossier: 'Jazz', savedAt: Date.UTC(2026, 10, 1) },
], ['Rock', 'Rock/Années 80', 'Jazz']);

const dossiersStockes = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('harmohubFolders') || '[]') as string[]);
const noms = async (page: Page) => (await fenetreMorceaux(page).locator('.file-group-name').allTextContents()).map(t => t.trim());
const actionDossier = (page: Page, dossier: string, action: 'rename' | 'delete' | 'subfolder') =>
  fenetreMorceaux(page).locator(`[data-folder-action="${action}"][data-folder="${dossier}"]`);

test.describe('Sous-dossiers dans « Mes morceaux » @fichiers', () => {
  test('un chemin « Rock/Années 80 » s\'affiche en arbre : le sous-dossier suit son parent, en retrait, avec le nom court @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    await ouvrirMesMorceaux(page);
    expect(await noms(page)).toEqual(['Rock', 'Années 80', 'Jazz']);   // l'ordre du tri par défaut (récents d'abord) : le dossier de Rock contient le plus récent
    const retrait = (nom: string) => groupe(page, nom).evaluate(el => getComputedStyle(el.querySelector('summary')!).paddingLeft);
    expect(parseFloat(await retrait('Années 80'))).toBeGreaterThan(parseFloat(await retrait('Rock')));
    await expect(groupe(page, 'Années 80').locator('.file-group-name')).toHaveAttribute('title', 'Rock › Années 80');
    // le nombre d'un dossier compte aussi ses sous-dossiers
    await expect(groupe(page, 'Rock').locator('summary .count')).toHaveText('(2)');
    await expect(groupe(page, 'Années 80').locator('summary .count')).toHaveText('(1)');
    await expect(groupe(page, 'Rock').locator('.file-row')).toHaveCount(1);   // seul « Rouge » est directement dans Rock
  });

  test('replier un dossier cache ses sous-dossiers ; le déplier les remet @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    await ouvrirMesMorceaux(page);
    await groupe(page, 'Rock').locator('summary').click();
    await expect(groupe(page, 'Années 80')).toHaveCount(0);
    await expect(ligne(page, /^Vert/)).toHaveCount(0);
    await expect(groupe(page, 'Jazz')).toBeVisible();
    await groupe(page, 'Rock').locator('summary').click();
    await expect(groupe(page, 'Années 80')).toBeVisible();
    await expect(ligne(page, /^Vert/)).toBeVisible();
  });

  test('« Nouveau sous-dossier » ajoute une ligne de saisie sous le dossier ; le nom devient « Parent/Enfant » @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    await ouvrirMesMorceaux(page);
    await groupe(page, 'Jazz').hover();
    await actionDossier(page, 'Jazz', 'subfolder').click();
    const champ = page.getByRole('textbox', { name: /Nom du nouveau sous-dossier de « Jazz »/ });
    await expect(champ).toBeFocused();
    await champ.fill('Manouche');
    await page.keyboard.press('Enter');
    await expect(groupe(page, 'Manouche')).toBeVisible();
    expect(await dossiersStockes(page)).toContain('Jazz/Manouche');
    // un sous-dossier vide dit « Dossier vide » ; son parent, qui n'a plus de morceau direct, aussi n'affiche plus que son enfant
    await expect(groupe(page, 'Manouche')).toContainText('Dossier vide');
  });

  test('« Nouveau dossier » accepte un chemin : « Funk/Années 70 » crée Funk et son sous-dossier @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    await ouvrirMesMorceaux(page);
    await fenetreMorceaux(page).getByRole('button', { name: 'Nouveau dossier' }).click();
    await page.locator('#new-folder-input').fill('Funk / Années 70');
    await page.keyboard.press('Enter');
    const dossiers = await dossiersStockes(page);
    expect(dossiers).toContain('Funk');
    expect(dossiers).toContain('Funk/Années 70');
  });

  test('renommer un dossier renomme aussi ses sous-dossiers et les morceaux ; changer le début du chemin le DÉPLACE @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    await ouvrirMesMorceaux(page);
    await groupe(page, 'Rock').hover();
    await actionDossier(page, 'Rock', 'rename').click();
    await page.locator('.file-group-name input').fill('Metal');
    await page.keyboard.press('Enter');
    expect((await dossiersStockes(page)).sort()).toEqual(['Jazz', 'Metal', 'Metal/Années 80']);
    expect((await morceauxStockes(page)).map(m => `${m.name}:${m.folder}`).sort()).toEqual(['Bleu:Jazz', 'Rouge:Metal', 'Vert:Metal/Années 80']);
    // déplacer le sous-dossier sous Jazz, en changeant le début de son chemin
    await groupe(page, 'Années 80').hover();
    await actionDossier(page, 'Metal/Années 80', 'rename').click();
    await page.locator('.file-group-name input').fill('Jazz/Années 80');
    await page.keyboard.press('Enter');
    expect((await dossiersStockes(page)).sort()).toEqual(['Jazz', 'Jazz/Années 80', 'Metal']);
    expect((await morceauxStockes(page)).find(m => m.name === 'Vert')!.folder).toBe('Jazz/Années 80');
  });

  test('un dossier ne peut pas entrer dans son propre sous-dossier @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    await ouvrirMesMorceaux(page);
    await groupe(page, 'Rock').hover();
    await actionDossier(page, 'Rock', 'rename').click();
    await page.locator('.file-group-name input').fill('Rock/Années 80/Dedans');
    await page.keyboard.press('Enter');
    await expect(page.locator('#toast')).toContainText('Un dossier ne peut pas entrer dans lui-même');
    expect((await dossiersStockes(page)).sort()).toEqual(['Jazz', 'Rock', 'Rock/Années 80']);
  });

  test('supprimer un dossier supprime ses sous-dossiers ; les morceaux remontent dans le dossier parent (ou « Sans dossier ») @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    const messages = repondreAuxBoitesNatives(page, true);
    await ouvrirMesMorceaux(page);
    // un sous-dossier : ses morceaux remontent dans « Rock »
    await groupe(page, 'Années 80').hover();
    await actionDossier(page, 'Rock/Années 80', 'delete').click();
    await expect.poll(() => messages.length).toBe(1);
    expect(messages[0]).toContain('repasseront dans « Rock »');
    expect((await morceauxStockes(page)).find(m => m.name === 'Vert')!.folder).toBe('Rock');
    expect(await dossiersStockes(page)).not.toContain('Rock/Années 80');
    // le dossier de premier niveau : tout repasse « Sans dossier »
    await groupe(page, 'Rock').hover();
    await actionDossier(page, 'Rock', 'delete').click();
    await expect.poll(() => messages.length).toBe(2);
    expect(messages[1]).toContain('repasseront en « Sans dossier »');
    expect((await morceauxStockes(page)).filter(m => m.folder === null).map(m => m.name).sort()).toEqual(['Rouge', 'Vert']);
  });

  test('supprimer le dossier parent emporte ses sous-dossiers d\'un coup ; les morceaux de tout l\'ensemble passent « Sans dossier » @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    repondreAuxBoitesNatives(page, true);
    await ouvrirMesMorceaux(page);
    await groupe(page, 'Rock').hover();
    await actionDossier(page, 'Rock', 'delete').click();
    await expect(groupe(page, 'Années 80')).toHaveCount(0);
    expect(await dossiersStockes(page)).toEqual(['Jazz']);
    expect((await morceauxStockes(page)).map(m => `${m.name}:${m.folder}`).sort()).toEqual(['Bleu:Jazz', 'Rouge:null', 'Vert:null']);
  });

  test('le message de suppression annonce les sous-dossiers emportés @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    const messages = repondreAuxBoitesNatives(page, false);   // on refuse : on lit seulement le message
    await ouvrirMesMorceaux(page);
    await groupe(page, 'Rock').hover();
    await actionDossier(page, 'Rock', 'delete').click();
    await expect.poll(() => messages.length).toBe(1);
    expect(messages[0]).toContain('Ses 1 sous-dossier(s) seront supprimés aussi');
    expect((await dossiersStockes(page)).sort()).toEqual(['Jazz', 'Rock', 'Rock/Années 80']);   // refusé : rien n'a bougé
  });

  test('le menu « déplacer vers » d\'un morceau liste les sous-dossiers avec leur chemin, et y range le morceau @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    await ouvrirMesMorceaux(page);
    const choix = ligne(page, 'Bleu').locator('.file-folder-select');
    await expect(choix.locator('option')).toHaveText(['Sans dossier', 'Rock', 'Rock › Années 80', 'Jazz', '+ Nouveau dossier…']);
    await choix.selectOption({ label: 'Rock › Années 80' });
    expect((await morceauxStockes(page)).find(m => m.name === 'Bleu')!.folder).toBe('Rock/Années 80');
  });

  test('la ligne d\'un morceau dit sa tonalité et son tempo, avant son nombre d\'accords @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    await ouvrirMesMorceaux(page);
    await expect(ligne(page, 'Rouge')).toContainText('A mineur · 96 BPM · 2 accord(s)');
    await expect(ligne(page, /^Vert/)).toContainText('C majeur · 120 BPM · 2 accord(s)');
    await expect(ligne(page, 'Bleu')).toContainText('2 accord(s)');   // un morceau ancien, sans tonalité ni tempo : la ligne reste celle d'avant
    await expect(ligne(page, 'Bleu')).not.toContainText('BPM');
  });

  test('la recherche montre le chemin complet des sous-dossiers qui répondent @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    await ouvrirMesMorceaux(page);
    await fenetreMorceaux(page).getByRole('searchbox', { name: 'Rechercher un morceau ou un dossier' }).fill('vert');
    expect(await noms(page)).toEqual(['Rock › Années 80']);
  });

  test('téléphone : l\'arbre s\'affiche aussi, avec un retrait plus étroit @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: ARBRE });
    await ouvrirMesMorceaux(page);
    expect(await noms(page)).toEqual(['Rock', 'Années 80', 'Jazz']);
    await expect(groupe(page, 'Années 80')).toBeVisible();
  });
});

test.describe('Tri de « Mes morceaux » par tonalité et par tempo @fichiers', () => {
  const MORCEAUX = BIBLIO([
    { id: 'a', nom: 'Aube', accords: UN, root: 'D', mode: 'maj', bpm: 140, savedAt: Date.UTC(2026, 10, 5) },
    { id: 'b', nom: 'Brume', accords: UN, root: 'C', mode: 'min', bpm: 70, savedAt: Date.UTC(2026, 10, 4) },
    { id: 'c', nom: 'Cime', accords: UN, root: 'C', mode: 'maj', bpm: 100, savedAt: Date.UTC(2026, 10, 3) },
    { id: 'd', nom: 'Dune', accords: UN, savedAt: Date.UTC(2026, 10, 2) },                 // ancien morceau : ni tonalité ni tempo
    { id: 'e', nom: 'Écho', accords: UN, root: 'A#', mode: 'maj', bpm: 100, savedAt: Date.UTC(2026, 10, 1) },
  ], []);
  const ordre = async (page: Page) => (await fenetreMorceaux(page).locator('.file-name').allTextContents()).map(t => t.replace(/\s+—\s*ouvert/, '').trim());
  const segment = (page: Page, nom: string) => fenetreMorceaux(page).getByRole('radio', { name: nom, exact: true });

  test('Tonalité : do majeur, do mineur, ré… ; le sens s\'inverse ; sans tonalité en dernier dans les deux sens @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: MORCEAUX });
    await ouvrirMesMorceaux(page);
    await segment(page, 'Tonalité').click();
    expect(await ordre(page)).toEqual(['Cime', 'Brume', 'Aube', 'Écho', 'Dune']);
    await expect(fenetreMorceaux(page).locator('#files-tri-sens')).toHaveText('C → B');
    await fenetreMorceaux(page).locator('#files-tri-sens').click();
    expect(await ordre(page)).toEqual(['Écho', 'Aube', 'Brume', 'Cime', 'Dune']);
  });

  test('Tempo : lents d\'abord, puis rapides d\'abord ; sans tempo en dernier ; le choix est retenu @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: MORCEAUX });
    await ouvrirMesMorceaux(page);
    await segment(page, 'Tempo').click();
    expect(await ordre(page)).toEqual(['Brume', 'Cime', 'Écho', 'Aube', 'Dune']);   // à tempo égal (Cime, Écho) : par nom
    await expect(fenetreMorceaux(page).locator('#files-tri-sens')).toHaveText('Lents d\'abord');
    await fenetreMorceaux(page).locator('#files-tri-sens').click();
    expect(await ordre(page)).toEqual(['Aube', 'Cime', 'Écho', 'Brume', 'Dune']);
    await page.reload();
    await ouvrirMesMorceaux(page);
    await expect(segment(page, 'Tempo')).toHaveAttribute('aria-checked', 'true');
    await expect(fenetreMorceaux(page).locator('#files-tri-sens')).toHaveText('Rapides d\'abord');
  });

  test('téléphone : les quatre critères de tri sont atteignables au doigt @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: MORCEAUX });
    await ouvrirMesMorceaux(page);
    for (const nom of ['Nom', 'Modifié', 'Tonalité', 'Tempo']) await expect(segment(page, nom)).toBeVisible();
  });
});
