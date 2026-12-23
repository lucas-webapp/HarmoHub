// MODULE « paroles » — les deux poignées au bord des paroles (taille du texte, espacement entre les lignes) et l'espace entre les mots (faible / normal / grand).
// Demandé le 23/12 : « une poignée verticale = l'espacement entre les lignes, une poignée horizontale = la taille du texte » et « une option pour l'espacement horizontal
// entre les mots : faible, normal, grand ». Tous les gestes sont de vrais gestes de souris (down / move / up) dans l'iframe de la page des paroles.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import {
  morceauParoles, DEUX_PARTIES, UNE_PARTIE, ouvrirParoles, zoneTexte, carte, cadre, ecrire, armer, poser, pastilles, boutonOptions, panneauOptions, appuyer, rectLigne,
} from './aide-paroles';

const PHRASE = 'Une ligne de texte assez longue pour la tester';
const poigneeTaille = (page: Page, partie = 0) => carte(page, partie).locator('.poignee-taille');
const poigneeLigne = (page: Page, partie = 0) => carte(page, partie).locator('.poignee-interligne');
const taillePolice = (page: Page, partie = 0) => zoneTexte(page, partie).evaluate(e => parseFloat(getComputedStyle(e).fontSize));
const interligne = (page: Page, partie = 0) => zoneTexte(page, partie).evaluate(e => { const c = getComputedStyle(e); return parseFloat(c.lineHeight) / parseFloat(c.fontSize); });
const espaceMots = (page: Page) => zoneTexte(page, 0).evaluate(e => getComputedStyle(e).wordSpacing);
const prefs = (page: Page) => cadre(page).locator('body').evaluate(() => JSON.parse(localStorage.getItem('harmohub_lyrics_prefs') || '{}'));
const centre = async (l: ReturnType<Page['locator']>) => { const b = (await l.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };

async function pret(page: Page, parties = UNE_PARTIE) {
  await ouvrirParoles(page);
  await ecrire(page, 0, PHRASE + '\n' + PHRASE);
  await zoneTexte(page, 0).scrollIntoViewIfNeeded();
  await carte(page, 0).locator('.lyrics-wrap').hover();   // les poignées se montrent au survol du bloc
}

test.describe('Poignées des paroles @paroles @ordinateur', () => {
  test('la poignée horizontale règle la taille du texte : à droite plus grand, à gauche plus petit, retenu @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauParoles(UNE_PARTIE));
    await pret(page);
    const avant = await taillePolice(page);
    const p = await centre(poigneeTaille(page));
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + 100, p.y, { steps: 8 });
    await expect.poll(() => taillePolice(page)).toBeCloseTo(avant * 1.25, 0);   // 100 px = +25 %, suivi pendant le geste (le rendu suit à l'image suivante)
    await expect(carte(page, 0).locator('.poignee-valeur')).toHaveText('125 %');
    await page.mouse.up();
    await expect(carte(page, 0).locator('.poignee-valeur')).toBeHidden();
    expect((await prefs(page)).fontSize).toBeCloseTo(1.25, 2);
    const q = await centre(poigneeTaille(page));
    await page.mouse.move(q.x, q.y); await page.mouse.down(); await page.mouse.move(q.x - 300, q.y, { steps: 10 }); await page.mouse.up();
    await expect.poll(async () => (await prefs(page)).fontSize).toBeCloseTo(0.8, 2);   // borné à 80 %
    await expect.poll(() => taillePolice(page)).toBeCloseTo(avant * 0.8, 0);
  });

  test('la poignée verticale règle l\'espacement entre les lignes et reste sous le pointeur @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauParoles(UNE_PARTIE));
    await pret(page);
    const avant = await interligne(page);
    expect(avant).toBeCloseTo(2.8, 1);
    const hauteurAvant = (await zoneTexte(page, 0).boundingBox())!.height;
    const p = await centre(poigneeLigne(page));
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    await page.mouse.move(p.x, p.y + 60, { steps: 10 });
    await expect.poll(() => interligne(page)).toBeGreaterThan(avant + 0.3);
    await expect.poll(async () => (await zoneTexte(page, 0).boundingBox())!.height).toBeGreaterThan(hauteurAvant + 40);
    await expect.poll(async () => Math.abs((await centre(poigneeLigne(page))).y - (p.y + 60))).toBeLessThan(14);       // la poignée a suivi le bord du bloc : elle est toujours sous la souris
    await page.mouse.up();
    await expect.poll(async () => (await prefs(page)).lineHeight).toBeGreaterThan(3.1);
    const q = await centre(poigneeLigne(page));
    await page.mouse.move(q.x, q.y); await page.mouse.down(); await page.mouse.move(q.x, q.y - 400, { steps: 10 }); await page.mouse.up();
    await expect.poll(async () => (await prefs(page)).lineHeight).toBeCloseTo(2, 2);   // borné : jamais plus serré que 2, les pastilles n'ont plus de place
  });

  test('les poignées de n\'importe quelle partie règlent toutes les parties ; double clic = valeur d\'origine', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauParoles(DEUX_PARTIES));
    await pret(page, DEUX_PARTIES);
    const p = await centre(poigneeTaille(page, 0));
    await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 80, p.y, { steps: 6 }); await page.mouse.up();
    await expect.poll(() => taillePolice(page, 1)).toBeGreaterThan(17);
    expect(await taillePolice(page, 1)).toBeCloseTo(await taillePolice(page, 0), 1);
    await carte(page, 1).locator('.lyrics-wrap').scrollIntoViewIfNeeded();
    await carte(page, 1).locator('.lyrics-wrap').hover();
    await poigneeTaille(page, 1).dblclick();
    await expect.poll(() => taillePolice(page, 0)).toBeCloseTo(16, 0);
    expect((await prefs(page)).fontSize).toBe(1);
  });

  test('au clavier : flèches sur la poignée (Maj = grand pas), valeurs annoncées', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauParoles(UNE_PARTIE));
    await pret(page);
    await poigneeTaille(page).focus();
    await expect(poigneeTaille(page)).toHaveAttribute('aria-valuenow', '100');
    await page.keyboard.press('ArrowRight');
    await expect(poigneeTaille(page)).toHaveAttribute('aria-valuetext', '105 %');
    await page.keyboard.press('Shift+ArrowLeft');
    await expect(poigneeTaille(page)).toHaveAttribute('aria-valuenow', '80');
    await poigneeLigne(page).focus();
    await page.keyboard.press('ArrowDown');
    await expect(poigneeLigne(page)).toHaveAttribute('aria-valuenow', '2.9');
    await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
    await expect(poigneeLigne(page)).toHaveAttribute('aria-valuenow', '2.7');
  });

  test('« Espace entre les mots » : faible < normal < grand, retenu, et les accords posés suivent le texte @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauParoles(UNE_PARTIE));
    await pret(page);
    await armer(page, 'C');
    await poser(page, 0, 0.5);
    await expect(pastilles(page, 0)).toHaveCount(1);
    await appuyer(page, boutonOptions(page));
    const groupe = panneauOptions(page).getByRole('group', { name: 'Espace entre les mots' });
    await expect(groupe.getByRole('button')).toHaveText(['Faible', 'Normal', 'Grand']);
    await expect(groupe.getByRole('button', { name: 'Normal' })).toHaveAttribute('aria-pressed', 'true');
    expect(await espaceMots(page)).toBe('0px');
    await groupe.getByRole('button', { name: 'Grand' }).click();
    await expect.poll(async () => parseFloat(await espaceMots(page))).toBeGreaterThan(4);
    await expect(groupe.getByRole('button', { name: 'Grand' })).toHaveAttribute('aria-pressed', 'true');
    // la pastille reste au-dessus de SON caractère après le changement d'espacement : elle est bien redessinée
    const pastille = (await pastilles(page, 0).first().boundingBox())!, ligne = await rectLigne(page, 0, 0);
    expect(pastille.x + pastille.width / 2).toBeGreaterThan(ligne.x);
    expect(pastille.x + pastille.width / 2).toBeLessThan(ligne.x + ligne.width);
    await groupe.getByRole('button', { name: 'Faible' }).click();
    await expect.poll(async () => parseFloat(await espaceMots(page))).toBeLessThan(-1);
    expect((await prefs(page)).wordSpacing).toBe('faible');
    await page.reload();                                       // retenu d'une visite à l'autre
    await ouvrirParoles(page);
    await expect.poll(async () => parseFloat(await espaceMots(page))).toBeLessThan(-1);
  });

  test('le panneau Options règle aussi l\'interligne (même réglage que la poignée)', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauParoles(UNE_PARTIE));
    await pret(page);
    await appuyer(page, boutonOptions(page));
    const curseur = panneauOptions(page).getByRole('slider', { name: /^Interligne/ });
    await curseur.fill('3.6');
    await expect.poll(() => interligne(page)).toBeCloseTo(3.6, 1);
    await expect(poigneeLigne(page)).toHaveAttribute('aria-valuenow', '3.6');
    await expect(panneauOptions(page).locator('#opt-line-height-value')).toHaveText('3,6');
  });

  test('les poignées sont hors du texte : jamais sur la dernière ligne ni sur le dernier mot, où l\'on clique pour poser un accord @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauParoles(UNE_PARTIE));
    await pret(page);
    const texte = (await zoneTexte(page, 0).boundingBox())!;
    for (const h of [poigneeTaille(page), poigneeLigne(page)]) {
      const b = (await h.boundingBox())!;
      const dedans = b.x < texte.x + texte.width && b.x + b.width > texte.x && b.y < texte.y + texte.height && b.y + b.height > texte.y;
      expect(dedans).toBe(false);
    }
  });
});
