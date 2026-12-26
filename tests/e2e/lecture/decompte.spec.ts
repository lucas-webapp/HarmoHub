// MODULE « lecture » — LE DÉCOMPTE VISIBLE (demande du 26/12) : il ne s'écrivait qu'à gauche du clavier ; clavier et guitare fermés, on entendait quatre clics sans rien voir.
// Le temps compté s'écrit sur le bouton de lecture, et s'allume dans la règle du séquenceur, sur la mesure de départ.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { C_AM_F_G, estMobile, reglagesMorceau, boutonLecture, boutonStop, boutonPause, mesureAffichee, enLecture, caseEnLecture, selectionner } from './aide-lecture';
import { ouvrirSequenceur } from '../sequenceur/aide-sequenceur';

const bouton = (page: Page) => page.locator('#play-prog');
// Note chaque chiffre du bouton et chaque temps allumé dans la règle, à mesure qu'ils changent.
const espionner = (page: Page) => page.evaluate(() => {
  const w = window as any; w.__dec = []; w.__regle = [];
  const b = document.getElementById('play-prog')!;
  new MutationObserver(() => {
    w.__dec.push(b.dataset.decompte ?? null);
    const t = [...document.querySelectorAll('#sq-grille .sq-temps.decompte')] as HTMLElement[];
    // la règle s'allume juste après le bouton, dans la même tâche : on la relit à la suite
    queueMicrotask(() => w.__regle.push([...document.querySelectorAll('#sq-grille .sq-temps.decompte')].map(e => `${(e as HTMLElement).dataset.c}:${e.textContent}`).join() || (t.length ? '?' : '')));
  }).observe(b, { attributes: true, attributeFilter: ['data-decompte'] });
});
const lire = (page: Page, cle: '__dec' | '__regle') => page.evaluate(k => (window as any)[k], cle);
const appuyer = (page: Page, l: ReturnType<Page['locator']>) => (estMobile(page) ? l.tap() : l.click());

test.describe('Décompte visible @lecture', () => {
  test('le bouton de lecture compte 1 2 3 4, puis redevient « Pause » au premier accord ; le compteur reste sur la mesure de départ @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await espionner(page);
    await appuyer(page, boutonLecture(page));
    await expect(bouton(page)).toHaveAttribute('data-decompte', /^[1-4]$/);
    const vu = await bouton(page).evaluate(e => ({ juste: getComputedStyle(e, '::after').content === `"${(e as HTMLElement).dataset.decompte}"`, icone: getComputedStyle([...e.querySelectorAll('.transport-icon')].find(i => getComputedStyle(i).display !== 'none')!).visibility }));
    expect(vu).toEqual({ juste: true, icone: 'hidden' });
    await expect(boutonPause(page)).toBeVisible();                   // son nom, lui, ne change pas : c'est toujours « Pause »
    expect(await mesureAffichee(page)).toBe(1);
    await expect(caseEnLecture(page).first()).toBeVisible({ timeout: 10_000 });
    // Une page qui gèle plus de 0,25 s saute un chiffre (file Tone.Draw) : on exige l'ordre et la fin, et deux chiffres au moins (WebKit en perd deux sous charge).
    const dec = (await lire(page, '__dec')) as (string | null)[];
    expect(dec[dec.length - 1]).toBeNull();
    const chiffres = dec.slice(0, -1);
    expect(chiffres).toEqual(['1', '2', '3', '4'].filter(x => chiffres.includes(x)));
    expect(chiffres.length).toBeGreaterThanOrEqual(2);
    await appuyer(page, boutonStop(page));
  });

  test('Stop ou Pause pendant le décompte l\'effacent tout de suite, et il ne revient pas @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    for (const arret of [boutonStop, boutonPause]) {
      await appuyer(page, boutonLecture(page));
      await expect(bouton(page)).toHaveAttribute('data-decompte', /^[1-4]$/);
      await appuyer(page, arret(page));
      await expect(bouton(page)).not.toHaveAttribute('data-decompte', /./);
      await page.waitForTimeout(700);                                // un temps de plus : un rappel resté en file l'aurait réécrit
      await expect(bouton(page)).not.toHaveAttribute('data-decompte', /./);
      expect(await enLecture(page)).toBe(false);
    }
  });

  test('décompte coupé dans les réglages : aucun chiffre', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await page.evaluate(() => { (window as any).app.metronomeCountIn = false; });
    await espionner(page);
    await appuyer(page, boutonLecture(page));
    await expect(caseEnLecture(page).first()).toBeVisible({ timeout: 10_000 });
    expect((await lire(page, '__dec')).filter(Boolean)).toEqual([]);
  });

  test('la règle du séquenceur s\'allume en même temps, sur la mesure de l\'accord de départ @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSequenceur(page);
    await selectionner(page, 0, 2);
    await page.waitForTimeout(300);
    await espionner(page);
    await boutonLecture(page).click();
    await expect(caseEnLecture(page).first()).toBeVisible({ timeout: 10_000 });
    const dec = (await lire(page, '__dec')) as (string | null)[], regle = (await lire(page, '__regle')) as string[];
    expect(dec.length).toBeGreaterThanOrEqual(3);
    expect(regle).toEqual(dec.map(n => (n ? `2:${n}` : '')));       // le chiffre du bouton, sur l'accord choisi (le 3e), et plus rien à la fin
    await expect(page.locator('#sq-grille .sq-temps.decompte')).toHaveCount(0);
    await boutonStop(page).click();
  });

  test('sans accord choisi, le séquenceur vient sur la ligne d\'où la lecture part ; clavier fermé, on voit toujours le chiffre @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: reglagesMorceau([{ titre: 'Couplet', accords: [...C_AM_F_G, ...C_AM_F_G] }]) });
    test.skip(estMobile(page), 'ordinateur');
    await ouvrirSequenceur(page);
    await page.locator('#sq-ligne-suiv').click();
    await expect(page.locator('#sq-partie')).toContainText('ligne 2 sur 2');
    await page.evaluate(() => { const a = (window as any).app; a.selectedIndex = null; a.editingIndex = null; });
    await page.mouse.move(5, 300);
    await page.waitForTimeout(4200);                                 // quatre secondes sans toucher aux notes : le séquenceur a le droit de suivre
    await boutonLecture(page).click();
    await expect(page.locator('#sq-grille .sq-temps.decompte[data-c="0"]')).toHaveCount(1, { timeout: 5_000 });
    await expect(page.locator('#sq-partie')).toContainText('ligne 1 sur 2');
    await expect(bouton(page)).toBeInViewport();
    await boutonStop(page).click();
  });

  test('le mot « Décompte » tient dans sa colonne, à gauche du clavier @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    for (const largeur of [1200, 1600, 1920]) {
      await page.setViewportSize({ width: largeur, height: 900 });
      await boutonLecture(page).click();
      // lu en une fois : le texte est réécrit à chaque temps
      const lireMot = () => page.evaluate(() => {
        const e = document.querySelector('#current-chord-display .chord-title');
        if (!e || e.textContent !== 'Décompte') return null;
        const p = e.closest('#current-chord-display')!.parentElement!.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(e);
        const m = r.getBoundingClientRect(); return { gauche: m.left - p.left, droite: p.right - m.right };
      });
      await page.waitForFunction(() => document.querySelector('#current-chord-display .chord-title')?.textContent === 'Décompte');
      const d = (await lireMot())!;
      expect(d.gauche, `à gauche, ${largeur}`).toBeGreaterThanOrEqual(0);
      expect(d.droite, `à droite, ${largeur}`).toBeGreaterThanOrEqual(0);
      await boutonStop(page).click();
    }
  });
});
