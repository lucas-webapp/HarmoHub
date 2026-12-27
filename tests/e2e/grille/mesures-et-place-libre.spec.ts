// MODULE « grille » — LES BARRES DE MESURE et LA PLACE LIBRE (27/12). Deux améliorations demandées après la revue « musicien professionnel » :
//  · « saisir avec barres de mesure : ok, pour le moment je faisais // mais si tu as une meilleure idée vas y » → « | Dm7 G7 | C | % | », comme sur une grille papier ;
//  · « raccourcir sans décaler » → les temps rendus par un accord raccourci restent là, muets, prêts pour un autre accord : la suite ne bouge plus.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { C_AM_F_G, caseN, contenu, saisirAjoutRapide, tirerBord } from './aide-grille';
import { ouvrirFenetre } from '../accord/aide-accord';
import { boutonAccord } from '../mobile/aide-mobile';
import { choisirDansMenuFichiers, telecharger, lireMidi, classesDeLaMesure } from '../fichiers/aide-fichiers';
import { tracerPlage, plage, vitesseMax, lireEtAttendre, suivreSequenceCases } from '../lecture/aide-lecture';

async function taper(page: Page, texte: string) {
  const plus = page.locator('#progression-sections .cell-add-input').first();
  await plus.click();
  await plus.fill(texte);
  await plus.press('Enter');
}
const message = (page: Page) => page.locator('#toast');
const libre = (page: Page) => page.locator('#progression-sections .grid-cell.cell-libre');

test.describe('Saisie avec barres de mesure @grille @ordinateur', () => {
  test('« | Dm7 G7 | C | % | » : les accords d\'une mesure s\'en partagent les temps, « % » la répète @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'F', quality: '' }] });
    await taper(page, '| Dm7 G7 | C | % |');
    await expect.poll(() => contenu(page)).toBe('F:4 Dm7:2 G7:2 C:4 C:4');
    await expect(message(page)).toHaveText('3 mesures ajoutées');
    await taper(page, 'C Am F | G / / C | C / G');   // trois accords = 2 + 1 + 1 ; « / » seul = un temps de plus ; « C / G » = une séparation. Sans barre au bord, cela se lit aussi
    await expect.poll(() => contenu(page)).toBe('F:4 Dm7:2 G7:2 C:4 C:4 C:2 Am:1 F:1 G:3 C:1 C:2 G:2');
    // un seul Ctrl+Z retire toute la ligne tapée
    await page.getByRole('button', { name: 'Annuler', exact: true }).first().click();
    await expect.poll(() => contenu(page)).toBe('F:4 Dm7:2 G7:2 C:4 C:4');
  });

  test('« |: C | G :| » s\'écrit deux fois ; une basse reste collée à son accord', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'F', quality: '' }] });
    await taper(page, '|: C/E | G :| F |');
    await expect.poll(() => contenu(page)).toBe('F:4 C/E:4 G:4 C/E:4 G:4 F:4');
  });

  test('une mesure impossible est refusée en entier, et le message dit laquelle', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'F', quality: '' }] });
    for (const [texte, dit] of [['| C | A B C D E |', 'Mesure 2 : 5 accords pour 4 temps'], ['| C | xyz |', 'Accord non reconnu : « xyz »'], ['| % | C |', 'La première mesure ne peut pas répéter la précédente'], ['| C / / |', 'Mesure 1 : 3 temps écrits, la mesure en a 4']]) {
      await taper(page, texte);
      await expect(message(page)).toHaveText(dit);
      expect(await contenu(page), texte).toBe('F:4');
      await expect(page.locator('#progression-sections .cell-add-input').first(), 'ce qui est tapé reste, à corriger').toHaveValue(texte);
    }
  });

  test('en 3/4, deux accords font 2 + 1 ; une partie arrêtée au milieu d\'une mesure est complétée', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'F', quality: '', beats: 3 }, { root: 'C', quality: '', beats: 1 }] });
    await page.getByRole('button', { name: /^Mesure/ }).click();
    await page.getByRole('listbox', { name: 'Mesure' }).getByText('3/4', { exact: true }).click();
    await taper(page, '| C G | Am |');
    await expect.poll(() => contenu(page)).toBe('F:3 C:1 +:2 C:2 G:1 Am:3');   // les nouvelles mesures commencent sur une barre
  });

  test('« C / G » avec des espaces fait deux accords, « C/G » en fait un', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'F', quality: '' }] });
    await taper(page, 'C / G');
    await expect.poll(() => contenu(page)).toBe('F:4 C:4 G:4');
    await taper(page, 'C/G');
    await expect.poll(() => contenu(page)).toBe('F:4 C:4 G:4 C/G:4');
  });

  test('l\'ajout rapide lit les barres sur plusieurs lignes, à l\'endroit choisi', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await caseN(page, 0, 1).hover();
    const b = (await caseN(page, 0, 1).locator('.cell-ins').boundingBox())!;
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await saisirAjoutRapide(page, '| Dm7 G7 |\n| % | C |');   // « % » en tête de ligne répète la fin de la ligne d'avant
    await expect.poll(() => contenu(page)).toBe('C:4 Dm7:2 G7:2 Dm7:2 G7:2 C:4 Am:4 F:4 G:4');
  });

  test('« C G » tapé dans une case la partage en deux, sans rien déplacer autour @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await caseN(page, 0, 1).locator('.cell-sym').dblclick();
    await page.keyboard.type('Am Em');
    await page.keyboard.press('Enter');
    await expect.poll(() => contenu(page)).toBe('C:4 Am:2 Em:2 F:4 G:4');
    const midi = lireMidi((await telecharger(page, () => choisirDansMenuFichiers(page, /Exporter en MIDI/))).contenu);
    expect(classesDeLaMesure(midi, 1)).toEqual([0, 4, 7, 9, 11]);   // la et mi mineur dans la même mesure
    expect(classesDeLaMesure(midi, 2)).toEqual([0, 5, 9]);
  });
});

test.describe('Raccourcir sans décaler : la place libre @grille @ordinateur', () => {
  test('raccourcir laisse une place libre ; la suite et la longueur de la partie ne bougent pas @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const avant = (await caseN(page, 0, 2).boundingBox())!;
    await tirerBord(page, 1, 'droit', -2);
    await expect.poll(() => contenu(page)).toBe('C:4 Am:2 +:2 F:4 G:4');
    await expect(libre(page)).toHaveCount(1);
    expect(Math.abs((await caseN(page, 0, 3).boundingBox())!.x - avant.x)).toBeLessThan(2);   // fa est resté à sa place
    await expect(page.locator('.prog-section-measures').first()).toContainText('4 mesures');
    // elle ne sonne pas
    const midi = lireMidi((await telecharger(page, () => choisirDansMenuFichiers(page, /Exporter en MIDI/))).contenu);
    expect(midi.notes.filter(n => n.tick >= midi.ppq * 6 && n.tick < midi.ppq * 8)).toEqual([]);
    expect(classesDeLaMesure(midi, 2)).toEqual([0, 5, 9]);
    await page.keyboard.press('Control+z');
    await expect.poll(() => contenu(page)).toBe('C:4 Am:4 F:4 G:4');
  });

  test('un clic sur la place libre y écrit un accord, qui sonne @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await tirerBord(page, 1, 'droit', -2);
    await libre(page).click();
    await expect(page.locator('.cell-sym-input')).toBeFocused();
    await expect(page.locator('.cell-sym-input')).toHaveValue('');
    await page.keyboard.type('Em');
    await page.keyboard.press('Enter');
    await expect.poll(() => contenu(page)).toBe('C:4 Am:2 Em:2 F:4 G:4');
    await expect(libre(page)).toHaveCount(0);
    const midi = lireMidi((await telecharger(page, () => choisirDansMenuFichiers(page, /Exporter en MIDI/))).contenu);
    expect([...new Set(midi.notes.filter(n => n.tick >= midi.ppq * 6 && n.tick < midi.ppq * 8).map(n => n.note % 12))].sort((a, b) => a - b)).toEqual([4, 7, 11]);
  });

  test('l\'accord d\'avant la reprend en s\'allongeant, celui d\'après par son bord gauche ; aller et revenir ne laisse rien', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await tirerBord(page, 1, 'droit', 0, -2);
    expect(await contenu(page)).toBe('C:4 Am:4 F:4 G:4');
    await tirerBord(page, 1, 'droit', -2, 2);   // trop long d'abord, puis plus court : seul compte l'endroit où l'on lâche
    await expect.poll(() => contenu(page)).toBe('C:4 Am:2 +:2 F:4 G:4');
    await tirerBord(page, 1, 'droit', 1);
    await expect.poll(() => contenu(page)).toBe('C:4 Am:3 +:1 F:4 G:4');
    await tirerBord(page, 3, 'gauche', -1);
    await expect.poll(() => contenu(page)).toBe('C:4 Am:3 F:5 G:4');
    // au-delà de la place libre, la suite avance, comme avant
    await page.keyboard.press('Control+z');
    await expect.poll(() => contenu(page)).toBe('C:4 Am:3 +:1 F:4 G:4');
    await tirerBord(page, 1, 'droit', 3);
    await expect.poll(() => contenu(page)).toBe('C:4 Am:6 F:4 G:4');
  });

  test('Maj+flèches et la fenêtre d\'accord suivent la même règle ; le dernier accord raccourcit tout simplement', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await caseN(page, 0, 0).click();
    await page.keyboard.press('Shift+ArrowLeft');
    await page.keyboard.press('Shift+ArrowLeft');
    await expect.poll(() => contenu(page)).toBe('C:2 +:2 Am:4 F:4 G:4');
    await page.keyboard.press('Shift+ArrowRight');
    await expect.poll(() => contenu(page)).toBe('C:3 +:1 Am:4 F:4 G:4');
    const f = await ouvrirFenetre(page, 0, 3);   // F, un cran plus loin
    await f.getByLabel('Un temps de moins').click();
    await expect.poll(() => contenu(page)).toBe('C:3 +:1 Am:4 F:3 +:1 G:4');
    await page.keyboard.press('Escape');
    await caseN(page, 0, 5).click();
    await page.keyboard.press('Shift+ArrowLeft');
    await expect.poll(() => contenu(page)).toBe('C:3 +:1 Am:4 F:3 +:1 G:3');
  });

  test('« un temps de plus » puis « un temps de moins » ne laisse rien derrière lui, au clavier comme dans la fenêtre @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await caseN(page, 0, 0).click();
    for (const touche of ['Shift+ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowLeft']) await page.keyboard.press(touche);
    await expect.poll(() => contenu(page)).toBe('C:5 Am:4 F:4 G:4');
    await page.keyboard.press('Shift+ArrowLeft');
    await expect.poll(() => contenu(page)).toBe('C:4 Am:4 F:4 G:4');   // le départ, sans temps vide
    await page.keyboard.press('Shift+ArrowLeft');
    await expect.poll(() => contenu(page)).toBe('C:3 +:1 Am:4 F:4 G:4');
    const f = await ouvrirFenetre(page, 0, 2);
    await f.getByLabel('Un temps de plus').click();
    await expect.poll(() => contenu(page)).toBe('C:3 +:1 Am:5 F:4 G:4');
    await f.getByLabel('Un temps de moins').click();
    await expect.poll(() => contenu(page)).toBe('C:3 +:1 Am:4 F:4 G:4');
  });

  test('supprimer la place libre rapproche la suite ; la raccourcir aussi', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await tirerBord(page, 0, 'droit', -3);
    await expect.poll(() => contenu(page)).toBe('C:1 +:3 Am:4 F:4 G:4');
    await tirerBord(page, 1, 'droit', -1);
    await expect.poll(() => contenu(page)).toBe('C:1 +:2 Am:4 F:4 G:4');
    await libre(page).click({ button: 'right' });
    await page.locator('#context-menu').getByRole('button', { name: 'Supprimer' }).click();
    await expect.poll(() => contenu(page)).toBe('C:1 Am:4 F:4 G:4');
  });

  test('la plage à boucler reste sur les mêmes mesures', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await tracerPlage(page, 3, 4);
    expect(await plage(page)).toEqual({ startSection: 0, startIndex: 2, endSection: 0, endIndex: 3 });
    await tirerBord(page, 0, 'droit', -2);
    await expect.poll(() => contenu(page)).toBe('C:2 +:2 Am:4 F:4 G:4');
    expect(await plage(page)).toEqual({ startSection: 0, startIndex: 3, endSection: 0, endIndex: 4 });
    await page.keyboard.press('Control+z');
    await expect.poll(() => contenu(page)).toBe('C:4 Am:4 F:4 G:4');
  });

  test('à la lecture, la tête traverse la place libre et la suite tombe à sa place', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await tirerBord(page, 1, 'droit', -2);
    await vitesseMax(page);
    await lireEtAttendre(page);
    expect(await suivreSequenceCases(page, 5)).toHaveLength(5);
  });
});

test.describe('Barres de mesure et place libre au téléphone @grille @mobile', () => {
  test('la saisie lit les barres ; toucher une place libre ouvre le panneau pour y choisir un accord', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'F', quality: '' }] });
    await boutonAccord(page, 0).tap();
    await page.locator('#quick-add-input').fill('| Dm7 G7 | C |');
    await page.locator('#quick-add-btn').tap();
    await expect.poll(() => contenu(page)).toBe('F:4 Dm7:2 G7:2 C:4');
    await page.keyboard.press('Escape');
    const f = await ouvrirFenetre(page, 0, 0);
    await f.getByLabel('Un temps de moins').tap();
    await f.getByLabel('Un temps de moins').tap();
    await expect.poll(() => contenu(page)).toBe('F:2 +:2 Dm7:2 G7:2 C:4');
    await page.keyboard.press('Escape');
    await libre(page).tap();
    const g = page.getByRole('dialog', { name: /^Accord / });
    await expect(g).toHaveAccessibleName('Accord N.C.');
    await page.waitForTimeout(700);   // le panneau ignore un instant le clic de synthèse du toucher qui l'a ouvert (_paGardeClic)
    await g.locator('[data-bulle="root"][data-valeur="A"]').tap();
    await g.locator('[data-bulle="quality"][data-valeur="min"]').tap();
    await expect.poll(() => contenu(page)).toBe('F:2 Am:2 Dm7:2 G7:2 C:4');
    await expect(libre(page)).toHaveCount(0);
  });
});
