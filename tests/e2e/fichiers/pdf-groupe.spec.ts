// MODULE « fichiers » — PDF de la grille pensé pour le JEU EN GROUPE (retour de l'utilisateur du 03/12) : « je veux aussi pouvoir définir le nombre de cases par ligne ;
// ces feuilles ont pour but le jeu en groupe directement ». Ajouts : page en paysage, taille des accords, plus de choix de mesures par ligne, numéro de page.
// On lit le vrai PDF téléchargé : sa taille de page (MediaBox), le nombre de pages et le numéro écrit en bas.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { choisirDansMenuFichiers, telecharger, Telechargement, ouvrirOngletPdf } from './aide-fichiers';
import { reglagesMorceau } from '../grille/aide-grille';

const ROOTS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const accordsN = (n: number) => Array.from({ length: n }, (_, i) => ({ root: ROOTS[i % 7], quality: '' }));
const texte = (t: Telechargement) => t.contenu.toString('latin1');
const pagesPdf = (t: Telechargement) => (texte(t).match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
const tailleDePage = (t: Telechargement) => { const m = texte(t).match(/\/MediaBox\s*\[\s*0(?:\.0+)?\s+0(?:\.0+)?\s+([\d.]+)\s+([\d.]+)\s*\]/); return { l: parseFloat(m![1]), h: parseFloat(m![2]) }; };
const fenetre = (page: Page) => page.getByRole('dialog', { name: 'Exporter en PDF' });

async function exporter(page: Page, o: { orientation?: string; taille?: string; hauteur?: string; mesures?: string } = {}) {
  await choisirDansMenuFichiers(page, /Exporter en PDF/);
  const f = fenetre(page);
  const diag = f.getByRole('switch', { name: 'Diagrammes des accords sur le PDF' });
  if ((await diag.getAttribute('aria-checked')) === 'true') await diag.click();
  if (o.orientation) { await ouvrirOngletPdf(page, 'Page'); await f.getByRole('combobox', { name: 'Page' }).selectOption(o.orientation); }
  if (o.taille) { await ouvrirOngletPdf(page, 'Taille des accords'); await f.getByRole('combobox', { name: 'Taille des accords' }).selectOption(o.taille); }
  if (o.hauteur) { await ouvrirOngletPdf(page, 'Hauteur des cases'); await f.getByRole('combobox', { name: 'Hauteur des cases' }).selectOption(o.hauteur); }
  if (o.mesures) { await ouvrirOngletPdf(page, 'Mesures par ligne'); await f.getByRole('combobox', { name: 'Mesures par ligne' }).selectOption(o.mesures); }
  return telecharger(page, () => f.getByRole('button', { name: 'Exporter' }).click());
}

const morceauLong = () => reglagesMorceau([
  { titre: 'Couplet', accords: accordsN(24) }, { titre: 'Refrain', accords: accordsN(24) }, { titre: 'Pont', accords: accordsN(24) },
], 'Groupe');

test.describe('PDF pour le jeu en groupe @fichiers', () => {
  test('la fenêtre propose Page (Portrait / Paysage), Taille des accords et des mesures par ligne de 1 à 16 @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: accordsN(4) }], 'Demo') });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    const f = fenetre(page);
    await ouvrirOngletPdf(page, 'Page');
    await expect(f.getByRole('combobox', { name: 'Page' })).toHaveValue('portrait');
    await ouvrirOngletPdf(page, 'Page');
    await expect(f.getByRole('combobox', { name: 'Page' }).locator('option')).toHaveText(['Portrait', 'Paysage']);
    await ouvrirOngletPdf(page, 'Taille des accords');
    await expect(f.getByRole('combobox', { name: 'Taille des accords' })).toHaveValue('normale');
    await ouvrirOngletPdf(page, 'Taille des accords');
    await expect(f.getByRole('combobox', { name: 'Taille des accords' }).locator('option')).toHaveText(['Normale', 'Grande', 'Très grande']);
    await ouvrirOngletPdf(page, 'Mesures par ligne');
    await expect(f.getByRole('combobox', { name: 'Mesures par ligne' }).locator('option')).toHaveText(['1', '2', '3', '4', '5', '6', '8', '12', '16']);
  });

  test('« Paysage » donne une page plus large que haute, « Portrait » l\'inverse @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: accordsN(8) }], 'Orientation') });
    const portrait = tailleDePage(await exporter(page));
    expect(portrait.h).toBeGreaterThan(portrait.l);
    const paysage = tailleDePage(await exporter(page, { orientation: 'paysage' }));
    expect(paysage.l).toBeGreaterThan(paysage.h);
    // et le choix est retenu : la fenêtre se rouvre en Paysage
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    await ouvrirOngletPdf(page, 'Page');
    await expect(fenetre(page).getByRole('combobox', { name: 'Page' })).toHaveValue('paysage');
  });

  test('des accords plus gros prennent plus de place : « Très grande » remplit plus de pages que « Normale » @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceauLong() });
    const normale = await exporter(page, { hauteur: 'compact', taille: 'normale' });
    const grosse = await exporter(page, { hauteur: 'compact', taille: 'tres-grande' });
    expect(pagesPdf(grosse)).toBeGreaterThan(pagesPdf(normale));
  });

  test('le nombre de mesures par ligne change la longueur du PDF : 16 par ligne tient sur moins de pages que 1 par ligne @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceauLong() });
    const seize = await exporter(page, { mesures: '16' });
    const une = await exporter(page, { mesures: '1' });
    expect(pagesPdf(une)).toBeGreaterThan(pagesPdf(seize));
  });

  test('un PDF de plusieurs pages porte « 1 / n » … « n / n » en bas ; une seule page n\'a pas de numéro @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceauLong() });
    const long = await exporter(page, { mesures: '1' });
    const n = pagesPdf(long);
    expect(n).toBeGreaterThan(1);
    expect(texte(long)).toContain(`(1 / ${n})`);
    expect(texte(long)).toContain(`(${n} / ${n})`);
    const court = await exporter(page, { mesures: '16', hauteur: 'compact' });
    expect(pagesPdf(court)).toBe(1);
    expect(texte(court)).not.toMatch(/\(1 \/ 1\)/);
  });

  test('téléphone : la fenêtre a les mêmes choix, atteignables au doigt @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: accordsN(4) }], 'Demo') });
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    await ouvrirOngletPdf(page, 'Page');
    await expect(fenetre(page).getByRole('combobox', { name: 'Page' })).toBeVisible();
    await ouvrirOngletPdf(page, 'Taille des accords');
    await expect(fenetre(page).getByRole('combobox', { name: 'Taille des accords' })).toBeVisible();
  });
});
