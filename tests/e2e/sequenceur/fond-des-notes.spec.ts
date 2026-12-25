// MODULE « sequenceur » — le fond des notes (lot B, 25/12). « Je ne comprends pas les nuances de gris en fond de séquenceur. Je veux quelque chose de plus efficace et de très bien
// travaillé visuellement. » Une règle par nuance : le ton dit la touche (blanche ou noire), les traits disent le temps, et rien ne se voit entre deux lignes.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { C_AM_F_G, estMobile, ouvrirSequenceur, ouvrirSurAccord, vuePiano, vueAccord } from './aide-sequenceur';

// Une colonne de cases d'un accord NON choisi au même temps : son nom de note, son fond, ses traits et sa place à l'écran.
// Lu d'un seul coup (page.evaluate) : la grille peut se redessiner juste après un clic, et une case détachée n'a plus de style.
const colonne = (page: Page, c: number, k = 1) => page.evaluate(sel => [...document.querySelectorAll(sel)].map(e => {
  const s = getComputedStyle(e), r = e.getBoundingClientRect(), a = (x: string) => { const m = x.match(/rgba?\(([^)]+)\)/)![1].split(',').map(Number); return m.length > 3 ? m[3] : 1; };
  return { note: e.getAttribute('aria-label')!.split(', ')[1], fond: s.backgroundColor, haut: r.top, bas: r.bottom, traitTemps: a(s.borderLeftColor), filet: a(s.boxShadow) };
}), `#sq-grille .sq-case[data-c="${c}"][data-k="${k}"]`);
const clarte = (c: string) => c.match(/\d+/g)!.slice(0, 3).map(Number).reduce((s, x) => s + x, 0);
const estNoire = (n: string) => /[#b♯♭]/.test(n.slice(1));

test.describe('Séquenceur — le fond des notes @sequenceur', () => {
  test('vue Piano : deux tons et pas un de plus, un par sorte de touche, et un trait plus net sous chaque Do @ordinateur @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSurAccord(page, 0);
    await vuePiano(page).click();
    await page.mouse.move(5, 5);   // la grille s'agrandit sous la souris : la ligne survolée serait éclairée
    await expect(page.locator('#sq-grille .sq-survol')).toHaveCount(0);
    await expect(page.locator('#sq-grille .sq-etiq.touche').first()).toBeVisible();
    const l = await colonne(page, 1);
    expect(l.length).toBeGreaterThan(12);
    const blanches = l.filter(x => !estNoire(x.note)), noires = l.filter(x => estNoire(x.note));
    expect(new Set(blanches.map(x => x.fond)).size).toBe(1);   // avant : une ligne sur deux, donc E4 et F4 n'avaient pas le même gris
    expect(new Set(noires.map(x => x.fond)).size).toBe(1);
    expect(clarte(blanches[0].fond) - clarte(noires[0].fond)).toBeGreaterThanOrEqual(30);
    const dos = l.filter(x => /^C-?\d/.test(x.note)), autres = l.filter(x => !/^C-?\d/.test(x.note));
    expect(dos.length).toBeGreaterThan(0);
    expect(Math.min(...dos.map(x => x.filet))).toBeGreaterThan(2 * Math.max(...autres.map(x => x.filet)));
    // Le clavier de gauche a ses deux tons lui aussi : une touche que la partie ne joue pas ne devient pas un troisième gris.
    const touches = await page.locator('#sq-grille .sq-etiq.touche').evaluateAll(es => es.map(e => getComputedStyle(e).backgroundColor + '/' + getComputedStyle(e).opacity));
    expect(new Set(touches).size).toBe(2);
  });

  test('vue Accord : un seul ton pour toutes les lignes, l\'accord choisi à peine éclairé', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    if (estMobile(page)) {   // au téléphone, un seul accord est montré : celui qu'on règle
      await ouvrirSequenceur(page);
      expect(new Set((await colonne(page, 0)).map(x => x.fond)).size).toBe(1);
      return;
    }
    await ouvrirSurAccord(page, 0);
    await vueAccord(page).click();
    const choisi = await colonne(page, 0), autre = await colonne(page, 1);
    expect(new Set(autre.map(x => x.fond)).size).toBe(1);
    expect(new Set(choisi.map(x => x.fond)).size).toBe(1);
    const ecart = clarte(choisi[0].fond) - clarte(autre[0].fond);
    expect(ecart).toBeGreaterThanOrEqual(12);
    expect(ecart).toBeLessThanOrEqual(40);
  });

  test('les lignes se touchent : le fond de la page ne se voit plus entre elles', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSequenceur(page);
    const l = await colonne(page, 0);
    expect(l.length).toBeGreaterThan(2);
    for (let i = 1; i < l.length; i++) expect(Math.abs(l[i].haut - l[i - 1].bas)).toBeLessThanOrEqual(0.6);
  });

  test('le filet entre les lignes ne s\'éteint pas au passage de la lecture @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSequenceur(page);
    const filet = () => page.evaluate(() => { const e = document.querySelector('#sq-grille .sq-case.tete'); return e ? getComputedStyle(e).boxShadow : null; });
    await page.getByRole('toolbar', { name: 'Lecture' }).getByRole('button', { name: 'Lecture', exact: true }).click();
    await expect.poll(filet, { intervals: [30] }).not.toBeNull();
    const vus: (string | null)[] = [];
    for (let i = 0; i < 12; i++) { vus.push(await filet()); await page.waitForTimeout(40); }
    const lus = vus.filter(x => x !== null);
    expect(lus.length).toBeGreaterThan(0);
    expect(lus.every(x => x!.includes('inset'))).toBe(true);
  });

  test('la mesure se voit plus que le temps, et le temps plus que la croche', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSequenceur(page);
    const [mesure, croche, temps] = await Promise.all([0, 1, 2].map(async k => (await colonne(page, 0, k))[0].traitTemps));
    expect(mesure).toBeGreaterThan(2 * temps);
    expect(temps).toBeGreaterThan(2 * croche);
  });

  test('une note est opaque : les traits de temps ne la traversent plus', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSequenceur(page);
    const fonds = await page.locator('#sq-grille .sq-note').evaluateAll(es => es.map(e => getComputedStyle(e).backgroundColor));
    expect(fonds.length).toBeGreaterThan(0);
    expect(fonds.every(f => /^rgb\(/.test(f))).toBe(true);
  });
});
