// MODULE « mobile » — L'APPUI LONG NE SURLIGNE PAS LE TEXTE (24/12). L'utilisateur, capture d'iPhone : « Souvent cela surligne le texte du Popover, c'est un problème ».
// Playwright ne sait pas reproduire la loupe et le surlignage d'iOS : on vérifie ce dont iOS se sert pour décider (`user-select`), sur TOUT le texte visible, menu ouvert ; et que le
// relâchement du doigt, même très tardif, n'exécute rien.
import { test, expect } from '../support/fixtures';
import type { Locator, Page } from '@playwright/test';
import { C_AM_F_G, caseN, noms, appuiLong, menuContextuel } from './aide-mobile';
import { ouvrirSurAccord, grille, notesAllumees } from '../sequenceur/aide-sequenceur';
import { morceauTroisParties, ouvrirStructure, ligne as ligneStructure, menuLigne, titresLignes } from '../structure/aide-structure';
import { ouvrirMesMorceaux, ligne as ligneMorceau } from '../fichiers/aide-fichiers';
import { ouvrirParoles, zoneTexte, cadre } from '../paroles/aide-paroles';

// Safari ne remplit que `webkitUserSelect` (`userSelect` y vaut toujours « auto ») ; Chromium et Firefox connaissent les deux noms.
// Les textes visibles que le doigt pourrait surligner : tout ce qui n'est pas un champ de saisie.
const selectionnables = (racine: Locator) => racine.evaluate((r) => {
  const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), vus: string[] = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement!;
    if (!n.textContent!.trim() || !el.getClientRects().length || el.closest('script, style, input, textarea, option, [contenteditable="true"]')) continue;
    const s = getComputedStyle(el) as CSSStyleDeclaration & { webkitUserSelect: string };
    if (s.webkitUserSelect !== 'none') vus.push(n.textContent!.trim().slice(0, 30));
  }
  return vus;
});
const selection = (page: Page) => page.evaluate(() => String(getSelection()));
const menuNote = (page: Page) => page.locator('#sq-menu-note');

// iOS fabrique le clic là où le doigt SE RELÈVE, donc sur le menu qui vient de s'ouvrir dessous (Chromium, lui, vise l'élément touché au départ) : on envoie ce clic-là.
const relacherSur = (bouton: Locator) => bouton.evaluate(b => { b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })); });
// Le doigt posé hors du menu : `appuiLong` ne fabrique pas d'évènement « pointeur » sur WebKit.
const doigtPose = (cible: Locator) => cible.evaluate(el => { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', pointerId: 9, button: 0 })); el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerType: 'touch', pointerId: 9 })); });

test.describe('Appui long au doigt : rien ne se surligne @mobile', () => {
  test('sur une note du séquenceur : le menu ne se surligne pas, ne s\'exécute pas au relâché, et laisse voir la note @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 1);
    const note = grille(page).locator('.sq-case.on').first();
    const avant = await notesAllumees(page, 1);
    const b = (await note.boundingBox())!;
    if (page.context().browser()!.browserType().name() === 'chromium') await appuiLong(page, note, 1500);
    else {
      await note.evaluate(async (el) => {
        const r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 9, isPrimary: true, button: 0, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
        el.dispatchEvent(new PointerEvent('pointerdown', o));
        await new Promise(f => setTimeout(f, 1500));
        el.dispatchEvent(new PointerEvent('pointerup', o));
      });
    }
    await expect(menuNote(page)).toBeVisible();
    await relacherSur(menuNote(page).getByText('Supprimer la note'));
    await expect(menuNote(page)).toBeVisible();
    expect(await notesAllumees(page, 1)).toEqual(avant);
    expect(await selectionnables(page.locator('body'))).toEqual([]);
    expect(await selection(page)).toBe('');
    const m = (await menuNote(page).boundingBox())!;
    expect(m.y + m.height <= b.y || m.y >= b.y + b.height, 'le menu est au-dessus ou au-dessous de la note, pas sous le doigt').toBe(true);
    await menuNote(page).getByText('Supprimer la note').tap();       // un vrai toucher sur le menu, lui, agit
    await expect(menuNote(page)).toBeHidden();
    expect((await notesAllumees(page, 1)).length).toBeLessThan(avant.length);
  });

  test('sur une case de la grille', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await doigtPose(caseN(page, 0, 1));
    await appuiLong(page, caseN(page, 0, 1), 1500);
    await expect(menuContextuel(page)).toBeVisible();
    expect(await selectionnables(page.locator('body'))).toEqual([]);
    expect(await selection(page)).toBe('');
    await relacherSur(menuContextuel(page).getByText('Supprimer'));
    expect(await noms(page)).toEqual(['C', 'Am', 'F', 'G']);
    await menuContextuel(page).getByText('Dupliquer').tap();
    await expect.poll(() => noms(page)).toEqual(['C', 'Am', 'Am', 'F', 'G']);
  });

  test('sur une ligne de la structure', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauTroisParties());
    await ouvrirStructure(page);
    const cible = ligneStructure(page, 1).locator('.struct-title');
    const avant = await titresLignes(page);
    await cible.scrollIntoViewIfNeeded();
    await doigtPose(cible);
    await appuiLong(page, cible, 1500);
    await expect(menuLigne(page)).toBeVisible();
    expect(await selectionnables(page.locator('body'))).toEqual([]);
    expect(await selection(page)).toBe('');
    await relacherSur(menuLigne(page).getByRole('button', { name: 'Supprimer' }));
    expect(await titresLignes(page)).toEqual(avant);
  });

  test('sur un morceau de « Mes morceaux »', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirMesMorceaux(page);
    await appuiLong(page, ligneMorceau(page, 'Démo').locator('.file-name'), 1500);
    await expect(menuContextuel(page)).toBeVisible();
    expect(await selectionnables(page.locator('body'))).toEqual([]);
    expect(await selection(page)).toBe('');
  });

  test('dans Paroles : l\'interface ne se surligne pas, les paroles oui', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirParoles(page);
    expect(await selectionnables(cadre(page).locator('body'))).toEqual([]);
    expect(await zoneTexte(page).evaluate(e => { const s = getComputedStyle(e) as CSSStyleDeclaration & { webkitUserSelect: string }; return s.webkitUserSelect; })).toBe('text');
  });

  test('les champs restent sélectionnables et on y écrit', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const champ = page.locator('.prog-title').first();
    await champ.tap();
    await champ.press('End');
    await page.keyboard.type(' bis');
    await expect(champ).toHaveValue('Couplet bis');
    expect(await champ.evaluate(e => { const s = getComputedStyle(e) as CSSStyleDeclaration & { webkitUserSelect: string }; return s.webkitUserSelect; })).toBe('text');
  });
});

test.describe('À la souris, rien ne change @ordinateur', () => {
  test('le texte de l\'interface se sélectionne comme avant', async ({ ouvrirAppli, hasTouch }) => {
    test.skip(!!hasTouch, 'la tablette se touche au doigt : la règle s\'y applique');
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    expect(await page.evaluate(() => { const s = getComputedStyle(document.body) as CSSStyleDeclaration & { webkitUserSelect: string }; return s.webkitUserSelect; })).not.toBe('none');
  });
});
