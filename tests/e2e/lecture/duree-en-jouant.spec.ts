// MODULE « lecture » — changer la durée d'un accord pendant que le morceau joue (27/12). Raccourcir laisse une case de plus (la place libre) : la suite était programmée aux
// anciens rangs, la case d'à côté s'allumait. La lecture reprend maintenant au début de l'accord en cours, comme pour un changement de tempo.
import { test, expect } from '../support/fixtures';
import { C_AM_F_G, lireEtAttendre, enLecture, observerPassages, suivreTete, passagesVus } from './aide-lecture';
import { contenu, tirerBord } from '../grille/aide-grille';

test.describe('Durée changée en jouant @lecture @ordinateur', () => {
  test('raccourcir un accord pendant la lecture : les cases s\'allument ensuite à leur place et à l\'heure @critique', async ({ ouvrirAppli }) => {
    test.setTimeout(60_000);
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await lireEtAttendre(page);
    await tirerBord(page, 1, 'droit', -2);
    await observerPassages(page);   // repart de zéro : seule compte la suite du geste
    expect(await contenu(page)).toBe('C:4 Am:2 +:2 F:4 G:4');
    expect(await enLecture(page)).toBe(true);
    const suite = await suivreTete(page, [1, 2, 3, 4]);
    expect(suite.slice(suite.indexOf(1))).toEqual([1, 2, 3, 4]);   // Am, la place libre, F, G
    const t = (await passagesVus(page)).slice(suite.indexOf(1)).map(p => p.t);
    expect((t[1] - t[0]) / (t[3] - t[2])).toBeGreaterThan(0.35);   // Am dure la moitié de F
    expect((t[1] - t[0]) / (t[3] - t[2])).toBeLessThan(0.65);
    await expect.poll(() => enLecture(page), { timeout: 10_000 }).toBe(false);   // et le morceau s'arrête à sa fin
  });
});
