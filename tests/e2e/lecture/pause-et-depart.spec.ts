// MODULE « lecture » — pause et reprise, départ au clic sur la règle ou sur la frise, bords de la plage plus faciles à saisir (LE-04, LE-08, LE-09, LE-10 ; validés le 26/12).
// Le son est factice : on lit l'ordre dans lequel les cases s'allument, jamais l'audio.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import {
  C_AM_F_G, caseN, estMobile, reglagesMorceau, boutonLecture, boutonPause, boutonStop, boutonBoucle, vitesseMax, lireEtAttendre, observerPassages, passagesVus, suivreSequence, suivreTete,
  tracerPlage, plage, enLecture, reglette, mesureAffichee, selectionner, ouvrirTempo, plusRapide, fermerTempo, indiceEnLecture,
} from './aide-lecture';

const appuyer = (page: Page, l: ReturnType<Page['locator']>) => (estMobile(page) ? l.tap() : l.click());
// Le point de la frise qui correspond à la mesure n (sur `total`), en son milieu.
async function pointFrise(page: Page, n: number, total: number) {
  const b = (await page.locator('#bl-frise').boundingBox())!;
  return { x: b.x + b.width * (n - 0.5) / total, y: b.y + b.height / 2 };
}
async function toucherFrise(page: Page, n: number, total: number) {
  const p = await pointFrise(page, n, total);
  if (estMobile(page)) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
}
// L'accord (rang) où la pause s'est faite, lu sur le compteur : la tête a pu avancer d'un cran entre le dernier relevé et le clic.
const rangEnPause = async (page: Page) => { await expect.poll(() => enLecture(page)).toBe(false); return (await mesureAffichee(page)) - 1; };
const choisie = (page: Page, n: number) => expect(caseN(page, 0, n)).toHaveClass(/\bselected\b/);

// Vitesse NORMALE pour les reprises (2 s par accord) : si la page gèle deux secondes (machine chargée), l'appli n'allume pas les cases déjà passées, et la première
// case vue n'est plus celle du départ (mesuré le 26/12, identique avant ce lot).
test.describe('Pause et reprise @lecture', () => {
  test('« Lecture » devient « Pause » ; la pause garde la place, la reprise repart du même accord @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await lireEtAttendre(page);
    await expect(boutonPause(page)).toBeVisible();
    await expect(boutonPause(page)).toHaveAttribute('title', /^Pause/);
    await suivreTete(page, [0, 1]);
    await appuyer(page, boutonPause(page));
    const ici = await rangEnPause(page);
    expect(ici).toBeGreaterThanOrEqual(1);
    await expect(boutonLecture(page)).toBeVisible();
    await observerPassages(page);
    await appuyer(page, boutonLecture(page));
    expect(await suivreSequence(page, 1)).toEqual([ici]);
  });

  test('Stop oublie la pause : la lecture repart du début @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await lireEtAttendre(page);
    await suivreTete(page, [0, 1]);
    await appuyer(page, boutonPause(page));
    await expect.poll(() => enLecture(page)).toBe(false);
    await appuyer(page, boutonStop(page));
    expect(await mesureAffichee(page)).toBe(1);
    await observerPassages(page);
    await appuyer(page, boutonLecture(page));
    expect(await suivreSequence(page, 1)).toEqual([0]);
  });

  test('Espace met en pause puis reprend au même accord, comme le bouton @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await lireEtAttendre(page);
    await suivreTete(page, [0, 1]);
    await page.keyboard.press('Space');
    const ici = await rangEnPause(page);
    expect(ici).toBeGreaterThanOrEqual(1);
    await observerPassages(page);
    await page.keyboard.press('Space');
    expect(await suivreSequence(page, 1)).toEqual([ici]);
  });

  test('choisir une case pendant la pause : c\'est elle qui donne le départ', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await lireEtAttendre(page);
    await suivreTete(page, [0, 1]);
    await appuyer(page, boutonPause(page));
    await selectionner(page, 0, 3);
    await observerPassages(page);
    await appuyer(page, boutonLecture(page));
    expect(await suivreSequence(page, 1)).toEqual([3]);
  });

  test('pause dans une plage qui boucle : on reprend au même accord, puis la plage boucle @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await vitesseMax(page);
    await tracerPlage(page, 2, 4);
    await lireEtAttendre(page);
    await suivreTete(page, [1, 2]);
    await boutonPause(page).click();
    const ici = await rangEnPause(page);
    await observerPassages(page);
    await boutonLecture(page).click();
    const suite = [1, 2, 3, 1, 2, 3, 1];
    expect(await suivreSequence(page, 4)).toEqual(suite.slice(suite.indexOf(ici), suite.indexOf(ici) + 4));
  });

  test('changer le tempo pendant la lecture continue du même accord, sans revenir au début @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await lireEtAttendre(page);
    await ouvrirTempo(page);
    await suivreTete(page, [0, 1]);
    await observerPassages(page);
    await plusRapide(page).click();
    await fermerTempo(page);
    await suivreTete(page, [3]);
    expect(await suivreSequence(page, 2)).not.toContain(0);
  });

  test('retirer la plage pendant la lecture continue d\'où l\'on est (LE-06) @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await vitesseMax(page);
    await tracerPlage(page, 2, 3);
    await lireEtAttendre(page);
    await suivreTete(page, [1, 2]);
    await observerPassages(page);
    const b = (await page.locator('#progression-sections .loop-range-bar').boundingBox())!;
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    expect(await plage(page)).toBeNull();
    await suivreTete(page, [3]);   // la mesure 4 n'était pas dans la plage
    const vus = (await passagesVus(page)).map(p => p.i);
    expect(vus.slice(0, vus.indexOf(3))).not.toContain(0);   // on y arrive sans repasser par la première (après elle, la boucle reprend tout le morceau)
  });
});

test.describe('Placer le départ @lecture', () => {
  test('un clic sur un numéro de mesure place le départ, sans tracer de plage ni allumer la boucle @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await vitesseMax(page);
    await appuyer(page, reglette(page).nth(2));
    await choisie(page, 2);
    expect(await plage(page)).toBeNull();
    await expect(boutonBoucle(page)).toHaveAttribute('aria-pressed', 'false');
    expect(await mesureAffichee(page)).toBe(3);
    await lireEtAttendre(page);
    expect(await suivreSequence(page, 2)).toEqual([2, 3]);
  });

  test('un clic sur la règle hors de la plage la laisse en place ; dessus, il la retire toujours @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await tracerPlage(page, 3, 4);
    const n = (await reglette(page).nth(0).boundingBox())!;
    await page.mouse.click(n.x + n.width / 2, n.y + n.height / 2);
    expect(await plage(page)).toEqual({ startSection: 0, startIndex: 2, endSection: 0, endIndex: 3 });
    await choisie(page, 0);
    const b = (await page.locator('#progression-sections .loop-range-bar').boundingBox())!;
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    expect(await plage(page)).toBeNull();
  });

  test('un petit glissé dans une seule mesure trace encore une plage d\'une mesure @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const c = (await caseN(page, 0, 1).boundingBox())!, n = (await reglette(page).nth(1).boundingBox())!;
    const y = n.y + n.height / 2;
    await page.mouse.move(c.x + 10, y);
    await page.mouse.down();
    await page.mouse.move(c.x + c.width * 0.7, y, { steps: 6 });
    await page.mouse.up();
    expect(await plage(page)).toEqual({ startSection: 0, startIndex: 1, endSection: 0, endIndex: 1 });
  });

  test('la frise : un clic place le départ ; pendant la lecture, il y saute @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });   // vitesse normale : à 200 %, l'accord visé (le dernier) ne dure qu'une seconde, moins qu'un gel de la CI
    await toucherFrise(page, 3, 4);
    await choisie(page, 2);
    expect(await mesureAffichee(page)).toBe(3);
    await toucherFrise(page, 1, 4);
    await lireEtAttendre(page);
    expect(await indiceEnLecture(page)).toBe(0);
    await toucherFrise(page, 4, 4);
    await suivreTete(page, [3]);
  });

  test('la frise se glisse : la tête suit la souris au pixel, le compteur dit la mesure, Échap abandonne @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const tete = () => page.locator('#bl-frise .bl-frise-tete').evaluate(e => { const r = e.getBoundingClientRect(); return r.left; });
    const a = await pointFrise(page, 1, 4), b = await pointFrise(page, 3, 4);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    for (const x of [a.x + 37, a.x + 91, b.x]) {
      await page.mouse.move(x, a.y);
      expect(Math.abs(await tete() - x)).toBeLessThanOrEqual(1.5);
    }
    expect(await mesureAffichee(page)).toBe(3);
    await expect(page.locator('#progression-sections .grid-cell.selected')).toHaveCount(0);   // rien n'est choisi avant le relâché
    await page.keyboard.press('Escape');
    expect(await mesureAffichee(page)).toBe(1);
    await page.mouse.up();
    await expect(page.locator('#progression-sections .grid-cell.selected')).toHaveCount(0);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 5 });
    await page.mouse.up();
    await choisie(page, 2);
  });

  test('la frise vise juste avec plusieurs parties, dont une vide', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'A', accords: C_AM_F_G }, { titre: 'Vide', accords: [] }, { titre: 'B', accords: C_AM_F_G }]) });
    await toucherFrise(page, 6, 8);
    await expect(caseN(page, 2, 1)).toHaveClass(/\bselected\b/);
  });
});

test.describe('Saisir la règle @lecture', () => {
  // Hauteur réellement saisissable (elementFromPoint, comme le pointeur) d'un élément de la règle.
  const hauteur = (page: Page, sel: string, n: number) => page.evaluate(([s, i]) => {
    const e = document.querySelectorAll(s as string)[i as number], r = e.getBoundingClientRect(), x = r.left + r.width * 0.8;
    let h = 0;
    for (let y = Math.floor(r.top) - 30; y < r.bottom + 30; y++) { const t = document.elementFromPoint(x, y); if (t && t.closest(s as string) === e) h++; }
    return h;
  }, [sel, n] as const);

  test('ordinateur : 28 px sur toute la règle, dernière ligne comprise ; tirer juste sous la règle trace sur la bonne ligne @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: Array.from({ length: 8 }, (_, i) => ({ root: 'CDEFGABC'[i], quality: '' })) });
    for (const n of [0, 7]) expect(await hauteur(page, '.row-regle', n)).toBeGreaterThanOrEqual(27);
    const r = (await page.locator('.row-regle').nth(1).boundingBox())!;
    const y = r.y + r.height + 7;
    await page.mouse.move(r.x + 20, y);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width + 40, y, { steps: 6 });
    await page.mouse.up();
    expect(await plage(page)).toMatchObject({ startIndex: 1 });
    await page.keyboard.press('Escape');
    await page.mouse.click(r.x + r.width - 10, y);
    await choisie(page, 1);
  });

  test('téléphone : la frise et les bouts d\'une plage font 44 px sous le doigt @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [...C_AM_F_G, ...C_AM_F_G] });
    expect(await hauteur(page, '#bl-frise', 0)).toBeGreaterThanOrEqual(43);
    await tracerPlage(page, 1, 2);
    expect(await plage(page)).not.toBeNull();
    for (const bord of ['.loop-range-handle-left', '.loop-range-handle-right']) expect(await hauteur(page, bord, 0)).toBeGreaterThanOrEqual(43);
  });
});
