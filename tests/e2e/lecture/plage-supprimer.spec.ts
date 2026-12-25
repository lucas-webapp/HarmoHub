// MODULE « lecture » — retirer la plage à boucler EN UN CLIC, et une seule couleur d'orange (retour de l'utilisateur du 03/12).
// « Je veux pouvoir la supprimer en un clic : GarageBand gère cela très bien. Lorsque la barre fait seulement une mesure, je ne peux pas la
// supprimer. Le orange est plus vif lorsque je suis en train de définir la barre, pourquoi ? »
// Cause 1 : sur une plage d'UNE mesure les deux poignées couvraient toute la bande, donc aucun endroit où cliquer pour la retirer.
// Cause 2 : l'opacité de la bande valait 0,4 au repos et 0,85 pendant le tracé.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { C_AM_F_G, plage, caseN } from './aide-lecture';
import { ouvrirSequenceur, grille } from '../sequenceur/aide-sequenceur';

const bandesGrille = (page: Page) => page.locator('#progression-sections .loop-range-bar');
const bandeSeq = (page: Page) => grille(page).locator('.sq-boucle');
const regle = (page: Page, n: number) => page.locator('#progression-sections .chord-grid').nth(0).locator('.row-regle').nth(n);

async function centre(loc: ReturnType<Page['locator']>, fx = 0.5, fy = 0.5) {
  const b = (await loc.boundingBox())!;
  return { x: b.x + b.width * fx, y: b.y + b.height * fy };
}
// Trace une plage de la case a à la case b (vrais gestes) et la laisse posée.
async function tracer(page: Page, a: number, b: number) {
  const d = await centre(regle(page, a), 0.7);
  const f = await centre(caseN(page, 0, b));
  await page.mouse.move(d.x, d.y);
  await page.mouse.down();
  if (b !== a) await page.mouse.move(f.x, d.y, { steps: 8 });
  await page.mouse.up();
}

test.describe('Plage à boucler : retirer en un clic @lecture', () => {
  test('une plage d\'UN accord d\'un temps (les deux poignées couvrent toute la bande) se retire d\'un clic @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G.map(a => ({ ...a, beats: 1 })) });
    const d = await centre(regle(page, 1), 0.2);
    await page.mouse.move(d.x, d.y);   // un petit glissé pose une plage d'un accord (un clic, lui, place le départ : 26/12)
    await page.mouse.down();
    await page.mouse.move(d.x + 12, d.y, { steps: 3 });
    await page.mouse.up();
    expect(await plage(page)).toEqual({ startSection: 0, startIndex: 1, endSection: 0, endIndex: 1 });
    await expect(bandesGrille(page)).toHaveCount(1);
    const b = await centre(bandesGrille(page).first());
    await page.mouse.click(b.x, b.y);   // un clic sur la bande la retire
    expect(await plage(page)).toBeNull();
    await expect(bandesGrille(page)).toHaveCount(0);
  });

  test('une plage de plusieurs mesures : un clic sur le bord ou sur le milieu la retire ; glisser le bord l\'étire sans la retirer @critique @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await tracer(page, 0, 2);
    expect(await plage(page)).toEqual({ startSection: 0, startIndex: 0, endSection: 0, endIndex: 2 });
    // glisser la poignée droite jusqu'à l'accord 3 : la plage s'étire, elle n'est pas retirée
    const bandes = bandesGrille(page);
    const poigneeD = page.locator('#progression-sections .loop-range-handle-right');
    const p = await centre(poigneeD.first(), 0.5);
    const f = await centre(caseN(page, 0, 3));
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(f.x, p.y, { steps: 8 });
    await page.mouse.up();
    expect(await plage(page)).toEqual({ startSection: 0, startIndex: 0, endSection: 0, endIndex: 3 });
    await expect(bandes.first()).toBeVisible();
    // un clic sur la poignée gauche (sans bouger) la retire
    const g = await centre(page.locator('#progression-sections .loop-range-handle-left').first(), 0.5);
    await page.mouse.click(g.x, g.y);
    expect(await plage(page)).toBeNull();
    // une autre plage : un clic au milieu de la bande la retire aussi
    await tracer(page, 0, 2);
    const milieu = await centre(bandes.first());
    await page.mouse.click(milieu.x, milieu.y);
    expect(await plage(page)).toBeNull();
  });

  test('la bande a la même opacité au repos et pendant le tracé @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const opacite = () => bandesGrille(page).first().evaluate(el => getComputedStyle(el).opacity);
    const d = await centre(regle(page, 0), 0.7);
    await page.mouse.move(d.x, d.y);
    await page.mouse.down();
    const f = await centre(caseN(page, 0, 1));
    await page.mouse.move(f.x, d.y, { steps: 6 });
    await expect(page.locator('#progression-sections.plage-en-trace')).toHaveCount(1);
    const pendant = await opacite();
    await page.mouse.up();
    await expect(page.locator('#progression-sections.plage-en-trace')).toHaveCount(0);
    const repos = await opacite();
    expect(repos).toBe(pendant);
    expect(Number(repos)).toBeGreaterThanOrEqual(0.7);   // et assez pleine pour se lire (elle valait 0,4 au repos)
  });

  test('séquenceur : un clic sur un BOUT de la bande la retire aussi ; tirer le bout l\'étire @ordinateur', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await ouvrirSequenceur(page);
    const t1 = (await grille(page).locator('.sq-temps[data-c="1"][data-k="0"]').boundingBox())!;
    const t2 = (await grille(page).locator('.sq-temps[data-c="2"][data-k="4"]').boundingBox())!;
    await page.mouse.move(t1.x + 8, t1.y + 8);
    await page.mouse.down();
    await page.mouse.move(t2.x + 4, t1.y + 8, { steps: 6 });
    await page.mouse.up();
    expect(await plage(page)).toEqual({ startSection: 0, startIndex: 1, endSection: 0, endIndex: 2 });
    const droit = await centre(bandeSeq(page).locator('.sq-boucle-bord.droite'));
    await page.mouse.click(droit.x, droit.y);
    expect(await plage(page)).toBeNull();
    await expect(bandeSeq(page)).toHaveCount(0);
  });

  test('téléphone : la plage n\'a pas bougé (pas de règle de saisie sous 900 px) @mobile', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await expect(page.locator('#progression-sections .row-regle')).toHaveCount(0);
  });
});
