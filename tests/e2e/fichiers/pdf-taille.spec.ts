// MODULE « fichiers » — taille du PDF de la grille : hauteur des cases et morceaux longs coupés en pages (essai neutre du 02/12, EX-02 / EX-03 / EX-05).
// Demande de l'utilisateur : « la grille est un peu petite en hauteur parfois, je veux pouvoir la personnaliser en hauteur / largeur ».
// On compte les pages du vrai PDF téléchargé ; les diagrammes sont coupés pour que seules les pages de grille comptent.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { choisirDansMenuFichiers, telecharger, Telechargement, ouvrirOngletPdf } from './aide-fichiers';
import { reglagesMorceau } from '../grille/aide-grille';

const ROOTS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const accordsN = (n: number) => Array.from({ length: n }, (_, i) => ({ root: ROOTS[i % 7], quality: '' }));
const pagesPdf = (t: Telechargement) => (t.contenu.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
const fenetre = (page: Page) => page.getByRole('dialog', { name: 'Exporter en PDF' });

// Exporte avec les réglages donnés (diagrammes toujours coupés) et renvoie le PDF.
async function exporter(page: Page, o: { hauteur?: string; pages?: string; mesures?: string } = {}) {
  await choisirDansMenuFichiers(page, /Exporter en PDF/);
  const f = fenetre(page);
  const diag = f.getByRole('switch', { name: 'Diagrammes des accords sur le PDF' });
  if ((await diag.getAttribute('aria-checked')) === 'true') await diag.click();
  if (o.hauteur) { await ouvrirOngletPdf(page, 'Hauteur des cases'); await f.getByRole('combobox', { name: 'Hauteur des cases' }).selectOption(o.hauteur); }
  if (o.pages) { await ouvrirOngletPdf(page, 'Morceau long'); await f.getByRole('combobox', { name: 'Morceau long' }).selectOption(o.pages); }
  if (o.mesures) { await ouvrirOngletPdf(page, 'Mesures par ligne'); await f.getByRole('combobox', { name: 'Mesures par ligne' }).selectOption(o.mesures); }
  return telecharger(page, () => f.getByRole('button', { name: 'Exporter' }).click());
}

const longMorceau = () => reglagesMorceau([
  { titre: 'Couplet', accords: accordsN(24) }, { titre: 'Refrain', accords: accordsN(24) }, { titre: 'Pont', accords: accordsN(24) },
], 'Long');

test.describe('Taille du PDF de la grille @fichiers', () => {
  test('la fenêtre propose « Hauteur des cases » (Normale) et « Morceau long » (Couper en pages) @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: accordsN(4) }], 'Demo') });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    const f = fenetre(page);
    await ouvrirOngletPdf(page, 'Hauteur des cases');
    await expect(f.getByRole('combobox', { name: 'Hauteur des cases' })).toHaveValue('normal');
    await ouvrirOngletPdf(page, 'Hauteur des cases');
    await expect(f.getByRole('combobox', { name: 'Hauteur des cases' }).locator('option')).toHaveText(['Compacte', 'Normale', 'Aérée', 'Grande']);
    await ouvrirOngletPdf(page, 'Morceau long');
    await expect(f.getByRole('combobox', { name: 'Morceau long' })).toHaveValue('couper');
  });

  test('des cases plus hautes remplissent plus de pages ; des cases compactes en tiennent plus sur une @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: accordsN(24) }, { titre: 'Refrain', accords: accordsN(16) }], 'Moyen') });
    const compacte = await exporter(page, { hauteur: 'compact' });
    const grande = await exporter(page, { hauteur: 'grande' });
    expect(pagesPdf(compacte)).toBe(1);
    expect(pagesPdf(grande)).toBeGreaterThan(pagesPdf(compacte));
  });

  test('un long morceau est coupé en pages au lieu d\'être réduit @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: longMorceau() });
    const coupe = await exporter(page, { mesures: '2' });   // 72 accords à 2 par ligne : tenait sur une page à 37 %
    expect(pagesPdf(coupe)).toBeGreaterThanOrEqual(2);
    const reduit = await exporter(page, { mesures: '2', pages: 'reduire' });
    expect(pagesPdf(reduit)).toBe(1);
  });

  test('« Tout sur une page » reste possible et les choix sont retenus d\'un export au suivant @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: longMorceau() });
    await exporter(page, { hauteur: 'aere', pages: 'reduire' });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    await ouvrirOngletPdf(page, 'Hauteur des cases');
    await expect(fenetre(page).getByRole('combobox', { name: 'Hauteur des cases' })).toHaveValue('aere');
    await ouvrirOngletPdf(page, 'Morceau long');
    await expect(fenetre(page).getByRole('combobox', { name: 'Morceau long' })).toHaveValue('reduire');
  });

  test('téléphone : la fenêtre a les mêmes choix, atteignables au doigt @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: accordsN(4) }], 'Demo') });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    await ouvrirOngletPdf(page, 'Hauteur des cases');
    await expect(fenetre(page).getByRole('combobox', { name: 'Hauteur des cases' })).toBeVisible();
    await ouvrirOngletPdf(page, 'Morceau long');
    await expect(fenetre(page).getByRole('combobox', { name: 'Morceau long' })).toBeVisible();
  });
});
