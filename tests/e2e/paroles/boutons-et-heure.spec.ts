// MODULE « paroles » — LOT H (25/12), proposition 6 de l'essai du 24/12 : « Paroles : les mêmes boutons qu'ailleurs […] deux heures d'enregistrement différentes
// (10:27 et 10:32) : un seul voyant ».
import { test, expect } from '../support/fixtures';
import type { Page, Locator } from '@playwright/test';
import {
  morceauParoles, DEUX_PARTIES, UNE_PARTIE, ouvrirParoles, retourGrille, cadre, ecrire, armer, boutonOptions, boutonTexte, boutonCopier, boutonPdf, boutonReinit, boutonArreter,
  modeSyllabe, repMoins, repPlus, panneauOptions, appuyer, parolesStockees,
} from './aide-paroles';

const boite = async (l: Locator) => (await l.boundingBox())!;
const voyant = (page: Page) => page.locator('#tb-etat');
// Dans la page : le navigateur simulé n'a pas le fuseau de la machine de test.
const heure = (page: Page, ms: number) => page.evaluate(t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), ms);
// Le morceau a été enregistré il y a deux heures : l'heure du voyant ne peut pas être confondue avec celle des paroles.
const vieillir = (page: Page) => page.evaluate(() => {
  const cle = 'harmohubSongs';
  const s = JSON.parse(localStorage.getItem(cle)!);
  s.forEach((x: any) => { x.savedAt = Date.now() - 7_200_000; });
  localStorage.setItem(cle, JSON.stringify(s));
});

test.describe('Paroles : boutons et heure d\'enregistrement @paroles', () => {
  test('« Options », les exports, « Réinitialiser » et « − + » ont la jauge de l\'appli (32 px, 44 au doigt) et ses angles @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauParoles(DEUX_PARTIES));
    await ouvrirParoles(page);
    const cote = await page.evaluate(() => matchMedia('(pointer: coarse)').matches) ? 44 : 32;   // au doigt, tablette comprise
    for (const b of [boutonOptions(page), boutonTexte(page), boutonCopier(page), boutonPdf(page), boutonReinit(page), repMoins(page), repPlus(page)]) {
      const r = await boite(b);
      expect(Math.round(r.height)).toBe(cote);
      expect(r.width).toBeGreaterThanOrEqual(cote - 0.5);
      expect(await b.evaluate(e => getComputedStyle(e).borderTopLeftRadius)).toBe('7px');
    }
    // sur une même ligne avec Syllabe / Libre, sans rien qui dépasse
    const [s, o] = [await boite(modeSyllabe(page)), await boite(boutonOptions(page))];
    expect(Math.abs((s.y + s.height / 2) - (o.y + o.height / 2))).toBeLessThanOrEqual(2);
    expect(o.x + o.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await appuyer(page, boutonOptions(page));
    await expect(panneauOptions(page)).toBeVisible();
  });

  test('l\'icône PDF porte le mot PDF : elle ne se confond plus avec l\'export en texte', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauParoles(UNE_PARTIE));
    await ouvrirParoles(page);
    await expect(boutonPdf(page).locator('svg text')).toHaveText('PDF');
    await expect(boutonTexte(page).locator('svg text')).toHaveCount(0);
  });

  test('un accord en main : « Arrêter » apparaît sans décaler les paroles', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauParoles(UNE_PARTIE));
    await ouvrirParoles(page);
    const reserve = cadre(page).locator('.section-block').first();
    const avant = await boite(reserve);
    await armer(page, 'C');
    await expect(boutonArreter(page)).toBeVisible();
    expect((await boite(reserve)).y).toBeCloseTo(avant.y, 0);
    await appuyer(page, boutonArreter(page));
    await expect(boutonPdf(page)).toBeVisible();
  });

  test('une seule heure : écrire des paroles met à jour le voyant du haut, et la page n\'en montre pas d\'autre @critique', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauParoles(UNE_PARTIE));
    await vieillir(page);
    await ouvrirParoles(page);
    await expect(cadre(page).locator('#save-status')).toBeHidden();
    // On écrit « dix minutes plus tard » : l'heure attendue n'est ni celle du morceau, ni celle de l'ouverture de la page.
    // Dix minutes plus TÔT si « plus tard » tombe demain : le voyant dirait alors la date en plus de l'heure (CI du 27/12, jouée à 23 h 59).
    await cadre(page).locator('body').evaluate(() => {
      const vrai = Date.now.bind(Date), demain = new Date(vrai() + 600_000).getDate() !== new Date(vrai()).getDate();
      Date.now = () => vrai() + (demain ? -600_000 : 600_000);
    });
    await ecrire(page, 0, 'Au loin');
    await expect.poll(async () => (await parolesStockees(page))?.sections[0].lyricsHtml ?? '').toContain('Au loin');
    const ecrit = await page.evaluate(() => { const k = Object.keys(localStorage).find(x => x.startsWith('harmohub_lyrics_v1_id-'))!; return JSON.parse(localStorage.getItem(k)!).savedAt as number; });
    const ecritA = await heure(page, ecrit);
    await expect(voyant(page)).toHaveAttribute('title', `Enregistré à ${ecritA}`);
    await expect(cadre(page).locator('#save-status')).toBeHidden();
    // La même heure dans la Grille, et après un rechargement.
    await retourGrille(page);
    await expect(voyant(page)).toHaveAttribute('title', `Enregistré à ${ecritA}`);
    await page.reload();
    await expect(voyant(page)).toHaveAttribute('title', `Enregistré à ${ecritA}`);
  });

  test('un enregistrement des paroles qui échoue se voit toujours dans la page', async ({ ouvrirAppli }) => {
    const page = await ouvrirAppli(morceauParoles(UNE_PARTIE));
    const c = await ouvrirParoles(page);
    await c.locator('body').evaluate(() => {
      const vrai = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k: string, v: string) { if (k.startsWith('harmohub_lyrics_v1_')) throw new Error('plein'); return vrai.call(this, k, v); };
    });
    await ecrire(page, 0, 'Perdu ?');
    await expect(c.locator('#save-status')).toBeVisible();
    await expect(c.locator('#save-status')).toContainText('Échec');
  });
});
