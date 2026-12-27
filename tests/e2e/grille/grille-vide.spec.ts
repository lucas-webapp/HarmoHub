// MODULE « grille » — GRILLE VIDE et OCTAVE (essai du 24/12, propositions 4 et 12, validées le 25/12 ; lot E). « Champ large avec exemple Am / F / C / G et
// suites prêtes à cliquer ; le « + » s'élargit pendant la frappe » ; « O3 affiché seulement si l'octave diffère du reste ».
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { choisir, fermerFenetre } from '../tonalite/aide-tonalite';
import { C_AM_F_G, noms, reglagesMorceau, caseN, cases, estMobile } from './aide-grille';

const champ = (page: Page, partie = 0) => page.locator(`.cell-add-input[data-section="${partie}"]`);
const suites = (page: Page) => page.getByRole('group', { name: 'Suites d\'accords prêtes à ajouter' }).getByRole('button');
const mentions = (page: Page) => page.locator('#progression-sections .cell-meta').allTextContents();
const boite = async (l: import('@playwright/test').Locator) => (await l.boundingBox())!;

test.describe('Grille vide @grille', () => {
  test('le champ occupe toute la largeur avec son exemple ; taper l\'exemple tel quel donne quatre accords, et tout disparaît @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli();
    await expect(champ(page)).toHaveAttribute('placeholder', 'ex. | Am F | C G |');
    const cadre = await boite(page.locator('.chord-grid').first());
    expect((await boite(page.locator('.grid-cell-add').first())).width).toBeGreaterThan(cadre.width * 0.95);
    await champ(page).click();
    await page.keyboard.type('| Am F | C G |');   // l'exemple s'écrit avec des barres de mesure depuis le 27/12 ; « Am / F / C / G » marche toujours (mesures-et-place-libre)
    await page.keyboard.press('Enter');
    expect(await noms(page)).toEqual(['Am', 'F', 'C', 'G']);
    await expect(page.locator('.prog-section-measures').first()).toContainText('2 mesures');
    await expect(suites(page)).toHaveCount(0);
    await expect(champ(page)).toHaveAttribute('placeholder', '+');
    expect((await boite(page.locator('.grid-cell-add').first())).width).toBeLessThan(cadre.width * 0.3);
  });

  test('une suite se pose d\'un geste, une mesure par accord ; un seul « Annuler » la retire et les suites reviennent @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli();
    await expect(suites(page)).toHaveCount(4);
    const cadre = await boite(page.locator('.chord-grid').first());
    for (const b of await suites(page).all()) {
      const r = await boite(b);
      expect(r.height).toBe(estMobile(page) ? 44 : 32);
      expect(r.x + r.width).toBeLessThanOrEqual(cadre.x + cadre.width + 1);
      expect(await b.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
    }
    const s = suites(page).nth(1);
    await expect(s).toHaveAccessibleName('Ajouter la suite Am, F, C, G');
    await (estMobile(page) ? s.tap() : s.click());
    expect(await noms(page)).toEqual(['Am', 'F', 'C', 'G']);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('myProgression')!).sections[0].chords.map((c: any) => c.beats))).toEqual([4, 4, 4, 4]);
    await expect(suites(page)).toHaveCount(0);
    await page.locator('#global-undo-btn').click();
    await expect(cases(page)).toHaveCount(0);
    await expect(suites(page)).toHaveCount(4);
  });

  test('les suites suivent la tonalité, en mineur aussi, sans déborder', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli();
    await choisir(page, 'B♭', 'Mineur');
    await fermerFenetre(page);
    const noms_ = await suites(page).evaluateAll(l => l.map(b => b.getAttribute('aria-label')!.replace('Ajouter la suite ', '')));
    expect(noms_[0]).toBe('B♭m, G♭, D♭, A♭');
    // Au moins 4 px d'air en plus : la largeur d'un texte change d'un navigateur à l'autre (Firefox débordait de 1 px, le 25/12).
    expect(await suites(page).evaluateAll(l => l.every(b => { const r = document.createRange(); r.selectNodeContents(b); return r.getBoundingClientRect().width + 4 <= b.clientWidth; }))).toBe(true);
    // En rangées pleines : quatre de front ou deux par deux, jamais un bouton seul à la ligne.
    const hauts = await suites(page).evaluateAll(l => l.map(b => Math.round(b.getBoundingClientRect().y)));
    expect([1, 2]).toContain(new Set(hauts).size);
    expect(hauts.filter(y => y === hauts[0]).length % 2).toBe(0);
  });

  test('une partie vide à côté d\'une partie remplie garde le simple « + », sans suites', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: [] }, { titre: 'Refrain', accords: C_AM_F_G }]) });
    await expect(suites(page)).toHaveCount(0);
    await expect(champ(page)).toHaveAttribute('placeholder', '+');
  });
});

test.describe('Le « + » pendant la frappe @grille @ordinateur', () => {
  test('il s\'élargit pour montrer tout le texte, sans déplacer les accords, et reprend sa taille à Échap @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G.slice(0, 2) });
    const plus = page.locator('.grid-cell-add').first(), avant = await boite(plus), am = await boite(caseN(page, 0, 1));
    await champ(page).click();
    await page.keyboard.type('Bbmaj7 / F#m7');
    const apres = await boite(plus);
    expect(apres.width).toBeGreaterThan(avant.width + 40);
    expect(await champ(page).evaluate((e: HTMLInputElement) => e.scrollWidth <= e.clientWidth)).toBe(true);
    expect(await boite(caseN(page, 0, 1))).toEqual(am);
    await page.keyboard.press('Escape');
    expect((await boite(plus)).width).toBe(avant.width);
  });

  test('au bout d\'une ligne pleine, il s\'élargit vers la gauche et reste dans le cadre', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const cadre = await boite(page.locator('.chord-grid').first()), g = await boite(caseN(page, 0, 3));
    await champ(page).click();
    await page.keyboard.type('Bbmaj7 / F#m7');
    const r = await boite(page.locator('.grid-cell-add').first());
    expect(r.x + r.width).toBeLessThanOrEqual(cadre.x + cadre.width + 1);
    expect(await champ(page).evaluate((e: HTMLInputElement) => e.scrollWidth <= e.clientWidth)).toBe(true);
    expect(await boite(caseN(page, 0, 3))).toEqual(g);
    // il passe DEVANT le dernier accord
    expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.grid-cell-add'), [r.x + 6, r.y + r.height / 2])).toBe(true);
    await page.keyboard.press('Enter');
    expect((await noms(page)).slice(4)).toEqual(['B♭maj7', 'G♭m7']);
  });
});

test.describe('L\'octave seulement si elle diffère @grille', () => {
  const O = (octave: number) => ({ root: 'C', quality: '', octave });
  const ouvrir = (octaves: number[]) => ({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: octaves.map(O) }]) });

  test('tous à la même octave, même la 4 : rien d\'écrit', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(ouvrir([4, 4, 4]));
    await expect(cases(page)).toHaveCount(3);
    expect(await mentions(page)).toEqual([]);
  });

  test('un seul accord s\'écarte : lui seul le dit @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(ouvrir([3, 3, 4, 3]));
    expect(await mentions(page)).toEqual(['O4']);
    await expect(caseN(page, 0, 2).locator('.cell-meta')).toHaveAttribute('title', 'Octave 4 ; le reste du morceau est en octave 3');
  });
});
