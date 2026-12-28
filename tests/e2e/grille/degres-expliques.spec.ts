// CE QUE VEUT DIRE UN DEGRÉ (27/12, lot 4 de la revue « musicien professionnel ») : « expliquer degrés au survol (à paramétrer si besoin) ». La souris posée sur « V7 », au-dessus d'un
// accord, ouvre une petite bulle : son rôle et ce qu'il annonce, avec les accords de la tonalité. Même lot : « remplir écran : pas besoin avec les poignées, mais on peut agrandir légèrement ».
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import { appuyer, ouvrirSur, fermer, fenetre } from '../parametres/aide-parametres';
import { ouvrirFenetre } from '../accord/aide-accord';
import { caseN, estMobile } from './aide-grille';

const acc = (root: string, quality: string) => ({ root, quality, beats: 4 });
// Deux lignes de quatre mesures : la seconde a, au-dessus d'elle, la règle des mesures de la première.
const MORCEAU = [acc('C', 'maj'), acc('A', 'min'), acc('D', 'min7'), acc('G', 'dom7'), acc('F', 'maj'), acc('D', 'dom7'), acc('A#', 'maj7'), acc('C', 'nc')];
const bulle = (page: Page) => page.getByRole('tooltip');
const degre = (page: Page, n: number) => page.locator('#progression-sections .row-roman').nth(n);
// La souris arrive d'en haut à gauche, comme une main, et s'arrête sur le chiffre.
async function survoler(page: Page, n: number) {
  const r = (await degre(page, n).boundingBox())!;
  await page.mouse.move(r.x + 60, r.y - 60);
  await page.mouse.move(r.x + 7, r.y + r.height / 2, { steps: 6 });
}

test.describe('Grille : les degrés expliqués au survol @grille', () => {
  test('la souris sur « V7 » dit son rôle et l\'accord qu\'il annonce ; elle s\'en va, la bulle aussi @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: MORCEAU });
    test.skip(estMobile(page), 'pas de survol au doigt');
    await survoler(page, 3);
    await expect(bulle(page)).toBeVisible();
    await expect(bulle(page)).toContainText('V7 en C · Dominante');
    await expect(bulle(page)).toContainText('veut revenir sur C');
    // Elle tient dans la fenêtre et ne cache pas l'accord qu'elle explique.
    const b = (await bulle(page).boundingBox())!, c = (await caseN(page, 0, 3).boundingBox())!;
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height <= c.y || b.y >= c.y + c.height).toBe(true);
    await caseN(page, 0, 3).hover();
    await expect(bulle(page)).toBeHidden();
  });

  test('sur la deuxième ligne aussi, sous la règle des mesures ; et la règle se trace toujours', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: MORCEAU });
    test.skip(estMobile(page), 'pas de survol au doigt');
    await survoler(page, 5);
    await expect(bulle(page)).toContainText('V7/V en C · Dominante de G');
    await survoler(page, 6);
    await expect(bulle(page)).toContainText('Emprunté à Cm');
    // Appuyer sur le degré lui-même, là où la règle le recouvre : la bulle s'efface, et tirer trace la plage à boucler.
    await survoler(page, 4);
    await expect(bulle(page)).toContainText('IV en C');
    const r2 = (await degre(page, 5).boundingBox())!;
    await page.mouse.down();
    await expect(bulle(page)).toBeHidden();
    await page.mouse.move(r2.x + 60, r2.y + 2, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator('#progression-sections .loop-range-bar').first()).toBeVisible();
  });

  test('traverser les degrés sans s\'arrêter n\'ouvre rien ; « N.C. » n\'a pas de bulle ; Échap la ferme', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: MORCEAU });
    test.skip(estMobile(page), 'pas de survol au doigt');
    // Un observateur retient si la bulle s'est montrée, même un instant.
    await page.evaluate(() => {
      (window as any).__vue = false;
      new MutationObserver(() => { const b = document.querySelector('[role="tooltip"]') as HTMLElement | null; if (b && !b.hidden) (window as any).__vue = true; })
        .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    });
    const a = (await degre(page, 0).boundingBox())!, z = (await degre(page, 3).boundingBox())!;
    await page.mouse.move(a.x + 2, a.y + a.height / 2);
    await page.mouse.move(z.x + 7, z.y + z.height / 2, { steps: 12 });
    await page.mouse.move(z.x + 7, z.y - 80);
    await survoler(page, 7);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as any).__vue)).toBe(false);
    await survoler(page, 0);
    await expect(bulle(page)).toContainText('I en C · Tonique');
    await page.keyboard.press('Escape');
    await expect(bulle(page)).toBeHidden();
  });

  test('changer la tonalité change l\'explication : le même accord joue un autre rôle', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: MORCEAU });
    test.skip(estMobile(page), 'pas de survol au doigt');
    await page.evaluate(() => { for (const [id, v] of [['global-root', 'A'], ['global-mode', 'min']]) { const s = document.getElementById(id) as HTMLSelectElement; s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); } });
    await expect(degre(page, 0)).toHaveText('III');
    await survoler(page, 0);
    await expect(bulle(page)).toContainText('III en Am · Relatif majeur');
  });

  test('« Expliquer les degrés au survol » se coupe dans Paramètres › Affichage, et le reste après un rechargement @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: MORCEAU });
    test.skip(estMobile(page), 'pas de survol au doigt');
    await ouvrirSur(page, 'Affichage');
    const inter = fenetre(page).getByRole('switch', { name: 'Expliquer les degrés au survol' });
    await expect(inter).toHaveAttribute('aria-checked', 'true');
    await appuyer(page, inter);
    await expect(inter).toHaveAttribute('aria-checked', 'false');
    await fermer(page);
    await survoler(page, 3); await page.waitForTimeout(500);
    await expect(bulle(page)).toHaveCount(0);
    await page.reload();
    await expect(degre(page, 3)).toHaveText('V7');
    await survoler(page, 3); await page.waitForTimeout(500);
    await expect(bulle(page)).toHaveCount(0);
    await ouvrirSur(page, 'Affichage');
    await expect(inter).toHaveAttribute('aria-checked', 'false');
    await appuyer(page, inter);
    await fermer(page);
    await survoler(page, 3);
    await expect(bulle(page)).toContainText('Dominante');
  });

  test('dans la fenêtre d\'accord, la pastille du degré porte la même explication', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: MORCEAU });
    test.skip(estMobile(page), 'la fenêtre d\'accord est celle de l\'ordinateur');
    await ouvrirFenetre(page, 0, 3);
    await expect(page.locator('#bulle-accord .bulle-degre')).toHaveAttribute('title', 'Dominante. Tension : veut revenir sur C.');
  });

  test('au téléphone et à la tablette au doigt : ni bulle, ni réglage de plus', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: MORCEAU });
    test.skip(!estMobile(page), 'mise en page du téléphone');
    const r = (await degre(page, 3).boundingBox())!;
    await page.touchscreen.tap(r.x + 7, r.y + r.height / 2);
    await page.waitForTimeout(500);
    await expect(bulle(page)).toHaveCount(0);
    await survoler(page, 3);   // une souris sur une fenêtre aussi étroite : la mise en page du téléphone n'a pas de bulle non plus
    await page.waitForTimeout(500);
    await expect(bulle(page)).toHaveCount(0);
    await ouvrirSur(page, 'Affichage');
    await expect(fenetre(page).getByRole('switch', { name: 'Degrés au-dessus de chaque accord' })).toBeVisible();
    await expect(page.locator('#toggle-expliquer-degres')).toBeHidden();
  });
});

test.describe('Grille : un peu plus large @grille', () => {
  test('quatre mesures sur 600 px, centrées ; la poignée du bord droit garde la main et le double-clic y revient', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: MORCEAU });
    test.skip(estMobile(page), 'la fenêtre de grille est celle de l\'ordinateur');
    const cadre = () => page.evaluate(() => { const c = document.getElementById('grille-cadre')!, r = c.getBoundingClientRect(), p = c.parentElement!.getBoundingClientRect(); return { w: Math.round(r.width), ecart: Math.round(Math.abs(r.left + r.width / 2 - p.left - p.width / 2)) }; });
    expect(await cadre()).toEqual({ w: 600, ecart: 0 });
    const h = (await page.locator('#grille-poignee-droite').boundingBox())!, x = h.x + h.width / 2, y = h.y + h.height / 2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 60, y, { steps: 6 }); await page.mouse.up();
    expect(Math.abs((await cadre()).w - 480)).toBeLessThanOrEqual(2);
    const h2 = (await page.locator('#grille-poignee-droite').boundingBox())!;
    await page.mouse.dblclick(h2.x + h2.width / 2, h2.y + h2.height / 2);
    await expect.poll(async () => (await cadre()).w).toBe(600);
  });

  test('fenêtre plus étroite : la grille rend la place, la fenêtre d\'accord tient toujours à côté @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: MORCEAU });
    test.skip(estMobile(page), 'la fenêtre de grille est celle de l\'ordinateur');
    const largeur = () => page.evaluate(() => Math.round(document.getElementById('grille-cadre')!.getBoundingClientRect().width));
    for (const [ecran, grille] of [[1280, 480], [1366, 566], [1920, 600]]) {
      await page.setViewportSize({ width: ecran, height: 820 });
      await expect.poll(largeur, { message: `écran de ${ecran} px` }).toBe(grille);
      const f = (await (await ouvrirFenetre(page, 0, 1)).boundingBox())!, g = (await page.locator('#progression-sections .chord-grid').first().boundingBox())!;
      expect(f.x).toBeGreaterThanOrEqual(g.x + g.width);
      expect(f.x + f.width).toBeLessThanOrEqual(ecran);
      await page.keyboard.press('Escape');
    }
  });
});
