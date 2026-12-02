// MODULE « fichiers » — export MIDI d'UNE PARTIE du morceau seulement (essai neutre du 02/12, EX-09).
// Demande de l'utilisateur : « je veux pouvoir exporter en MIDI une partie du morceau uniquement si je le veux ».
// Le fichier téléchargé est relu : on vérifie quelles mesures il contient. Gestes de souris et de clavier, comme l'utilisateur.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { telecharger, choisirDansMenuFichiers, lireMidi, classesDeLaMesure, toast } from './aide-fichiers';
import { reglagesMorceau, selectionner, ajouterAuGroupe, ouvrirMenuContextuel } from '../grille/aide-grille';
import { tracerPlage } from '../lecture/aide-lecture';

const COUPLET = [{ root: 'C', quality: '' }, { root: 'A', quality: 'min' }, { root: 'F', quality: '' }, { root: 'G', quality: '' }];
const REFRAIN = [{ root: 'D', quality: 'min' }, { root: 'E', quality: 'min' }];
const morceau = () => reglagesMorceau([{ titre: 'Couplet', accords: COUPLET }, { titre: 'Refrain', accords: REFRAIN }], 'Demo');

const dialogue = (page: Page) => page.locator('#midi-export-modal');
const ouvrirDialogue = async (page: Page) => {
  await choisirDansMenuFichiers(page, /Exporter en MIDI/);
  await expect(dialogue(page)).toBeVisible();
};
const exporterUnFichier = (page: Page) => telecharger(page, () => page.locator('#midi-export-single').click());
// Nombre de mesures (4/4, un accord de 4 temps par mesure) réellement présentes dans le fichier.
const mesures = (m: ReturnType<typeof lireMidi>) => Math.floor(Math.max(...m.notes.map(n => n.tick)) / (m.ppq * 4)) + 1;

test.describe('Export MIDI partiel @fichiers', () => {
  test('sans plage ni sélection : « Tout le morceau » seul, comme avant (6 accords) @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await ouvrirDialogue(page);
    await expect(dialogue(page).getByRole('radio', { name: 'Tout le morceau' })).toBeChecked();
    await expect(dialogue(page).getByRole('radio', { name: /La plage orange/ })).toHaveCount(0);
    await expect(dialogue(page).getByRole('radio', { name: /La sélection/ })).toHaveCount(0);
    expect(mesures(lireMidi((await exporterUnFichier(page)).contenu))).toBe(6);
  });

  test('avec une plage orange : elle est pré-choisie et seules ses mesures sont exportées @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await tracerPlage(page, 2, 3);   // Am et F de la première partie
    await ouvrirDialogue(page);
    await expect(dialogue(page).getByRole('radio', { name: 'La plage orange (2 accords)' })).toBeChecked();
    const t = await exporterUnFichier(page);
    expect(t.nom).toContain('MIDI plage');
    const m = lireMidi(t.contenu);
    expect(mesures(m)).toBe(2);
    expect(classesDeLaMesure(m, 0)).toEqual([0, 4, 9]);    // Am
    expect(classesDeLaMesure(m, 1)).toEqual([0, 5, 9]);    // F
    await expect(toast(page)).toContainText('MIDI exporté');
  });

  test('on peut quand même choisir « Tout le morceau » malgré la plage @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await tracerPlage(page, 2, 3);
    await ouvrirDialogue(page);
    await dialogue(page).getByRole('radio', { name: 'Tout le morceau' }).check();
    expect(mesures(lireMidi((await exporterUnFichier(page)).contenu))).toBe(6);
  });

  test('clic droit sur une case → « Exporter en MIDI… » : la case est pré-choisie ; sur un groupe, tout le groupe @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await ouvrirMenuContextuel(page, 0, 2);
    await page.locator('#context-menu [data-ctx-action="export-midi"]').click();
    await expect(dialogue(page)).toBeVisible();
    await expect(dialogue(page).getByRole('radio', { name: 'La sélection (1 accord)' })).toBeChecked();
    const m1 = lireMidi((await exporterUnFichier(page)).contenu);
    expect(mesures(m1)).toBe(1);
    expect(classesDeLaMesure(m1, 0)).toEqual([0, 5, 9]);    // F
    await selectionner(page, 0, 2);
    await ajouterAuGroupe(page, 0, 3, 'Shift');
    await ouvrirMenuContextuel(page, 0, 3);
    await page.locator('#context-menu [data-ctx-action="export-midi"]').click();
    await expect(dialogue(page).getByRole('radio', { name: 'La sélection (2 accords)' })).toBeChecked();
    const m = lireMidi((await exporterUnFichier(page)).contenu);
    expect(mesures(m)).toBe(2);
    expect(classesDeLaMesure(m, 0)).toEqual([0, 5, 9]);    // F
    expect(classesDeLaMesure(m, 1)).toEqual([2, 7, 11]);   // G
  });

  test('« Certaines parties… » : on coche les parties voulues, un seul fichier les réunit @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await ouvrirDialogue(page);
    await dialogue(page).getByRole('radio', { name: 'Certaines parties…' }).check();
    await expect(dialogue(page).getByRole('checkbox', { name: 'Couplet' })).toBeChecked();
    await dialogue(page).getByRole('checkbox', { name: 'Couplet' }).uncheck();
    await expect(page.locator('#midi-export-persection')).toBeHidden();   // une seule partie restante : plus de « un fichier par partie »
    const m = lireMidi((await exporterUnFichier(page)).contenu);
    expect(mesures(m)).toBe(2);
    expect(classesDeLaMesure(m, 0)).toEqual([2, 5, 9]);    // Dm
    expect(classesDeLaMesure(m, 1)).toEqual([4, 7, 11]);   // Em
  });

  test('aucune partie cochée : « Un seul fichier » est grisé @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await ouvrirDialogue(page);
    await dialogue(page).getByRole('radio', { name: 'Certaines parties…' }).check();
    await dialogue(page).getByRole('checkbox', { name: 'Couplet' }).uncheck();
    await dialogue(page).getByRole('checkbox', { name: 'Refrain' }).uncheck();
    await expect(page.locator('#midi-export-single')).toBeDisabled();
  });

  test('« Un fichier par partie » reste proposé sur le morceau entier et sur des parties cochées @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await ouvrirDialogue(page);
    await expect(page.locator('#midi-export-persection')).toBeVisible();
    await dialogue(page).getByRole('radio', { name: 'Certaines parties…' }).check();
    await expect(page.locator('#midi-export-persection')).toBeVisible();
  });

  test('Échap ferme la boîte sans rien exporter @ordinateur', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ reglages: morceau() });
    let telechargements = 0;
    page.on('download', () => { telechargements++; });
    await ouvrirDialogue(page);
    await page.keyboard.press('Escape');
    await expect(dialogue(page)).toBeHidden();
    expect(telechargements).toBe(0);
  });

  test('une seule partie sans plage ni sélection : export direct, sans boîte @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: COUPLET }], 'Demo') });
    const t = await telecharger(page, () => choisirDansMenuFichiers(page, /Exporter en MIDI/));
    await expect(dialogue(page)).toBeHidden();
    expect(mesures(lireMidi(t.contenu))).toBe(4);
  });

  test('téléphone : la boîte s\'ouvre aussi, les choix font 44 px @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await ouvrirDialogue(page);
    const choix = dialogue(page).locator('.midi-etendue-choix').first();
    expect((await choix.boundingBox())!.height).toBeGreaterThanOrEqual(43);
  });
});
