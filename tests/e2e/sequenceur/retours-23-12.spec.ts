// MODULE « sequenceur » — les six retours du 23/12 : bouton « ajouter section » masqué séquenceur ouvert, « Rétablir » réduit, intensité de plusieurs notes à la fois,
// lignes plus distinctes (et la ligne sous la souris éclairée avec sa touche), barre qui suit la souris AU PIXEL et ne s'accroche qu'au relâchement, nom de la partie.
// Tous les gestes sont de vrais gestes de souris ; l'état est relu dans le stockage ou dans le DOM.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import {
  C_AM_F_G, reglagesMorceau, ouvrirSurAccord, ouvrirSequenceur, grille, cellule, croches, boutonIntensite, boutonEffacer, nombreAllume, rythme, poigneeDroite, poigneeGauche, motifStocke, vuePiano, celluleNote,
} from './aide-sequenceur';

const box = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!;
async function accordVide(page: Page, n = 1) {
  await ouvrirSurAccord(page, n);
  await boutonEffacer(page).click();
  await expect.poll(() => nombreAllume(page, n)).toBe(0);
}
const traceDroite = (page: Page) => page.locator('#sq-trace').evaluate(e => e.getBoundingClientRect().right);
const traceGauche = (page: Page) => page.locator('#sq-trace').evaluate(e => e.getBoundingClientRect().left);

test.describe('Séquenceur — retours du 23/12 @sequenceur @ordinateur', () => {
  test('1. séquenceur ouvert, « Ajouter section » disparaît ; il revient à la fermeture @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await expect(page.locator('#add-section')).toBeVisible();
    await ouvrirSequenceur(page);
    await expect(page.locator('#add-section')).toBeHidden();
    await page.locator('#sq-fermer').click();
    await expect(page.locator('#add-section')).toBeVisible();
  });

  test('2. « Rétablir » est un petit carré (32 px) avec le nombre de rythmes masqués dans le coin', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 1);
    await rythme(page, 'ballade').click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Masquer ce rythme' }).or(page.getByText('Masquer ce rythme')).first().click();
    await rythme(page, 'pompe').click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Masquer ce rythme' }).or(page.getByText('Masquer ce rythme')).first().click();
    const r = page.locator('#sq-rythmes-retablir');
    await expect(r).toBeVisible();
    const b = await box(r);
    expect(b.width).toBeLessThanOrEqual(34);
    expect(b.height).toBeLessThanOrEqual(34);
    await expect(page.locator('#sq-n-masques')).toHaveText('2');
  });

  test('3. le groupe p · mf · f règle l\'intensité de toutes les notes choisies d\'un coup, sous une seule annulation @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 0);
    const niveaux = page.locator('#sq-niveaux');
    await expect(niveaux).toBeHidden();                       // éteint : rien de plus dans la barre
    await boutonIntensite(page).click();
    await expect(niveaux).toBeVisible();
    await expect(page.locator('#sq-niveau-fort')).toBeDisabled();   // rien n'est choisi
    // Maj + glisser dans le vide choisit plusieurs notes (la première partie de l'accord, ses trois voix)
    const a = await box(cellule(page, 0, 2, 0)), z = await box(cellule(page, 0, 0, 7));
    await page.keyboard.down('Shift');
    await page.mouse.move(a.x + 2, a.y + 2);
    await page.mouse.down();
    await page.mouse.move(z.x + z.width - 2, z.y + z.height - 2, { steps: 8 });
    await page.mouse.up();
    await page.keyboard.up('Shift');
    await expect(page.locator('.sq-case.sq-sel[data-c="0"]').first()).toBeVisible();
    await expect(page.locator('#sq-niveau-fort')).toBeEnabled();
    const avant = await motifStocke(page, 0, 0);
    await page.locator('#sq-niveau-fort').click();
    await expect.poll(async () => Object.values((await motifStocke(page, 0, 0)).intensiteVoix ?? {})).toEqual([90, 90, 90]);   // les trois notes de l'accord
    await expect(page.locator('#sq-niveau-fort')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#sq-niveau-doux').click();
    await expect.poll(async () => Object.values((await motifStocke(page, 0, 0)).intensiteVoix ?? {})).toEqual([55, 55, 55]);
    await page.locator('#sq-niveau-normal').click();
    await expect.poll(async () => (await motifStocke(page, 0, 0)).intensiteVoix).toEqual({});
    await page.locator('#sq-niveau-fort').click();
    await page.keyboard.press('Control+z');                   // UN seul pas pour les trois notes
    await expect.poll(async () => (await motifStocke(page, 0, 0)).intensiteVoix).toEqual({});
    expect(avant.intensiteVoix ?? {}).toEqual({});
  });

  test('3. dans une sélection de plusieurs notes, un clic en mode intensité fait passer TOUTES les notes au niveau suivant', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 0);
    await boutonIntensite(page).click();
    const a = await box(cellule(page, 0, 2, 0)), z = await box(cellule(page, 0, 0, 7));
    await page.keyboard.down('Shift');
    await page.mouse.move(a.x + 2, a.y + 2); await page.mouse.down();
    await page.mouse.move(z.x + z.width - 2, z.y + z.height - 2, { steps: 8 }); await page.mouse.up();
    await page.keyboard.up('Shift');
    await cellule(page, 0, 1, 3).click();
    await expect.poll(async () => Object.values((await motifStocke(page, 0, 0)).intensiteVoix ?? {})).toEqual([90, 90, 90]);
  });

  test('4. les lignes se distinguent (bandes alternées contrastées) et la ligne sous la souris est éclairée avec sa touche', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 1);
    const fond = (r: number) => page.locator(`#sq-grille .sq-case[data-r="${r}"][data-k="1"]`).first().evaluate(e => getComputedStyle(e).backgroundColor.match(/\d+/g)!.slice(0, 3).map(Number));
    const [l0, l1] = [await fond(0), await fond(1)];
    expect(Math.abs(l0.reduce((s, x) => s + x, 0) - l1.reduce((s, x) => s + x, 0))).toBeGreaterThanOrEqual(15);   // avant : 3 niveaux d'écart sur 765
    await page.locator('#sq-grille .sq-case[data-r="1"][data-k="3"]').first().hover();
    await expect(page.locator('#sq-grille .sq-etiq[data-r="1"]')).toHaveClass(/sq-survol/);
    await expect(page.locator('#sq-grille .sq-case[data-r="1"][data-k="5"]').first()).toHaveClass(/sq-survol/);
    await expect(page.locator('#sq-grille .sq-case[data-r="0"][data-k="5"]').first()).not.toHaveClass(/sq-survol/);
    await page.mouse.move(5, 5);
    await expect(page.locator('#sq-grille .sq-survol')).toHaveCount(0);
  });

  test('4. la ligne éclairée sous la souris ne teinte pas les cases (la plage à boucler non plus : la règle de teinte reste « aucune »)', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSequenceur(page);
    const t0 = await box(grille(page).locator('.sq-temps[data-c="0"][data-k="2"]'));
    const t1 = await box(grille(page).locator('.sq-temps[data-c="1"][data-k="4"]'));
    await page.mouse.move(t0.x + 4, t0.y + t0.height / 2);
    await page.mouse.down();
    await page.mouse.move(t1.x + t1.width, t0.y + t0.height / 2, { steps: 8 });
    await page.mouse.up();
    const l1 = await box(page.locator('#sq-grille .sq-case[data-c="0"][data-r="1"][data-k="1"]'));
    await page.mouse.move(l1.x + l1.width / 2, l1.y + l1.height / 2);
    await expect(page.locator('#sq-grille .sq-case.sq-survol').first()).toBeVisible();
    const images = await page.locator('#sq-grille .sq-case.sq-survol').evaluateAll(es => es.map(e => getComputedStyle(e).backgroundImage));
    expect(images.length).toBeGreaterThan(8);
    expect(images.every(x => x === 'none')).toBe(true);
  });

  test('5. créer une note : la barre suit le pointeur au pixel, rien n\'est écrit avant le relâché, puis elle s\'accroche à la croche la plus proche @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    const depart = await box(cellule(page, 1, 1, 0).or(page.locator('#sq-grille .sq-case[data-c="1"][data-r="1"][data-k="0"]')).first());
    const k4 = await box(page.locator('#sq-grille .sq-case[data-c="1"][data-r="1"][data-k="4"]'));
    const y = depart.y + depart.height / 2;
    // 1) à 30 % de la croche 5 : le bord suit le pointeur, mais la croche 5 n'est pas encore à elle
    await page.mouse.move(depart.x + depart.width / 2, y);
    await page.mouse.down();
    const x30 = k4.x + k4.width * 0.3;
    await page.mouse.move(x30, y, { steps: 12 });
    expect(Math.abs((await traceDroite(page)) - x30)).toBeLessThan(1.5);
    expect(await nombreAllume(page, 1)).toBe(0);               // le modèle n'a rien reçu : aucun accrochage pendant le geste
    // 2) à 70 % : toujours collé au pixel, jamais calé sur une croche
    const x70 = k4.x + k4.width * 0.7;
    await page.mouse.move(x70, y, { steps: 6 });
    expect(Math.abs((await traceDroite(page)) - x70)).toBeLessThan(1.5);
    // 3) de nouveau à 30 % puis relâché : la croche 5 est exclue (plus proche bord = avant elle)
    await page.mouse.move(x30, y, { steps: 6 });
    await page.mouse.up();
    await expect(page.locator('#sq-trace')).toHaveCount(0);
    await expect.poll(() => croches(page, 1, 1)).toEqual([0, 1, 2, 3]);
    // et à 70 % elle est incluse
    await page.mouse.move(depart.x + depart.width / 2, y + 0);
    await page.keyboard.press('Control+z');
    await expect.poll(() => nombreAllume(page, 1)).toBe(0);
    await page.mouse.move(depart.x + depart.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(x70, y, { steps: 10 });
    await page.mouse.up();
    await expect.poll(() => croches(page, 1, 1)).toEqual([0, 1, 2, 3, 4]);
  });

  test('5. étirer une note par sa poignée : même suivi au pixel, accrochage au relâché, des deux côtés', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    await cellule(page, 1, 1, 3).click();                      // une note d'une croche, croche 4
    await expect.poll(() => croches(page, 1, 1)).toEqual([3]);
    const k6 = await box(cellule(page, 1, 1, 3).or(page.locator('#sq-grille .sq-case[data-c="1"][data-r="1"][data-k="6"]')).last());
    const p = await box(poigneeDroite(cellule(page, 1, 1, 3)));
    const y = p.y + p.height / 2;
    await page.mouse.move(p.x + p.width / 2, y);
    await page.mouse.down();
    const x = k6.x + k6.width * 0.3;
    await page.mouse.move(x, y, { steps: 12 });
    expect(Math.abs((await traceDroite(page)) - x)).toBeLessThan(1.5);
    expect(await croches(page, 1, 1)).toEqual([3]);            // le modèle n'a pas bougé en cours de geste
    await page.mouse.up();
    await expect.poll(() => croches(page, 1, 1)).toEqual([3, 4, 5]);   // 30 % de la croche 7 : elle n'est pas prise
    // côté gauche : jusqu'à 70 % de la croche 2 (index 1) : la croche 2 est exclue, la note commence à la croche 3
    const g = await box(poigneeGauche(cellule(page, 1, 1, 3)));
    const k1 = await box(page.locator('#sq-grille .sq-case[data-c="1"][data-r="1"][data-k="1"]'));
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    const xg = k1.x + k1.width * 0.7;
    await page.mouse.move(xg, g.y + g.height / 2, { steps: 12 });
    expect(Math.abs((await traceGauche(page)) - xg)).toBeLessThan(1.5);
    await page.mouse.up();
    await expect.poll(() => croches(page, 1, 1)).toEqual([2, 3, 4, 5]);
  });

  // ── Suite du 23/12 : « je n'ai pas le suivi au pixel sur les barres » — plusieurs notes étirées d'un coup, et la frise de la barre de lecture ─────────────────
  test('5. étirer PLUSIEURS notes : une barre par note suit la souris au pixel, rien n\'est écrit avant le relâché, accrochage commun', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    await cellule(page, 1, 0, 3).click();
    await cellule(page, 1, 1, 3).click();
    await expect.poll(() => croches(page, 1, 1)).toEqual([3]);
    await cellule(page, 1, 0, 3).click();
    await cellule(page, 1, 1, 3).click({ modifiers: ['Control'] });
    const k6 = await box(page.locator('#sq-grille .sq-case[data-c="1"][data-r="1"][data-k="6"]'));
    const p = await box(poigneeDroite(cellule(page, 1, 0, 3)));
    const y = p.y + p.height / 2;
    await page.mouse.move(p.x + p.width / 2, y);
    await page.mouse.down();
    const x = k6.x + k6.width * 0.3;
    await page.mouse.move(x, y, { steps: 12 });
    const traces = page.locator('.sq-trace');
    await expect(traces).toHaveCount(2);                                            // une barre par note choisie
    for (const droite of await traces.evaluateAll(l => l.map(e => e.getBoundingClientRect().right))) expect(Math.abs(droite - x)).toBeLessThan(1.5);
    expect(await croches(page, 1, 0)).toEqual([3]);                                // le modèle n'a pas bougé en cours de geste
    expect(await croches(page, 1, 1)).toEqual([3]);
    await page.mouse.up();
    await expect(traces).toHaveCount(0);
    await expect.poll(() => croches(page, 1, 0)).toEqual([3, 4, 5]);               // 30 % de la croche 7 : elle n'est pas prise
    await expect.poll(() => croches(page, 1, 1)).toEqual([3, 4, 5]);
    await page.keyboard.press('Control+z');                                         // un seul geste d'annulation pour les deux notes
    await expect.poll(() => croches(page, 1, 0)).toEqual([3]);
    await expect.poll(() => croches(page, 1, 1)).toEqual([3]);
  });

  test('5. Échap pendant l\'étirement de plusieurs notes les laisse comme elles étaient', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    await cellule(page, 1, 0, 3).click();
    await cellule(page, 1, 1, 3).click();
    await cellule(page, 1, 0, 3).click();
    await cellule(page, 1, 1, 3).click({ modifiers: ['Control'] });
    const k6 = await box(page.locator('#sq-grille .sq-case[data-c="1"][data-r="1"][data-k="6"]'));
    const p = await box(poigneeDroite(cellule(page, 1, 0, 3)));
    const y = p.y + p.height / 2;
    await page.mouse.move(p.x + p.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(k6.x + k6.width / 2, y, { steps: 8 });
    await expect(page.locator('.sq-trace')).toHaveCount(2);
    await page.keyboard.press('Escape');
    await expect(page.locator('.sq-trace')).toHaveCount(0);
    await page.mouse.up();
    expect(await croches(page, 1, 0)).toEqual([3]);
    expect(await croches(page, 1, 1)).toEqual([3]);
  });

  // ── « Souris très sensible » (23/12) : déplacer une note de côté avec un peu de dérive verticale ne change pas sa hauteur ─────────────────────────────────
  test('5. déplacer une note : une dérive de 16 px garde sa ligne, une ligne entière la change @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    for (const [derive, voix] of [[16, 1], [-16, 1], [29, 0]] as const) {
      await boutonEffacer(page).click();
      await expect.poll(() => nombreAllume(page, 1)).toBe(0);
      await cellule(page, 1, 1, 1).click();
      await expect.poll(() => croches(page, 1, 1)).toEqual([1]);
      const a = await box(cellule(page, 1, 1, 1)), c = await box(cellule(page, 1, 1, 3));
      // saisi près du bord : le pointeur seul serait déjà sur la ligne voisine, c'est la barre qui suit la souris qui compte
      const yPrise = a.y + a.height - 4;
      await page.mouse.move(a.x + a.width / 2, yPrise);
      await page.mouse.down();
      await page.mouse.move(c.x + c.width / 2, yPrise + derive, { steps: 8 });
      await page.mouse.up();
      await expect.poll(() => croches(page, 1, voix), { message: `dérive ${derive}` }).toEqual([3]);
      expect(await nombreAllume(page, 1)).toBe(1);
    }
  });

  // ── Essai Playwright du 23/12 (suite) : Échap, vue Piano, défilement pendant le tracé ─────────────────────────────────────────────────────────────────────
  test('5. Échap pendant le tracé d\'une nouvelle note l\'abandonne : la barre disparaît, rien n\'est posé au relâché', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    const depart = await box(page.locator('#sq-grille .sq-case[data-c="1"][data-r="1"][data-k="0"]'));
    const k4 = await box(page.locator('#sq-grille .sq-case[data-c="1"][data-r="1"][data-k="4"]'));
    const y = depart.y + depart.height / 2;
    await page.mouse.move(depart.x + depart.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(k4.x + k4.width / 2, y, { steps: 8 });
    await expect(page.locator('#sq-trace')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('#sq-trace')).toHaveCount(0);
    await page.mouse.move(k4.x + k4.width, y, { steps: 4 });   // bouger encore ne ranime pas le geste
    await expect(page.locator('#sq-trace')).toHaveCount(0);
    await page.mouse.up();
    expect(await nombreAllume(page, 1)).toBe(0);
  });

  test('5. Échap pendant l\'étirement d\'une note la laisse comme elle était', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    const depart = await box(page.locator('#sq-grille .sq-case[data-c="1"][data-r="1"][data-k="1"]'));
    const k2 = await box(page.locator('#sq-grille .sq-case[data-c="1"][data-r="1"][data-k="2"]'));
    const y = depart.y + depart.height / 2;
    await page.mouse.move(depart.x + depart.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(k2.x + k2.width * 0.8, y, { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => croches(page, 1, 1)).toEqual([1, 2]);
    const p = await box(poigneeDroite(page.locator('#sq-grille .sq-case[data-c="1"][data-r="1"][data-k="2"]')));
    const k6 = await box(page.locator('#sq-grille .sq-case[data-c="1"][data-r="1"][data-k="6"]'));
    await page.mouse.move(p.x + p.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(k6.x + k6.width / 2, y, { steps: 8 });
    await expect(page.locator('#sq-trace')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('#sq-trace')).toHaveCount(0);
    await page.mouse.up();
    await expect.poll(() => croches(page, 1, 1)).toEqual([1, 2]);
    await page.keyboard.press('Control+z');                   // l'annulation défait la CRÉATION (un seul geste a écrit), pas un étirement fantôme
    await expect.poll(() => nombreAllume(page, 1)).toBe(0);
  });

  test('5. vue Piano : tracer une note en dehors de l\'accord la pose sur UNE seule hauteur, malgré le décalage des lignes qu\'elle provoque', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    await vuePiano(page).click();
    const a = await box(celluleNote(page, 1, 'F4', 2)), z = await box(celluleNote(page, 1, 'F4', 5));
    const y = a.y + a.height / 2;
    await page.mouse.move(a.x + a.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(z.x + z.width * 0.8, y, { steps: 8 });
    await page.mouse.up();
    // ajouter F4 (plus aiguë que tout l'accord) déplace la fenêtre des lignes : les quatre croches doivent pourtant rester sur F4
    await expect(grille(page).locator('.sq-case.on[data-c="1"]')).toHaveCount(4);
    for (const nom of await grille(page).locator('.sq-case.on[data-c="1"]').evaluateAll(l => l.map(e => e.getAttribute('aria-label')))) expect(nom).toContain(', F4, croche');
  });

  test('5. la grille défile pendant le tracé : la barre suit sa ligne au lieu de rester à l\'ancienne hauteur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await accordVide(page);
    await vuePiano(page).click();
    const a = await box(celluleNote(page, 1, 'F4', 2));
    const y = a.y + a.height / 2;
    await page.mouse.move(a.x + a.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width * 3, y, { steps: 6 });
    const hautAvant = await page.locator('#sq-trace').evaluate(e => e.getBoundingClientRect().top);
    const caseAvant = await celluleNote(page, 1, 'F4', 2).evaluate(e => e.getBoundingClientRect().top);
    await grille(page).evaluate(e => { e.scrollTop += 40; });   // la molette n'existe pas dans WebKit mobile : on fait défiler la grille elle-même (même événement « scroll »)
    await expect.poll(async () => (await celluleNote(page, 1, 'F4', 2).evaluate(e => e.getBoundingClientRect().top)) !== caseAvant).toBe(true);   // la grille a bien défilé
    const caseApres = await celluleNote(page, 1, 'F4', 2).evaluate(e => e.getBoundingClientRect().top);
    // la barre a défilé comme la ligne (l'événement « scroll » arrive à l'image suivante : on attend qu'elle ait rattrapé la grille)
    await expect.poll(async () => Math.abs((await page.locator('#sq-trace').evaluate(e => e.getBoundingClientRect().top) - hautAvant) - (caseApres - caseAvant))).toBeLessThan(1.5);
    await page.mouse.up();
  });

  test('6. le nom de la partie est dit au-dessus des notes, aux largeurs où la barre d\'outils le masque ; le morceau garde ses lignes @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({
      reglages: reglagesMorceau([
        { titre: 'Couplet', accords: [...C_AM_F_G, ...C_AM_F_G] },
        { titre: 'Refrain', accords: C_AM_F_G },
      ]),
    });
    await page.setViewportSize({ width: 1280, height: 900 });
    await ouvrirSequenceur(page);
    const bandeau = page.locator('#sq-partie');
    await expect(bandeau).toBeVisible();
    await expect(bandeau.locator('.sq-partie-nom')).toHaveText('Couplet');
    await expect(bandeau).toContainText('ligne 1 sur 2');
    await page.locator('#sq-ligne-suiv').click();
    await expect(bandeau).toContainText('ligne 2 sur 2');
    await page.locator('#sq-ligne-suiv').click();
    await expect(bandeau.locator('.sq-partie-nom')).toHaveText('Refrain');
    // large : le nom est déjà dans la barre d'outils, le bandeau n'y ajoute pas un doublon
    await page.setViewportSize({ width: 1600, height: 900 });
    await expect(bandeau).toBeHidden();
    await expect(page.locator('.sq-ligne-nom')).toBeVisible();
  });
});
