// Le séquenceur AU DOIGT, au téléphone (24/12). L'utilisateur : « la vue saute, les consignes pour créer ou modifier des barres ne sont pas claires, je fais beaucoup d'erreurs entre le
// scroll et la mise en place d'une barre ». La règle : de HAUT EN BAS le doigt défile, DE CÔTÉ il agit sur les notes ; un toucher pose une croche ou choisit la note touchée.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { C_AM_F_G, ouvrirSurAccord, boutonEffacer, boutonNiveau, cellule, croches, nombreAllume, attendreNiveau, grille, motifStocke, celluleNote } from './aide-sequenceur';

type P = { x: number; y: number };
const chromium = (page: Page) => page.context().browser()!.browserType().name() === 'chromium';
const pause = (page: Page, ms: number) => page.waitForTimeout(ms);

// Un doigt : de vrais évènements tactiles sur Chromium (le navigateur décide lui-même s'il défile) ; sur WebKit, qui n'en fabrique pas, les évènements « pointeur » d'un doigt.
async function doigt(page: Page) {
  if (chromium(page)) {
    const c = await page.context().newCDPSession(page);
    const t = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: P) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
    return { bas: (p: P) => t('touchStart', p), bouge: (p: P) => t('touchMove', p), haut: () => t('touchEnd') };
  }
  let ici: P = { x: 0, y: 0 };
  const t = (type: string, p: P) => { ici = p; return page.evaluate(([ty, x, y]) => {
    const e = new PointerEvent(ty as string, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x as number, clientY: y as number });
    (document.elementFromPoint(x as number, y as number) ?? document.body).dispatchEvent(e);
  }, [type, p.x, p.y]); };
  return { bas: (p: P) => t('pointerdown', p), bouge: (p: P) => t('pointermove', p), haut: () => t('pointerup', ici) };
}
async function glisserDoigt(page: Page, de: P, dx: number, dy: number, pendant?: () => Promise<void>) {
  const d = await doigt(page);
  await d.bas(de);
  await pause(page, 20);
  for (let i = 1; i <= 12; i++) { await d.bouge({ x: de.x + dx * i / 12, y: de.y + dy * i / 12 }); await pause(page, 16); }
  if (pendant) await pendant();
  await d.haut();
  await pause(page, 120);
}
const boite = async (page: Page, c: number, v: number, k: number) => (await cellule(page, c, v, k).boundingBox())!;
const centreDe = async (page: Page, c: number, v: number, k: number) => { const b = await boite(page, c, v, k); return { x: b.x + b.width / 2, y: b.y + b.height / 2, l: b.width, h: b.height }; };
const consigne = (page: Page) => page.locator('#sq-consigne');
const choisies = (page: Page) => grille(page).locator('.sq-case.sq-sel');

// Am seul, vidé : quatre lignes (voix 0 à 3) de huit croches.
async function amVide(ouvrirAppli: (o: object) => Promise<Page>) {
  const page = await ouvrirAppli({ accords: C_AM_F_G });
  await ouvrirSurAccord(page, 1);
  await page.locator('#sq-portee-accord').tap();
  await boutonEffacer(page).tap();
  await expect.poll(() => nombreAllume(page, 1)).toBe(0);
  return page;
}

test.describe('Séquenceur au doigt — téléphone @sequenceur @mobile', () => {
  test('glisser de côté dans le vide trace UNE note longue, sans mode à allumer @critique', async ({ ouvrirAppli }) => {
    const page = await amVide(ouvrirAppli);
    await expect(page.locator('#sq-dessin')).toBeHidden();
    const a = await centreDe(page, 1, 1, 2);
    await glisserDoigt(page, a, a.l * 3, 3, async () => {
      await expect(page.locator('#sq-trace')).toBeVisible();
      await expect(consigne(page)).toHaveText('C4 · 2 temps');   // le doigt cache la note : la ligne d'aide dit laquelle, et sa durée
      expect(await nombreAllume(page, 1)).toBe(0);               // rien n'est écrit avant le relâché
    });
    expect(await croches(page, 1, 1)).toEqual([2, 3, 4, 5]);
    await expect.poll(async () => (await motifStocke(page, 0, 1)).arpPattern?.split(';').slice(4, 12)).toEqual(['1', '1t', '1t', '1t', '1t', '1t', '1t', '1t']);
    await expect(choisies(page)).toHaveCount(4);                 // elle reste choisie : on la reprend aussitôt
  });

  test('glisser de haut en bas ne pose, n\'enlève et ne choisit rien, d\'une case, d\'une note ou d\'une poignée @critique', async ({ ouvrirAppli }) => {
    const page = await amVide(ouvrirAppli);
    const a = await centreDe(page, 1, 1, 1);
    await glisserDoigt(page, a, a.l * 2, 0);
    await page.locator('#sq-note-fini').tap();
    await expect(choisies(page)).toHaveCount(0);
    const vide = await centreDe(page, 1, 1, 6), note = await centreDe(page, 1, 1, 2), bout = await boite(page, 1, 1, 3);
    for (const p of [vide, note, { x: bout.x + bout.width - 5, y: note.y }]) {
      await glisserDoigt(page, p, 5, -90);
      expect(await croches(page, 1, 1)).toEqual([1, 2, 3]);
      expect(await nombreAllume(page, 1)).toBe(3);
      await expect(choisies(page)).toHaveCount(0);
    }
  });

  test('un toucher qui tremble de 8 px reste un toucher', async ({ ouvrirAppli }) => {
    const page = await amVide(ouvrirAppli);
    const a = await centreDe(page, 1, 2, 4);
    await glisserDoigt(page, a, 8, 2);
    expect(await croches(page, 1, 2)).toEqual([4]);
  });

  test('toucher une note la choisit sans l\'effacer ; « Effacer » ou deux touchers l\'enlèvent @critique', async ({ ouvrirAppli }) => {
    const page = await amVide(ouvrirAppli);
    const a = await centreDe(page, 1, 1, 0);
    await glisserDoigt(page, a, a.l * 3, 0);
    await page.locator('#sq-note-fini').tap();
    await expect(page.locator('#sq-note-outils')).toBeHidden();
    await expect(page.locator('#sq-copier')).toBeVisible();
    await cellule(page, 1, 1, 2).tap();
    expect(await croches(page, 1, 1)).toEqual([0, 1, 2, 3]);
    await expect(choisies(page)).toHaveCount(4);
    await expect(page.locator('#sq-copier')).toBeHidden();       // ses outils remplacent la portée et Copier · Coller · Vider
    await page.locator('#sq-note-effacer').tap();
    expect(await nombreAllume(page, 1)).toBe(0);
    await expect(page.locator('#sq-note-outils')).toBeHidden();
    // Deux touchers rapprochés, sur une note posée depuis un moment.
    await cellule(page, 1, 1, 5).tap();
    await pause(page, 500);
    const d = await doigt(page), p = await centreDe(page, 1, 1, 5);
    for (let i = 0; i < 2; i++) { await d.bas(p); await pause(page, 30); await d.haut(); await pause(page, 60); }
    await expect.poll(() => nombreAllume(page, 1)).toBe(0);
  });

  test('toucher la case vide juste à côté de la note choisie y pose une croche', async ({ ouvrirAppli }) => {
    const page = await amVide(ouvrirAppli);
    await cellule(page, 1, 1, 3).tap();
    const b = await boite(page, 1, 1, 3), d = await doigt(page);
    await d.bas({ x: b.x + b.width + 6, y: b.y + b.height / 2 });                // Chrome attirait ce toucher sur la note voisine
    await pause(page, 40);
    await d.haut();
    await expect.poll(() => croches(page, 1, 1)).toEqual([3, 4]);
    await expect(choisies(page)).toHaveCount(1);                                 // deux croches séparées, la nouvelle est choisie
  });

  test('tirer un bout allonge ou raccourcit, même à côté de la note choisie', async ({ ouvrirAppli }) => {
    const page = await amVide(ouvrirAppli);
    await cellule(page, 1, 1, 3).tap();
    let b = await boite(page, 1, 1, 3);
    const y = b.y + b.height / 2;
    await glisserDoigt(page, { x: b.x + b.width + 8, y }, b.width * 2, 0);      // 8 px au-delà du bord droit
    expect(await croches(page, 1, 1)).toEqual([3, 4, 5]);
    await expect(choisies(page)).toHaveCount(3);                                // UNE note de trois croches, pas une seconde posée à côté
    await glisserDoigt(page, { x: b.x + 4, y }, -b.width * 2, 0);               // le bout gauche, depuis la note
    expect(await croches(page, 1, 1)).toEqual([1, 2, 3, 4, 5]);
    b = await boite(page, 1, 1, 5);
    await page.locator('#sq-note-fini').tap();
    await glisserDoigt(page, { x: b.x + b.width - 5, y }, -b.width * 3, 0);     // sans choisir la note d'abord
    expect(await croches(page, 1, 1)).toEqual([1, 2]);
  });

  test('une note se déplace de côté ; choisie, elle change aussi de ligne', async ({ ouvrirAppli }) => {
    const page = await amVide(ouvrirAppli);
    const a = await centreDe(page, 1, 1, 1);
    await glisserDoigt(page, a, a.l * 2, 0);                                    // croches 1 à 3
    await page.locator('#sq-note-fini').tap();
    const m = await centreDe(page, 1, 1, 2);
    await glisserDoigt(page, m, a.l * 2, 4, async () => { await expect(page.locator('#sq-fantome')).toBeVisible(); });
    expect(await croches(page, 1, 1)).toEqual([3, 4, 5]);
    const m2 = await centreDe(page, 1, 1, 4), haut = await centreDe(page, 1, 2, 4);
    await glisserDoigt(page, m2, 2, haut.y - m2.y);
    expect(await croches(page, 1, 1)).toEqual([]);
    expect(await croches(page, 1, 2)).toEqual([3, 4, 5]);
    await page.locator('#global-undo-btn').tap();
    await expect.poll(() => croches(page, 1, 1)).toEqual([3, 4, 5]);            // un geste = une annulation
  });

  test('p · mf · f règle la note choisie', async ({ ouvrirAppli }) => {
    const page = await amVide(ouvrirAppli);
    await expect(page.locator('#sq-niveaux')).toBeHidden();
    await cellule(page, 1, 1, 3).tap();
    for (const n of ['fort', 'doux', 'normal'] as const) {
      await boutonNiveau(page, n).tap();
      await attendreNiveau(cellule(page, 1, 1, 3), n);
      await expect(boutonNiveau(page, n)).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('la consigne dit quoi faire et suit l\'état', async ({ ouvrirAppli }) => {
    const page = await amVide(ouvrirAppli);
    await expect(consigne(page)).toHaveText('Touche une case : note courte · Glisse → : note longue');
    const tient = () => consigne(page).evaluate(e => e.scrollWidth <= e.clientWidth);
    expect(await tient()).toBe(true);
    await cellule(page, 1, 1, 3).tap();
    await expect(consigne(page)).toHaveText('Glisse la note pour la déplacer, un bout pour l’allonger');
    expect(await tient()).toBe(true);
    await page.locator('#global-undo-btn').tap();                                      // la note n'existe plus : ses outils non plus
    await expect(consigne(page)).toHaveText('Touche une case : note courte · Glisse → : note longue');
    await expect(page.locator('#sq-note-outils')).toBeHidden();
  });

  test('choisir une note ne fait bouger ni la grille ni la barre d\'outils', async ({ ouvrirAppli }) => {
    const page = await amVide(ouvrirAppli);
    const avant = await boite(page, 1, 1, 6), barre = (await page.locator('.sq-outils').boundingBox())!;
    await cellule(page, 1, 1, 3).tap();
    await expect(page.locator('#sq-note-outils')).toBeVisible();
    expect(await boite(page, 1, 1, 6)).toEqual(avant);
    expect((await page.locator('.sq-outils').boundingBox())!.height).toBe(barre.height);
  });

  test('« Toutes les notes » : poser une note après avoir défilé ne fait pas sauter la vue @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 1);
    await page.locator('#sq-vue-notes').tap();
    const g = grille(page);
    await expect.poll(() => g.evaluate(e => e.scrollHeight - e.clientHeight)).toBeGreaterThan(30);
    const fin = await g.evaluate(e => { e.scrollTop = 40; return e.scrollTop; });
    expect(fin).toBeGreaterThan(20);
    const cible = await g.evaluate(e => {                                        // une case vide bien visible
      const r = e.getBoundingClientRect(), t = e.querySelector('.sq-temps')!.getBoundingClientRect().bottom;
      const c = [...e.querySelectorAll('.sq-case[data-c="1"][data-k="6"]:not(.on)')].find(x => { const b = x.getBoundingClientRect(); return b.top > t + 4 && b.bottom < r.bottom - 4; })!;
      return c.getAttribute('aria-label')!.split(', ')[1];
    });
    const c = celluleNote(page, 1, cible, 7), avant = (await c.boundingBox())!;
    await c.tap();
    await attendreNiveau(c, 'normal');
    expect(Math.abs((await c.boundingBox())!.y - avant.y)).toBeLessThanOrEqual(1);
    expect(await g.evaluate(e => e.scrollTop)).toBe(fin);
    await page.locator('#sq-note-effacer').tap();
    await attendreNiveau(c, 'vide');
    expect(Math.abs((await c.boundingBox())!.y - avant.y)).toBeLessThanOrEqual(1);
  });

  test('« Toutes les notes » : le doigt fait défiler les lignes de haut en bas', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    test.skip(!chromium(page), 'défilement par le navigateur : vrais évènements tactiles sur Chromium seulement');
    await ouvrirSurAccord(page, 1);
    await page.locator('#sq-vue-notes').tap();
    const g = grille(page), n = await nombreAllume(page, 1);
    await g.evaluate(e => { e.scrollTop = 0; });
    const b = (await g.boundingBox())!;
    await glisserDoigt(page, { x: b.x + 180, y: b.y + b.height - 20 }, 6, -100);
    await expect.poll(() => g.evaluate(e => e.scrollTop)).toBeGreaterThan(40);
    expect(await nombreAllume(page, 1)).toBe(n);
  });

  test('les quatre notes d\'un accord de septième se voient sans défiler', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G.map(a => ({ ...a, quality: 'min7' })) });
    await ouvrirSurAccord(page, 1);
    const bas = (await cellule(page, 1, 0, 0).boundingBox())!, lecture = await page.locator('#barre-lecture').boundingBox();
    expect(bas.y + bas.height).toBeLessThanOrEqual(lecture!.y);
    expect(await grille(page).evaluate(e => e.scrollHeight <= e.clientHeight + 1)).toBe(true);
  });

  test('glisser le nom de l\'accord passe au suivant et revient', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 1);
    const nom = async (c: number) => { const b = (await grille(page).locator(`.sq-nom[data-c="${c}"]`).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    await glisserDoigt(page, await nom(1), -90, 0);
    await expect(grille(page).locator('.sq-nom[data-c="2"]')).toBeVisible();
    await glisserDoigt(page, await nom(2), 90, 0);
    await expect(grille(page).locator('.sq-nom[data-c="1"]')).toBeVisible();
  });

  test('un accord plus large que l\'écran : on avance par la ligne des noms, et poser une note ne ramène pas au début', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: [{ ...C_AM_F_G[0], beats: 8 }, C_AM_F_G[1]] });
    await ouvrirSurAccord(page, 0);
    const g = grille(page);
    await expect(consigne(page)).toHaveText('Touche ou glisse : une note · Nom de l’accord : avancer');
    if (chromium(page)) {
      const b = (await g.boundingBox())!;
      await glisserDoigt(page, { x: b.x + 260, y: b.y + 14 }, -120, 0);
      await expect.poll(() => g.evaluate(e => e.scrollLeft)).toBeGreaterThan(40);
    } else await g.evaluate(e => { e.scrollLeft = 80; });
    const defile = await g.evaluate(e => e.scrollLeft);
    await boutonEffacer(page).tap();
    await page.locator('#sq-portee-accord').tap();
    await cellule(page, 0, 1, 8).tap();
    await attendreNiveau(cellule(page, 0, 1, 8), 'normal');
    expect(await g.evaluate(e => e.scrollLeft)).toBe(defile);
  });
});

test.describe('Séquenceur au doigt — l\'ordinateur ne change pas @sequenceur @ordinateur', () => {
  test('ni consigne, ni outils de note au doigt, ni bouton Intensité', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 1);
    await cellule(page, 1, 1, 3).click();
    await expect(consigne(page)).toBeHidden();
    await expect(page.locator('#sq-note-outils')).toBeHidden();
    await expect(page.locator('#sq-copier')).toBeVisible();
    await expect(page.locator('#sq-niveaux')).toBeVisible();
  });
});
