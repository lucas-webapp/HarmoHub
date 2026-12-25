// MODULE « grille » — menu du clic droit sur une case (ordinateur) : copier / coller, insérer avant / après, modifier / renommer, dupliquer,
// octave, supprimer. Au téléphone le même menu s'ouvre par un appui long (non testé ici : Playwright n'a pas d'appui long natif, voir rapport).
import { test, expect } from '../support/fixtures';
import { C_AM_F_G, caseN, noms, selectionnees, ouvrirMenuContextuel, repondreAuxConfirmations } from './aide-grille';

const meta = (page: import('@playwright/test').Page, n: number) => caseN(page, 0, n).locator('.cell-meta');

test.describe('Menu du clic droit @grille @ordinateur', () => {
  test('un clic droit sur une case ouvre le menu des actions d\'accord @critique', async ({ ouvrirAppli, garde }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const menu = await ouvrirMenuContextuel(page, 0, 1);
    for (const entree of ['Lire d\'ici', 'Modifier', 'Renommer', 'Séquenceur', 'Dupliquer', 'Insérer avant…', 'Insérer après…', 'Octave +1', 'Octave -1', 'Intensité…',
      'Ce rythme pour toute la partie', 'Copier l\'accord', 'Copier le rythme', 'Copier tout', 'Exporter en MIDI…', 'Supprimer']) {
      await expect(menu.getByRole('button', { name: entree, exact: true })).toBeVisible();
    }
    await expect(menu.getByText('Copier', { exact: true })).toBeVisible();
    expect(await noms(page)).toEqual(['C', 'Am', 'F', 'G']);   // ouvrir le menu ne change rien
    expect(garde.bloquees).toEqual([]);
  });

  // Lot C (25/12), proposition 2 de l'essai du 24/12 : « 17 lignes sans séparation → 13 en quatre groupes, toutes les fonctions gardées ».
  test('le menu tient en 13 lignes et quatre groupes séparés d\'un filet ; un seul « Copier », une icône par ligne @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const menu = await ouvrirMenuContextuel(page, 0, 1);
    const m = await menu.evaluate(el => {
      const vu = (e: Element) => e.getBoundingClientRect().height > 0;
      const groupes = [...el.querySelectorAll('.ctx-groupe')].filter(vu);
      const lignes = groupes.flatMap(g => [...g.children].filter(vu));
      return { groupes: groupes.length, filets: groupes.map(g => parseFloat(getComputedStyle(g).borderTopWidth)), textes: lignes.map(l => (l.querySelector('.ctx-label, .ctx-rangee-nom') as HTMLElement).textContent!.trim()),
        icones: lignes.map(l => l.querySelector('svg')!.innerHTML.replace(/\s+/g, ' ')) };
    });
    expect(m.groupes).toBe(4);
    expect(m.filets.map(x => x > 0)).toEqual([false, true, true, true]);
    expect(m.textes).toEqual(['Lire d\'ici', 'Modifier', 'Renommer', 'Séquenceur', 'Copier', 'Dupliquer', 'Insérer', 'Octave', 'Intensité…', 'Ce rythme pour toute la partie', 'Reprendre', 'Exporter en MIDI…', 'Supprimer']);
    expect(new Set(m.icones).size).toBe(m.icones.length);   // « même crayon pour Modifier et Renommer » : plus maintenant
  });

  test('le pinceau : « Reprendre » le rythme d\'un accord, puis « Appliquer » n\'offre que lui et ne change pas les notes', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ root: 'C', quality: '', beats: 2 }, { root: 'A', quality: 'min' }, { root: 'F', quality: '' }] });
    let menu = await ouvrirMenuContextuel(page, 0, 0);
    await expect(menu.getByText('Appliquer', { exact: true })).toBeHidden();
    await menu.getByRole('button', { name: 'Copier le rythme', exact: true }).click();
    await expect(menu).toBeHidden();
    menu = await ouvrirMenuContextuel(page, 0, 1);
    await expect(menu.getByText('Appliquer', { exact: true })).toBeVisible();
    await expect(menu.getByRole('button', { name: 'Coller l\'accord', exact: true })).toBeHidden();
    await expect(menu.getByRole('button', { name: 'Coller tout', exact: true })).toBeHidden();
    await menu.getByRole('button', { name: 'Coller le rythme', exact: true }).click();
    expect(await noms(page)).toEqual(['C', 'Am', 'F']);
    const temps = await page.evaluate(() => JSON.parse(localStorage.getItem('myProgression')!).sections[0].chords.map((c: { beats: number }) => c.beats));
    expect(temps).toEqual([2, 2, 4]);
  });

  test('« Dupliquer » recopie la case juste après elle @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const menu = await ouvrirMenuContextuel(page, 0, 1);
    await menu.getByText('Dupliquer', { exact: true }).click();
    expect(await noms(page)).toEqual(['C', 'Am', 'Am', 'F', 'G']);
    await expect(page.locator('#context-menu')).toBeHidden();
  });

  test('« Octave +1 » puis « Octave -1 » changent l\'octave de la case visée seulement', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await caseN(page, 0, 2).click();   // une autre case est sélectionnée : le menu doit viser la case cliquée
    let menu = await ouvrirMenuContextuel(page, 0, 0);
    await menu.getByRole('button', { name: 'Octave +1', exact: true }).click();
    await expect(meta(page, 0)).toHaveText('O4');
    await expect(meta(page, 2)).toHaveCount(0);   // l'octave du morceau ne s'écrit pas (lot E)
    menu = await ouvrirMenuContextuel(page, 0, 1);
    await menu.getByRole('button', { name: 'Octave -1', exact: true }).click();
    await expect(meta(page, 1)).toHaveText('O2');
    await expect(meta(page, 0)).toHaveText('O4');
  });

  test('« Renommer » ouvre le champ du nom : taper Dm7 puis Entrée renomme l\'accord @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const menu = await ouvrirMenuContextuel(page, 0, 1);
    await menu.getByText('Renommer', { exact: true }).click();
    const champ = caseN(page, 0, 1).locator('input.cell-sym-input');
    await expect(champ).toBeFocused();
    await expect(champ).toHaveValue('Am');
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Dm7');
    await page.keyboard.press('Enter');
    expect(await noms(page)).toEqual(['C', 'Dm7', 'F', 'G']);
  });

  test('Échap pendant le renommage laisse l\'accord inchangé', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const menu = await ouvrirMenuContextuel(page, 0, 1);
    await menu.getByText('Renommer', { exact: true }).click();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Gm');
    await page.keyboard.press('Escape');
    expect(await noms(page)).toEqual(['C', 'Am', 'F', 'G']);
  });

  test('« Insérer avant… » et « Insérer après… » ouvrent le panneau d\'ajout sur la bonne destination', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    let menu = await ouvrirMenuContextuel(page, 0, 1);
    await menu.getByRole('button', { name: 'Insérer avant…', exact: true }).click();
    await expect(page.locator('#quick-add-panel')).toContainText('avant Am (après C)');
    await page.keyboard.press('Escape');
    await expect(page.locator('#quick-add-input')).toBeHidden();
    menu = await ouvrirMenuContextuel(page, 0, 1);
    await menu.getByRole('button', { name: 'Insérer après…', exact: true }).click();
    await expect(page.locator('#quick-add-panel')).toContainText('avant F (après Am)');
    await page.locator('#quick-add-input').fill('Em');
    await page.locator('#quick-add-btn').click();
    expect(await noms(page)).toEqual(['C', 'Am', 'Em', 'F', 'G']);
  });

  test('« Supprimer » demande confirmation puis retire la case @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const messages = repondreAuxConfirmations(page, true);
    const menu = await ouvrirMenuContextuel(page, 0, 3);
    await menu.getByText('Supprimer', { exact: true }).click();
    await expect.poll(() => messages).toEqual(['Supprimer cet accord ?']);
    expect(await noms(page)).toEqual(['C', 'Am', 'F']);
  });

  test('Échap et un clic ailleurs ferment le menu sans rien changer', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirMenuContextuel(page, 0, 1);
    await page.keyboard.press('Escape');
    await expect(page.locator('#context-menu')).toBeHidden();
    await ouvrirMenuContextuel(page, 0, 2);
    await page.mouse.click(120, 520);
    await expect(page.locator('#context-menu')).toBeHidden();
    expect(await noms(page)).toEqual(['C', 'Am', 'F', 'G']);
  });

  test('le menu est entièrement visible dans la fenêtre, même pour la dernière case', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const menu = await ouvrirMenuContextuel(page, 0, 3);
    const b = (await menu.boundingBox())!;
    const v = page.viewportSize()!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(v.width);
    expect(b.y + b.height).toBeLessThanOrEqual(v.height);
  });

  test('le clic droit ne change pas la sélection en cours', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await caseN(page, 0, 2).click();
    await ouvrirMenuContextuel(page, 0, 0);
    await page.keyboard.press('Escape');
    await expect(selectionnees(page)).toHaveCount(1);
    await expect(selectionnees(page).first()).toContainText('F');
  });
});
