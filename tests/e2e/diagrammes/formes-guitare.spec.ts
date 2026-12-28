// MODULE « diagrammes » — LES FORMES PROPOSÉES À LA GUITARE (28/12) : « Prends le temps de bien vérifier les diagrammes à la guitare, et de proposer les plus logiques en nombre
// suffisant et adéquat ». La table des formes est vérifiée note à note par le banc `recueil_guitare` ; ici, ce que l'utilisateur VOIT : la forme de recueil en premier, le doigt à plat
// dessiné quand il en faut un, une liste ni maigre ni gonflée, à l'ordinateur comme au téléphone.
import { test, expect } from '../support/fixtures';
import { caseN, boutonGuitare, guitare, suivant, compteur, listeDoigtes, nomAccord, position, doigteDuManche, selectionner, reglagesMorceau, estMobile } from './aide-diagrammes';
import type { Page } from '@playwright/test';

const morceau = () => reglagesMorceau([
  { titre: 'Couplet', accords: [{ root: 'C', quality: 'dom9' }, { root: 'D', quality: 'maj' }, { root: 'F', quality: 'maj' }, { root: 'C', quality: 'sus4' }] },
  { titre: 'Refrain', accords: [{ root: 'C', quality: 'maj', bass: 'E' }, { root: 'D', quality: 'maj', bass: 'F#' }, { root: 'G', quality: 'dom13' }] },
]);

// Le doigté tel qu'on le lit sur le dessin, de la corde grave à la corde aiguë : « x-3-2-3-3-3 ». La corde aiguë est en haut ; la case se déduit des numéros écrits sous le manche.
const doigte = (page: Page) => guitare(page).evaluate(el => {
  const svg = el.querySelector('svg')!, n = (e: Element, a: string) => Number(e.getAttribute(a));
  const ronds = [...svg.querySelectorAll('circle')].filter(c => /^url\(#gdot/.test(c.getAttribute('fill') || '')).map(c => ({ x: n(c, 'cx'), y: n(c, 'cy') }));
  const reperes = [...svg.querySelectorAll('text')].filter(t => /^\d+$/.test((t.textContent || '').trim())).map(t => ({ x: n(t, 'x'), case: Number(t.textContent) }));
  const ys = Array.from({ length: 6 }, (_, k) => 8 + k * 16), pas = 30, ref = reperes[0];
  return ys.map(y => { const r = ronds.find(o => Math.abs(o.y - y) < 4); return r ? String(Math.max(0, Math.round(ref.case + (r.x - ref.x) / pas))) : 'x'; }).reverse().join('-');
});
// Les doigts à plat : combien de cordes chacun couvre.
const aPlat = (page: Page) => guitare(page).evaluate(el => {
  const svg = el.querySelector('svg')!, n = (e: Element, a: string) => Number(e.getAttribute(a));
  const ronds = [...svg.querySelectorAll('circle')].filter(c => /^url\(#gdot/.test(c.getAttribute('fill') || ''));
  return [...svg.querySelectorAll('rect[rx="6"]')].map(r => ronds.filter(c => n(c, 'cx') > n(r, 'x') && n(c, 'cx') < n(r, 'x') + n(r, 'width') && n(c, 'cy') > n(r, 'y') - 1 && n(c, 'cy') < n(r, 'y') + n(r, 'height') + 1).length);
});
async function ouvrir(page: Page) {
  if ((await boutonGuitare(page).getAttribute('aria-pressed')) !== 'true') await (estMobile(page) ? boutonGuitare(page).tap() : boutonGuitare(page).click());
  await expect(guitare(page)).toBeVisible();
}
async function choisir(page: Page, partie: number, n: number, nom: string) {
  if (estMobile(page)) { await caseN(page, partie, n).tap(); await expect(caseN(page, partie, n)).toHaveClass(/\bselected\b/); } else await selectionner(page, partie, n);
  await expect(nomAccord(page)).toHaveText(nom);
}

test.describe('Formes de guitare @diagrammes', () => {
  test('la forme de recueil vient en premier, et le doigt à plat se voit quand il en faut un @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await ouvrir(page);
    await choisir(page, 0, 0, 'C9');
    await expect.poll(() => doigte(page)).toBe('x-3-2-3-3-3');
    expect(await aPlat(page)).toEqual([3]);              // l'annulaire couché sur les trois cordes aiguës : cinq ronds, trois doigts
    await choisir(page, 0, 1, 'D');
    await expect.poll(() => doigte(page)).toBe('x-x-0-2-3-2');
    expect(await aPlat(page)).toEqual([]);               // un doigt par corde, pas de barré
    await choisir(page, 0, 2, 'F');
    await expect.poll(() => doigte(page)).toBe('1-3-3-2-1-1');
    expect(await aPlat(page)).toHaveLength(1);           // l'index seul : les deux cordes de la 3e case prennent chacune leur doigt
    await choisir(page, 0, 3, 'Csus4');
    await expect.poll(() => doigte(page)).toBe('x-3-3-0-1-1');
  });

  test('un accord sur basse ouvre sur la forme que tout le monde joue', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await ouvrir(page);
    await choisir(page, 1, 0, 'C/E');
    await expect.poll(() => doigte(page)).toBe('0-3-2-0-1-0');
    await choisir(page, 1, 1, 'D/F#');
    await expect.poll(() => doigte(page)).toBe('2-0-0-2-3-2');
  });

  test('de trois à six propositions, jamais deux fois la même main ; un accord riche garde ses doigtés jouables @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ reglages: morceau() });
    await ouvrir(page);
    for (const [partie, n, nom] of [[0, 0, 'C9'], [0, 1, 'D'], [0, 2, 'F'], [0, 3, 'Csus4'], [1, 0, 'C/E'], [1, 2, 'G13']] as [number, number, string][]) {
      await choisir(page, partie, n, nom);
      const { total } = await position(page), vus: string[] = [];
      expect(total, nom).toBeGreaterThanOrEqual(3);
      expect(total, nom).toBeLessThanOrEqual(6);
      for (let k = 1; k <= total; k++) {
        await expect(compteur(page)).toHaveText(`${k}/${total}`);
        expect((await doigteDuManche(page)).notes.length, nom).toBeGreaterThanOrEqual(3);
        vus.push(await doigte(page));
        await suivant(page).click();
      }
      expect(new Set(vus).size, `${nom} : ${vus.join(' ')}`).toBe(total);
    }
    await compteur(page).click();
    await expect(listeDoigtes(page)).toBeVisible();
  });
});
