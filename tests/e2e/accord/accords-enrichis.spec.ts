// MODULE « accord » — LES ACCORDS ENRICHIS (27/12). Demande de l'utilisateur après la revue « musicien professionnel » : « Le plus important en tout cas : les accords manquants ».
// L'appli refusait C7♭9, C7sus4, C6/9, Cm11, C5, N.C.… Elle connaît maintenant 53 types, toutes leurs graphies courantes, et « N.C. » (une case sans accord).
import { test, expect } from '../support/fixtures';
import type { Page, Locator } from '@playwright/test';
import { C_AM_F_G, caseN, noms, ouvrirFenetre, fondamentale, attendreAccord } from './aide-accord';
import { choisirDansMenuFichiers, telecharger, lireMidi, classesDeLaMesure, preparerImport, fabriquerMidi, fichierMidi } from '../fichiers/aide-fichiers';
import { ouvrirSurAccord, vueAccord, grille, glisser, boutonLibre } from '../sequenceur/aide-sequenceur';
import { boutonAccord } from '../mobile/aide-mobile';
import { boutonGuitare, guitare, notesAccord, nomAccord, touchesJouees } from '../diagrammes/aide-diagrammes';

const plus = (f: Locator): Locator => f.locator('[data-bulle="types-plus"]');
const type = (f: Locator, nom: string): Locator => f.locator('[data-bulle="quality"]').filter({ hasText: new RegExp(`^${nom.replace(/[()/]/g, '\\$&')}$`) });

// Saisit dans le « + » du bout de la partie, comme on le fait à l'ordinateur.
async function saisir(page: Page, texte: string) {
  const champ = page.locator('#progression-sections .cell-add-input').first();
  await champ.click();
  await champ.fill(texte);
  await champ.press('Enter');
}

const ENRICHIS: [string, string][] = [
  ['5', 'C5'], ['7sus4', 'C7sus4'], ['9sus4', 'C9sus4'], ['13sus4', 'C13sus4'], ['7♭9sus4', 'C7♭9sus4'],
  ['6/9', 'C6/9'], ['maj7♯11', 'Cmaj7#11'], ['maj9♯11', 'Cmaj9#11'], ['maj7♯5', 'Cmaj7#5'], ['maj13', 'Cmaj13'],
  ['m6/9', 'Cm6/9'], ['m11', 'Cm11'], ['m13', 'Cm13'], ['m(maj9)', 'Cm(maj9)'], ['m9♭5', 'Cm9♭5'],
  ['7♭9', 'C7♭9'], ['7♯9', 'C7#9'], ['7♯11', 'C7#11'], ['7♭5', 'C7♭5'], ['7♯5', 'C7#5'],
  ['7♭13', 'C7♭13'], ['7♭9♭13', 'C7♭9♭13'], ['7♭9♯11', 'C7♭9#11'], ['7♯9♯11', 'C7#9#11'], ['7alt', 'C7alt'],
  ['9♯5', 'C9#5'], ['9♯11', 'C9#11'], ['13♭9', 'C13♭9'], ['13♯9', 'C13#9'], ['13♯11', 'C13#11'],
];

test.describe('Accords enrichis @accord @ordinateur', () => {
  test('la saisie reconnaît les accords du répertoire, dans leurs graphies courantes @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'C', quality: '' }] });
    await saisir(page, 'G7(b9)//C6/9//F7sus4//Dm11//E7#9//A5');
    await expect.poll(() => noms(page)).toEqual(['C', 'G7♭9', 'C6/9', 'F7sus4', 'Dm11', 'E7#9', 'A5']);
    await saisir(page, 'B♭7♯11 CΔ7 C7(♯9,♭13) D-7b5 CM13 G13sus N.C. C7(b13,b9)');   // séparés par des espaces, ♭ ♯ Δ des partitions
    await expect.poll(async () => (await noms(page)).slice(7)).toEqual(['B♭7#11', 'Cmaj7', 'C7alt', 'Dm7♭5', 'Cmaj13', 'G13sus4', 'N.C.', 'C7♭9♭13']);   // les altérations se rangent dans l'ordre
    // une basse en plus d'un « 6/9 » : le premier « / » est dans le nom, le second dit la basse
    await saisir(page, 'C6/9/E');
    await expect.poll(async () => (await noms(page)).at(-1)).toBe('C6/9/E');
  });

  test('« Plus… » déplie trente types, chacun donne le bon nom ; la liste reste ouverte d\'un accord à l\'autre et au rechargement', async ({ ouvrirAppli }) => {
    test.slow();
    const page = await ouvrirAppli({ accords: [{ root: 'C', quality: '' }, { root: 'F', quality: '' }] });
    let f = await ouvrirFenetre(page, 0, 0);
    await expect(plus(f)).toHaveText('Plus…');
    await expect(type(f, '7♭9')).toHaveCount(0);   // les courants d'abord : les enrichis ne les noient pas
    await plus(f).click();
    await expect(plus(f)).toHaveText('Moins');
    await expect(f.locator('[data-bulle="quality"]')).toHaveCount(24 + ENRICHIS.length);
    for (const [bouton, symbole] of ENRICHIS) {
      await type(f, bouton).click();
      await expect(caseN(page, 0, 0).locator('.cell-sym'), `type « ${bouton} »`).toHaveText(symbole);
      await expect(type(f, bouton)).toHaveAttribute('aria-pressed', 'true');
    }
    await page.reload();
    await page.waitForFunction(() => !!(window as any).app);
    f = await ouvrirFenetre(page, 0, 1);
    await expect(type(f, '7♭9')).toBeVisible();
    await plus(f).click();
    await expect(type(f, '7♭9')).toHaveCount(0);
  });

  test('un accord qui porte un type enrichi l\'affiche toujours, même liste repliée', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'G', quality: 'dom7alt' }, { root: 'C', quality: '' }] });
    const f = await ouvrirFenetre(page, 0, 0);
    await expect(type(f, '7alt')).toHaveAttribute('aria-pressed', 'true');
    await expect(plus(f)).toBeDisabled();
    await type(f, 'Dom 7').click();
    await expect(caseN(page, 0, 0).locator('.cell-sym')).toHaveText('G7');
    await expect(type(f, '7alt')).toHaveCount(0);
  });

  test('liste dépliée, la fenêtre tient à l\'écran d\'un petit portable', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await page.setViewportSize({ width: 1280, height: 620 });
    const f = await ouvrirFenetre(page, 0, 1);
    await plus(f).click();
    const b = (await f.boundingBox())!;
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height).toBeLessThanOrEqual(620);
    await type(f, '13♯11').click();   // la dernière rangée se clique (la fenêtre défile s'il le faut)
    await expect(caseN(page, 0, 1).locator('.cell-sym')).toHaveText('A13#11');
  });

  test('les notes entendues sont celles de l\'accord, écrites avec la bonne lettre', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'C', quality: 'dom7b9' }, { root: 'C', quality: 'dom7s9' }, { root: 'C', quality: 'power' }, { root: 'F', quality: 'dom7b9' }] });
    for (const [n, nom, notes] of [[0, 'C7♭9', ['C', 'E', 'G', 'B♭', 'D♭']], [1, 'C7#9', ['C', 'E', 'G', 'B♭', 'D#']], [2, 'C5', ['C', 'G']], [3, 'F7♭9', ['F', 'A', 'C', 'E♭', 'G♭']]] as const) {
      await caseN(page, 0, n).click();
      await expect(nomAccord(page)).toHaveText(nom);
      await expect(notesAccord(page)).toHaveText([...notes]);
      await expect(touchesJouees(page)).toHaveCount(notes.length);
    }
    const midi = lireMidi((await telecharger(page, () => choisirDansMenuFichiers(page, /Exporter en MIDI/))).contenu);
    expect(classesDeLaMesure(midi, 0)).toEqual([0, 1, 4, 7, 10]);
    expect(classesDeLaMesure(midi, 2)).toEqual([0, 7]);
  });

  test('double-clic sur le nom d\'un C6/9, puis clic ailleurs : l\'accord ne change pas', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'C', quality: '' }] });
    await saisir(page, 'C6/9/E');
    await expect.poll(() => noms(page)).toEqual(['C', 'C6/9/E']);
    await caseN(page, 0, 1).locator('.cell-sym').dblclick();
    const champ = page.locator('.cell-sym-input');
    await expect(champ).toHaveValue('C6/9_E');   // la notation de basse de l'appli ; le « /9 » fait partie du nom
    await champ.press('Enter');
    await expect(caseN(page, 0, 1).locator('.cell-sym')).toHaveText('C6/9/E');
    await attendreAccord(page, 0, 1, { root: 'C', quality: 'six9', bass: 'E' });
  });

  test('le degré suit : V7♭9, V7alt/ii, i du mineur, ii d\'un accord de puissance', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'G', quality: 'dom7b9' }, { root: 'A', quality: 'dom7alt' }, { root: 'D', quality: 'power' }, { root: 'B', quality: 'm9b5' }, { root: 'C', quality: 'six9' }, { root: 'C', quality: 'nc' }] });
    await expect(page.locator('#progression-sections .row-roman')).toHaveText(['V7♭9', 'V7alt/ii', 'ii', 'viiø9', 'I6/9', '']);
  });

  test('le manche propose un doigté pour un accord altéré, et dit « pas d\'accord » sur un N.C.', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'C', quality: 'dom7alt' }, { root: 'C', quality: 'nc' }] });
    await boutonGuitare(page).click();
    await caseN(page, 0, 0).click();
    await expect(guitare(page).locator('svg')).toBeVisible();
    await expect(guitare(page)).not.toContainText('Non jouable');
    await caseN(page, 0, 1).click();
    await expect(guitare(page)).toHaveText('Pas d’accord (N.C.)');
  });

  test('au séquenceur, chaque note porte le nom de son degré, comme au clavier', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'F', quality: 'dom7b9' }, { root: 'C', quality: 'dom7s9' }] });
    await ouvrirSurAccord(page, 0);
    await vueAccord(page).click();
    await expect(grille(page).locator('.sq-case.on[data-c="0"] .sq-note-nom')).toHaveText(['G♭4', 'E♭4', 'C4', 'A3', 'F3']);
    await expect(grille(page).locator('.sq-case.on[data-c="1"] .sq-note-nom')).toHaveText(['D#4', 'B♭3', 'G3', 'E3', 'C3']);
  });
});

test.describe('N.C. : une case sans accord @accord @ordinateur', () => {
  test('un « N.C. » passé en rythme libre au séquenceur, puis remplacé par un accord : l\'accord sonne', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'C', quality: 'nc' }, { root: 'F', quality: '' }] });
    await ouvrirSurAccord(page, 0);
    await boutonLibre(page).click();
    await page.waitForTimeout(300);
    await caseN(page, 0, 0).locator('.cell-sym').dblclick();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Em');
    await page.keyboard.press('Enter');
    await expect.poll(() => noms(page)).toEqual(['Em', 'F']);
    const midi = lireMidi((await telecharger(page, () => choisirDansMenuFichiers(page, /Exporter en MIDI/))).contenu);
    expect(classesDeLaMesure(midi, 0)).toEqual([4, 7, 11]);
  });

  test('« N.C. » se tape, se choisit, ne sonne pas, et rend l\'accord d\'avant avec son rythme @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    let f = await ouvrirFenetre(page, 0, 1);
    await type(f, 'N.C.').click();
    await expect(caseN(page, 0, 1).locator('.cell-sym')).toHaveText('N.C.');
    await expect(f).toHaveAccessibleName('Accord N.C.');
    await expect(f.locator('[data-bulle="root"][aria-pressed="true"]')).toHaveCount(0);   // pas d'accord, pas de fondamentale
    await expect(page.locator('#progression-sections .row-roman').nth(1)).toHaveText('');
    await expect(touchesJouees(page)).toHaveCount(0);
    await choisirDansMenuFichiers(page, /Exporter en MIDI/);   // un accord est choisi : la fenêtre demande « tout le morceau » ou « la sélection »
    const midi = lireMidi((await telecharger(page, () => page.getByRole('button', { name: 'Un seul fichier' }).click())).contenu);
    expect(classesDeLaMesure(midi, 0)).toEqual([0, 4, 7]);
    expect(classesDeLaMesure(midi, 1)).toEqual([]);          // la mesure se tait…
    expect(classesDeLaMesure(midi, 2)).toEqual([0, 5, 9]);   // … et la suivante tombe toujours à sa place
    // un type choisi rend l'accord : la fondamentale n'est pas perdue
    f = await ouvrirFenetre(page, 0, 1);
    await type(f, 'Mineur').click();
    await expect(caseN(page, 0, 1).locator('.cell-sym')).toHaveText('Am');
    // une fondamentale choisie sur un N.C. en fait un accord majeur
    await type(f, 'N.C.').click();
    await fondamentale(f, 'E').click();
    await expect(caseN(page, 0, 1).locator('.cell-sym')).toHaveText('E');
    await attendreAccord(page, 0, 1, { root: 'E', quality: 'maj' });
  });

  test('transposer ne change pas un N.C. ; la suggestion de tonalité l\'ignore', async ({ ouvrirAppli }) => {
    // la fondamentale cachée du N.C. (fa dièse) est hors de do majeur : comptée, elle fausserait la suggestion
    const page = await ouvrirAppli({ accords: [{ root: 'C', quality: '' }, { root: 'F', quality: '' }, { root: 'G', quality: 'dom7' }, ...Array(4).fill({ root: 'F#', quality: 'nc' })] });
    await page.locator('[data-rr-transposer="1"]').click();
    await expect.poll(() => noms(page)).toEqual(['D♭', 'G♭', 'A♭7', 'N.C.', 'N.C.', 'N.C.', 'N.C.']);
    await page.locator('[data-rr-transposer="-1"]').click();
    expect(await page.evaluate(() => { const s = (window as any).app.suggestSongKey()[0]; return [s.root, s.mode, s.confirmed]; })).toEqual(['C', 'maj', true]);
  });

  test('une partie faite seulement de N.C. s\'ouvre au séquenceur ; un riff y sonne sans que la case change de nom', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'C', quality: 'nc' }, { root: 'C', quality: 'nc' }] });
    await ouvrirSurAccord(page, 0);
    await expect(grille(page)).toBeVisible();
    await vueAccord(page).click();
    await page.getByRole('button', { name: 'Ajouter une note libre' }).click();
    await page.locator('#sq-libre-saisie').fill('E3');
    await page.locator('#sq-libre-ajouter').click();
    const croche = async (k: number) => { const b = (await grille(page).locator(`.sq-case[data-c="0"][data-k="${k}"][aria-label*="E3"]`).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    await glisser(page, await croche(0), await croche(3));   // une note TENUE deux temps : c'est elle que l'appli chercherait à nommer
    await expect(grille(page).locator('.sq-case.on[data-c="0"]')).toHaveCount(4);
    await page.waitForTimeout(1200);   // l'appli cherche un nom 0,8 s après le geste : on lui laisse le temps de se tromper
    await expect(page.locator('#proposition-nom')).toBeHidden();
    await expect(page.locator('body')).not.toContainText('aucun nom d’accord connu');   // un riff sur un « N.C. » n'a pas de nom à porter
    await expect(caseN(page, 0, 0).locator('.cell-sym')).toHaveText('N.C.');
    const midi = lireMidi((await telecharger(page, () => choisirDansMenuFichiers(page, /Exporter en MIDI/))).contenu);
    expect(classesDeLaMesure(midi, 0)).toEqual([4]);
  });

  test('un MIDI importé : l\'accord de puissance s\'appelle C5, la mesure vide N.C.', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'C', quality: '' }] });
    await preparerImport(page, fichierMidi('rock.mid', fabriquerMidi([[48, 55, 60], [48, 52, 55, 58, 61], [], [53, 57, 60]])));
    await choisirDansMenuFichiers(page, /Importer un MIDI/);
    await expect.poll(() => noms(page, 1)).toEqual(['C5', 'C7♭9', 'N.C.', 'F']);
  });
});

test.describe('Accords enrichis au téléphone @accord @mobile', () => {
  test('le panneau d\'accord a « Plus… » et « N.C. » ; le type enrichi s\'écrit dans la grille', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const f = await ouvrirFenetre(page, 0, 1);
    await expect(f.locator('[data-bulle="quality"]')).toHaveCount(24);
    await plus(f).tap();
    await type(f, '7♭9').tap();
    await expect(caseN(page, 0, 1).locator('.cell-sym')).toHaveText('A7♭9');
    await type(f, 'N.C.').tap();
    await expect(caseN(page, 0, 1).locator('.cell-sym')).toHaveText('N.C.');
    await expect(f).toHaveAccessibleName('Accord N.C.');
  });

  test('la saisie du téléphone reconnaît les mêmes noms', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'C', quality: '' }] });
    await boutonAccord(page, 0).tap();   // « + Accord »
    const saisie = page.locator('#quick-add-input');
    await expect(saisie).toBeVisible();
    await saisie.fill('G7(b9)//C6/9//N.C.');
    await page.locator('#quick-add-btn').tap();
    await expect.poll(() => noms(page)).toEqual(['C', 'G7♭9', 'C6/9', 'N.C.']);
  });
});
