// MODULE « grille » — un seul style « allumé » (lot B, 25/12 ; proposition 1 et 9 de l'essai du 24/12) : un bouton OUVERT est vert sombre, un choix parmi plusieurs est en texte vert souligné,
// un bouton fermé est neutre ; la roue crantée est réservée aux Paramètres, les réglages d'une vue ont des curseurs.
import { test, expect } from '../support/fixtures';
import type { Locator } from '@playwright/test';
import { C_AM_F_G } from './aide-grille';

const style = (l: Locator) => l.evaluate(e => { const s = getComputedStyle(e); return { fond: s.backgroundImage, bord: s.borderTopColor, couleur: s.color, ombre: s.boxShadow }; });
const rvb = (c: string) => c.match(/[\d.]+/g)!.slice(0, 3).map(Number);
const vert = (c: string) => { const [r, v, b] = rvb(c); return v > r + 20 && v > b + 10; };
const ROUE = 'M19.4 15a1.65';   // le tracé de la roue crantée

test.describe('Boutons allumés et icônes de réglage @grille @ordinateur', () => {
  test('Séquenceur et Voicing : neutres fermés, du même vert sombre ouverts @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    const seq = page.locator('#vue-sequenceur'), voi = page.locator('#voicing-btn');
    await page.mouse.move(5, 5);
    expect(vert((await style(seq)).bord)).toBe(false);
    expect((await style(seq)).fond).toBe('none');
    expect((await style(voi)).fond).toBe('none');
    await seq.click();
    await expect(seq).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.move(5, 5);
    await expect.poll(async () => vert((await style(seq)).bord)).toBe(true);
    const ouvertSeq = await style(seq);
    await seq.click();
    await voi.click();
    await expect(voi).toHaveAttribute('aria-expanded', 'true');
    await page.mouse.move(5, 5);
    await expect.poll(async () => (await style(voi)).fond).toBe(ouvertSeq.fond);   // le même vert, pas un cousin
    // Jamais d'aplat vert vif : la couleur la plus claire du dégradé reste sombre.
    expect(Math.max(...ouvertSeq.fond.match(/rgb\([^)]+\)/g)!.map(c => rvb(c)[1]))).toBeLessThan(170);
  });

  test('un choix parmi plusieurs : texte vert et trait dessous, le même dans le séquenceur et dans les Paramètres', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    await page.locator('#vue-sequenceur').click();
    const vue = await style(page.locator('#sq-vue-voix'));
    expect(vert(vue.couleur)).toBe(true);
    expect(vue.ombre).toContain('inset');
    await page.locator('#open-settings').click();
    const onglet = page.locator('#settings-overlay .settings-tab[aria-selected="true"]');
    await expect(onglet).toBeVisible();
    const p = await style(onglet);
    expect([p.couleur, p.ombre]).toEqual([vue.couleur, vue.ombre]);
  });

  test('la roue crantée est réservée aux Paramètres ; les réglages d\'une vue ont des curseurs et s\'ouvrent toujours', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli({ accords: C_AM_F_G });
    expect(await page.locator('#open-settings').innerHTML()).toContain(ROUE);
    for (const id of ['#sq-reglages', '#vues-reglages', '#bl-reorg']) {
      const html = await page.locator(id).innerHTML();
      expect(html, id).toContain('<svg');
      expect(html, id).not.toContain(ROUE);
    }
    await page.locator('#bl-reorg').click();
    await expect(page.locator('#bl-reglages-pop')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('#vue-sequenceur').click();
    await page.locator('#sq-reglages').click();
    await expect(page.locator('#sq-reglages')).toHaveAttribute('aria-expanded', 'true');
  });
});
