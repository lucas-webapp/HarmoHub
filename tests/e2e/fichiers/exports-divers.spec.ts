// MODULE « fichiers » — petits défauts d'extraction relevés à l'essai neutre du 02/12 et corrigés le 03/12 :
// EX-01 (exporter un morceau SANS NOM : l'export demandé était perdu, il fallait tout refaire), EX-21 (une grille vide produisait un fichier « exporté »),
// EX-08 (la répétition ×N de la structure absente du PDF de la grille).
import { test, expect } from '../support/fixtures';
import { choisirDansMenuFichiers, telecharger, champNomMorceau, reglagesMorceauVide, morceauxStockes, toast } from './aide-fichiers';
import { ajouterAccords, estMobile } from '../robustesse/aide-robustesse';
import { morceauTroisParties, ouvrirStructure, appuyer, plus } from '../structure/aide-structure';

test.describe('Exporter un morceau sans nom @fichiers', () => {
  test('le MIDI : le nom demandé, l\'export reprend tout seul et le fichier arrive @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli();
    await ajouterAccords(page, ['C', 'Am']);
    await choisirDansMenuFichiers(page, /Exporter en MIDI/);
    await expect(toast(page)).toContainText('Nomme d\'abord ton morceau pour exporter le MIDI');
    await expect(champNomMorceau(page)).toBeFocused();
    const t = await telecharger(page, async () => { await champNomMorceau(page).fill('Sans nom d\'abord'); await champNomMorceau(page).press('Enter'); });
    expect(t.nom).toMatch(/\.mid$/);
    expect(t.contenu.subarray(0, 4).toString('latin1')).toBe('MThd');
    expect((await morceauxStockes(page)).map(m => m.name)).toEqual(['Sans nom d\'abord']);
  });

  test('le PDF : après le nom, il choisit sa mise en page déjà faite et le PDF arrive sans rien refaire @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli();
    await ajouterAccords(page, ['C', 'Am']);
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    const f = page.getByRole('dialog', { name: 'Exporter en PDF' });
    const diag = f.getByRole('switch', { name: 'Diagrammes des accords sur le PDF' });
    if ((await diag.getAttribute('aria-checked')) === 'true') await diag.click();
    await f.getByRole('button', { name: 'Exporter' }).click();
    await expect(toast(page)).toContainText('Nomme d\'abord ton morceau pour exporter le PDF');
    const t = await telecharger(page, async () => { await champNomMorceau(page).fill('Mon PDF'); await champNomMorceau(page).press('Enter'); });
    expect(t.nom).toMatch(/\.pdf$/);
    expect(t.contenu.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });

  test('le nom abandonné (Échap) ne lance rien : aucun fichier, aucun morceau @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli();
    await ajouterAccords(page, ['C']);
    const fichiers: string[] = [];
    page.on('download', d => fichiers.push(d.suggestedFilename()));
    await choisirDansMenuFichiers(page, /Exporter en MIDI/);
    await expect(champNomMorceau(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(champNomMorceau(page)).toBeHidden();
    await page.waitForTimeout(500);
    expect(fichiers).toEqual([]);
    expect(await morceauxStockes(page)).toEqual([]);
  });
});

test.describe('Exporter une grille vide @fichiers', () => {
  test('un morceau enregistré sans aucun accord : le MIDI et le PDF disent « La grille est vide » et ne produisent rien @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceauVide('Vide') });
    const fichiers: string[] = [];
    page.on('download', d => fichiers.push(d.suggestedFilename()));
    await choisirDansMenuFichiers(page, /Exporter en MIDI/);
    await expect(toast(page)).toContainText('La grille est vide : rien à exporter');
    await choisirDansMenuFichiers(page, /Exporter en PDF/);
    const f = page.getByRole('dialog', { name: 'Exporter en PDF' });
    await f.getByRole('button', { name: 'Exporter' }).click();
    await expect(toast(page)).toContainText('La grille est vide : rien à exporter');
    await page.waitForTimeout(500);
    expect(fichiers).toEqual([]);
  });
});

test.describe('Répétitions dans le PDF de la grille @fichiers', () => {
  test('une partie jouée deux fois porte « · ×2 » sur son titre dans le PDF ; une partie jouée une fois, rien @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauTroisParties());
    await ouvrirStructure(page);
    await appuyer(page, plus(page, 0));          // Couplet ×2
    await page.keyboard.press('Escape');
    const html: string = await page.evaluate(() => (window as any).app.buildPrintExportHtml().gridInner);
    const titres = [...html.matchAll(/<h2 class="print-section-title">([\s\S]*?)<\/h2>/g)].map(m => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
    expect(titres[0]).toMatch(/^Couplet — \d+ mesures · ×2$/);
    expect(titres[1]).not.toContain('×');
    expect(titres[2]).not.toContain('×');
  });

  test('téléphone : les exports d\'un morceau sans nom demandent aussi le nom @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli();
    expect(estMobile(page)).toBe(true);
    await ajouterAccords(page, ['C']);
    await choisirDansMenuFichiers(page, /Exporter en MIDI/);
    await expect(toast(page)).toContainText('Nomme d\'abord ton morceau pour exporter le MIDI');
  });
});
